"""Build gzipped neighborhood files and an index for the Yerevan OSM extract."""
from pathlib import Path
from collections import defaultdict, Counter
import sys, re, json, gzip, math
from shapely import Polygon, LineString, STRtree

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT/'public'/'data'
TILE = 800
DISTRICTS = {
    '13404214':'Nubarashen','13404215':'Shengavit','13404216':'Erebuni',
    '13404217':'Nork-Marash','13404218':'Kentron','13404219':'Malatia-Sebastia',
    '13404220':'Nor Nork','13404250':'Avan','13404296':'Kanaker-Zeytun',
    '13404297':'Arabkir','13404298':'Davtashen','13404299':'Ajapnyak'
}
ROAD_WIDTH = {
    'motorway':12,'trunk':11,'primary':10,'secondary':9,'tertiary':8,
    'residential':6.5,'living_street':5,'unclassified':6,'service':4.5,'track':4,
    'motorway_link':5,'trunk_link':5,'primary_link':5,'secondary_link':5,'tertiary_link':5
}
BUILDING_HEIGHT = {
    'apartments':19,'house':6.4,'detached':6.4,'residential':9.6,'garage':3,
    'garages':3,'shed':3,'industrial':6,'office':16,'retail':5,'school':10,
    'church':16,'greenhouse':3,'hospital':16,'government':16,'hotel':16
}

def encode(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':'))

def number(s,lo,hi):
    if s:
        m = re.fullmatch(r'(-?\d+(?:[.,]\d+)?)\s*m?',s)
        if m and lo <= (v:=float(m[1].replace(',','.'))) <= hi: return v
    return 0

def envelope(pts):
    x,y=zip(*pts)
    return [min(x),min(y),max(x),max(y)]

def flatten(pts):
    # Centimetre precision, no repeated terminal coordinate on closed polygons.
    return [round(v*100) for p in pts for v in p]

def compact(rings):
    return [flatten(r[:-1] if r[0]==r[-1] else r) for r in rings if len(r)>3]

def prep_road(tags,pts):
    kind=tags.get('highway')
    if kind not in ROAD_WIDTH or len(pts)<2 or tags.get('area')=='yes': return
    access=next((tags[k] for k in ('motorcar','motor_vehicle','vehicle','access') if k in tags),'yes')
    if access in ['no','private','agricultural','forestry','military','permit','emergency']: return
    if tags.get('service')=='emergency_access' or tags.get('location')=='underground': return
    oneway=tags.get('oneway','yes' if tags.get('junction')=='roundabout' or kind=='motorway' else 'no')
    if oneway=='-1': pts.reverse()
    one=oneway in ['-1','yes','1','true']
    lanes=int(number(tags.get('lanes'),1,12))
    width=number(tags.get('width'),2.5,44)
    if not width:
        width=ROAD_WIDTH[kind]
        if one and kind in ('residential','tertiary','secondary','primary'): width=5 if kind=='residential' else width*.7
        if lanes: width=(3.45 if kind in ('primary','trunk','motorway') else 3.15)*lanes+1.0
        if tags.get('junction')=='roundabout': width+=.8
    mask = int(one) + (2 if tags.get('bridge','no')!='no' else 0) + (4 if tags.get('tunnel','no')!='no' else 0)
    return [kind,round(width,1),tags.get('name:hy') or tags.get('name',''),mask,lanes,
            int(number(tags.get('layer'),-9,9)),tags.get('surface',''),flatten(pts),
            tags.get('name:en',''), tags.get('junction','')]

def prep_area(tags,pts):
    if not pts or len(pts[0])<4: return
    kind=None
    height=base=0
    color=use=''
    if tags.get('building','no') not in ('no','roof','bridge') or 'building:part' in tags:
        kind='building'
        use=tags.get('building',tags.get('building:part',''))
        if tags.get('location')=='underground' or tags.get('layer','0').startswith('-'): return
        height=number(tags.get('height'),1,250) or 3.2*number(tags.get('building:levels'),1,65)
        base=number(tags.get('min_height'),0,240) or 3.2*number(tags.get('building:min_level'),0,65)
        if not height:
            x,y=pts[0][0]
            height=BUILDING_HEIGHT.get(use, 13 if x*x+y*y < 1900**2 else 6.4)
        if height<=base: height=base+3
        color=tags.get('building:colour') or tags.get('building:facade:colour','')
        if not re.fullmatch('#[0-9a-fA-F]{6}',color): color=''
    elif tags.get('aeroway') in ('runway','taxiway','apron','taxilane'): kind='runway'
    elif tags.get('landuse')=='military' or tags.get('amenity')=='prison': kind='restricted'
    elif tags.get('natural')=='water' or tags.get('amenity')=='fountain' or tags.get('waterway')=='riverbank' or tags.get('landuse')=='reservoir': kind='water'
    elif tags.get('natural')=='wood' or tags.get('landuse')=='forest': kind='forest'
    elif tags.get('landuse') in ('recreation_ground','village_green','grass','meadow','orchard') or tags.get('natural') in ('grassland','scrub') or tags.get('leisure') in ('park','pitch','garden','playground'): kind='park'
    elif tags.get('highway')=='pedestrian' or tags.get('area:highway')=='pedestrian' or tags.get('amenity')=='parking': kind='paving'
    if kind: return [kind,round(height,1),round(base,1),tags.get('name:en') or tags.get('name',''),compact(pts),color,use,tags.get('building:material',''),tags.get('roof:shape',''),int(number(tags.get('building:levels'),1,65))]

def features():
    with open(sys.argv[1]) as f:
        for row in f:
            yield json.loads(row)

def tile(n):
    return math.floor(n/TILE+.5)

def main():
    districts = []
    for k,id,t,c in features():
        if k=='area' and t.get('admin_level')=='5' and (key:=id.split('-')[0][1:]) in DISTRICTS:
            districts.append([DISTRICTS[key],compact(c)])
        if id=='w26390363': airport=c[0]
    assert len(set(d[0] for d in districts))==12
    points=airport+[[r[0]/100,r[1]/100] for _,rings in districts for r in zip(rings[0][::2],rings[0][1::2])]
    loX,loY,hiX,hiY=envelope(points)
    bounds=[math.floor(loX)-250,math.floor(loY)-250,math.ceil(hiX)+250,math.ceil(hiY)+250]
    print('Bounds:',bounds,flush=True)
    tiles=defaultdict(lambda:[[],[],[]])
    counts=Counter()
    def covered(box):
        x,y,X,Y=box
        return X>=bounds[0]-475 and Y>=bounds[1]-475 and x<=bounds[2]+475 and y<=bounds[3]+475
    def add(box,cat,id,feature):
        x,y,X,Y=box
        margin=feature[1]*.5 if cat==0 else 0
        for i in range(tile(x-margin),tile(X+margin)+1):
            for j in range(tile(y-margin),tile(Y+margin)+1):
                tiles[(i,j)][cat].append([str(id),*feature])
        counts[feature[0]]+=1
    parts=[]
    outlines=[]
    shapes=set()
    for k,id,t,c in features():
        if not c: continue
        if k=='node':
            kind=t.get('highway') or t.get('natural')
            if t.get('entrance') in ('yes','main','staircase','shop','home'): kind='entrance'
            if t.get('manhole'): kind='manhole'
            if t.get('barrier') in ('gate','lift_gate'): kind='gate'
            if kind in ('crossing','bus_stop','traffic_signals','tree','street_lamp','entrance','manhole','gate','stop') and covered(box:=[*c,*c]):
                add(box,2,id,[kind,*flatten([c])])
            continue
        if not covered(box:=envelope(c[0] if k=='area' else c)): continue
        if k=='line':
            if road:=prep_road(t,c): add(box,0,id,road)
            if len(c)>1:
                kind=t.get('barrier')
                h={'wall':1.95,'retaining_wall':2.65,'fence':1.62,'hedge':1.32,'guard_rail':.73,'jersey_barrier':.86,'kerb':.14}.get(kind)
                if h:
                    add(box,1,'b'+str(id),['barrier',number(t.get('height'),.05,12) or h,0,'',[flatten(c)],'',kind])
                if t.get('power') in ('line','minor_line'):
                    add(box,1,'e'+str(id),['wire',9 if t['power']=='minor_line' else 18,0,'',[flatten(c)],'',''])
                if t.get('highway') in ('pedestrian','path','footway','steps','cycleway') and t.get('area')!='yes' and not t.get('tunnel'):
                    add(box,1,'p'+str(id),['walk',number(t.get('width'),.5,15) or (4.5 if t.get('highway')=='pedestrian' else 1.65),0,'',[flatten(c)],'',t['highway']])
            if t.get('aeroway') in ('runway','taxiway') and c[0]!=c[-1]:
                path=LineString(c).buffer((number(t.get('width'),3,100) or (45 if t['aeroway']=='runway' else 20))*.5,cap_style=2)
                if not path.is_empty and path.geom_type=='Polygon':
                    add(path.bounds,1,'l'+str(id),prep_area(t,[list(path.exterior.coords)]))
        elif id in ("w83688503","w31662997"):
            # The Cascade steps and the solid perimeter of Hrazdan Stadium.
            add(box,1,id,["restricted",0,0,t["name:en"],compact(c),"",""])
        elif area:=prep_area(t,c):
            if area[0]=='building':
                polygon=Polygon(c[0],c[1:])
                if polygon.area < 3: continue
                key=polygon.normalize().wkb
                if key in shapes: continue
                shapes.add(key)
                if 'building:part' in t and 'building' not in t:
                    parts.append((box,id,area,polygon))
                    continue
                outlines.append(polygon)
            add(box,1,id,area)
    tree=STRtree(outlines)
    for box,id,area,polygon in parts:
        if not len(tree.query(polygon.representative_point(),predicate="within")): add(box,1,id,area)
    DEST.mkdir(exist_ok=True,parents=True)
    for (i,j),data in tiles.items():
        if (tile(bounds[0]-450)<=i<=tile(bounds[2]+450) and tile(bounds[1]-450)<=j<=tile(bounds[3]+450)):
            (DEST/f'{i}_{j}.bin').write_bytes(gzip.compress(encode(data).encode(),compresslevel=7,mtime=0))
    missing=[]
    for i in range(tile(bounds[0]-450),tile(bounds[2]+450)+1):
        for j in range(tile(bounds[1]-450),tile(bounds[3]+450)+1):
            if (i,j) not in tiles: missing.append(f'{i}_{j}')
    (ROOT/'src'/'data'/'districts.json').write_text(encode(dict(bounds=bounds,size=TILE,districts=districts,empty=missing)))
    print(counts)
if __name__=='__main__': main()
