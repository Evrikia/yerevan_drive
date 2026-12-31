"""Independent comparison of road node pairs against installed neighborhood tiles.
Python 3.12, shapely 2, numpy. All coordinates in the game metric frame."""
import gzip,json,math,sys,csv,runpy,struct
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
import shapely as g

root=Path(__file__).resolve().parents[1]
out=root/'audit'
out.mkdir(exist_ok=True)
meta=json.loads((root/'src/data/districts.json').read_text())
limits=g.box(*meta['bounds'])
def xy(a):return list(zip(a[::2],a[1::2]))
def polygon(r):
    return g.Polygon([(x*.01,y*.01) for x,y in xy(r[0])], [[(x*.01,y*.01) for x,y in xy(h)] for h in r[1:]])
db={}; facades={}; paths=set();extras=defaultdict(dict)
for f in sorted((root/'public/data').glob('*_*.bin')):
    roads,areas,items=json.load(gzip.open(f))
    for row in roads: db[int(row[0])]=row
    for a in areas:
        if a[1]=='building' and a[0] not in facades:facades[a[0]]=polygon(a[5])
        if a[1]=='walk':paths.add(int(a[0][1:]))
        if a[1] in ('wire','barrier'):extras[a[1]][a[0]]=1
    for id,k,x,y in items:extras[k][id]=(x,y)
print('Installed ways',len(db),'footprints',len(facades),flush=True)
dnames=[]; districts=[]
for d,r in meta['districts']:
    dnames.append(d);districts.append(polygon(r).buffer(0))
dtree=g.STRtree(districts)
bounds=g.union_all([d.boundary for d in districts])
g.prepare(bounds)
source={}; segments=[]; adjacency=defaultdict(set); weak=defaultdict(set)
ids=defaultdict(set);seen={};duplicates=[]
classes=set(runpy.run_path(str(root/'scripts/geo-tiles.py'))['ROAD_WIDTH'])
for line in open(sys.argv[1]):
    k,id,t,p=json.loads(line)
    if k!='line' or len(p)<2:continue
    road=t.get('highway')
    walk=road in ('pedestrian','path','steps','footway','cycleway') and t.get('area')!='yes'
    if not walk:
        if road not in classes or t.get('area')=='yes':continue
        if next((t[x] for x in ('motorcar','motor_vehicle','vehicle','access') if x in t),'yes') in ('no','private','agricultural','forestry','military','permit','emergency'):continue
    if not g.intersects(limits,g.LineString(p)):continue
    refs=t['_nodes']
    rev=t.get('oneway')=='-1'
    if rev:p.reverse();refs.reverse()
    actual=db.get(id)
    installed=set(zip(xy(actual[8]),xy(actual[8])[1:])) if actual else set()
    flags=int(t.get('oneway','yes' if t.get('junction')=='roundabout' or road=='motorway' else 'no') in ('yes','1','true','-1'))+2*(t.get('bridge','no')!='no')+4*(t.get('tunnel','no')!='no')
    layer=int(t['layer']) if t.get('layer','0').lstrip('-').isdigit() and 'layer' in t else 0
    source[id]=[road,t.get('name:hy',t.get('name','')),t.get('name:en',''),actual[2] if actual else 0,t.get('lanes',''),t.get('surface',''),flags,layer,t.get('width',''),t.get('turn:lanes',''),t.get('location',''),t.get('service','')]
    for j,(a,b) in enumerate(zip(p,p[1:])):
        u,v=refs[j:j+2]
        if a==b:continue
        cm=lambda pt:tuple(round(x*100) for x in pt)
        present=id in paths if walk else (cm(a),cm(b)) in installed
        key=(*sorted([u,v]),layer,flags&6,walk)
        if key in seen:
            duplicates.append([id,j,seen[key]])
            continue
        seen[key]=[id,j]
        s=g.LineString([a,b])
        if not g.contains(limits,s):
            s=g.intersection(limits,s)
            if s.length<=.001:continue
        if not walk and present:
            adjacency[u].add(v)
            if not(flags&1):adjacency[v].add(u)
            weak[u].add(v);weak[v].add(u)
            ids[cm(a)].add(u);ids[cm(b)].add(v)
            if id==688970721:start=u
        pieces=[s]
        if g.intersects(bounds,s):
            frac=sorted({0.,1.,*(s.project(g.Point(p),normalized=True) for p in g.get_coordinates(s.intersection(bounds)))})
            pieces=[g.LineString([s.interpolate(a,normalized=True),s.interpolate(b,normalized=True)]) for a,b in zip(frac,frac[1:]) if (b-a)*s.length>.001]
        for n,part in enumerate(pieces):
            d=dtree.query(part.centroid,predicate='intersects')
            district=dnames[min(d)] if len(d) else 'Outskirts'
            segments.append([id,j,n,part,district,walk,present,u,v])
print('Segment parts',len(segments),flush=True)
def reach(edges):
    visited=set();todo=[start]
    while todo:
        i=todo.pop()
        if i in visited:continue
        visited.add(i);todo.extend(edges[i]-visited)
    return visited
driven=reach(adjacency);linked=reach(weak)
fac=list(facades.values()); names=list(facades)
facIndex=g.STRtree(fac)
lines=np.asarray([x[3] for x in segments]);fronts=defaultdict(list)
# Candidate frontages within 24 metres, projected onto the directed baseline.
for base in range(0,len(lines),5000):
    i,j=facIndex.query(lines[base:base+5000],predicate='dwithin',distance=24.)
    i+=base
    cuts=g.shortest_line(lines[i],facIndex.geometries[j])
    offsets=g.line_locate_point(lines[i],g.get_point(cuts,0))
    startxy=g.get_coordinates(g.get_point(lines[i],0))
    delta=g.get_coordinates(g.get_point(lines[i],1))-startxy
    side=g.get_coordinates(g.get_point(cuts,1))-startxy
    signs=(delta[:,0]*side[:,1]-delta[:,1]*side[:,0])>0
    for k,h,x,left in zip(i,j,offsets,signs):
        fronts[k].append((round(float(x),1),names[h],bool(left)))
print('Frontage pass',flush=True)
crossings=[]; suspect=set()
tree=g.STRtree(lines)
i,j=tree.query(lines,predicate='crosses')
for a,b in zip(i,j):
    if a>=b:continue
    x,y=segments[a],segments[b]
    if x[5] or y[5]:continue
    tx,ty=source[x[0]],source[y[0]]
    grade=tx[7]!=ty[7] or (tx[6]&6)!=(ty[6]&6)
    if not grade:suspect.update((a,b))
    pt=lines[a].intersection(lines[b])
    crossings.append([x[:3],y[:3],round(pt.x,2),round(pt.y,2),'different tags' if grade else 'unjoined same-level crossing'])
rows=[];totals=defaultdict(float);counts=Counter(); distances=Counter()
for i,(id,j,n,s,d,walk,ok,u,v) in enumerate(segments):
    left=[];right=[]
    for x,f,l in sorted(fronts[i]):(left if l else right).append(f)
    status='walk' if walk and ok else 'walk-missing' if walk else 'missing' if not ok else 'disconnected' if u not in linked else 'one-way-unreachable' if (u not in driven and (source[id][6]&1 or v not in driven)) else 'inferred'
    counts[status]+=1
    distances[status]+=s.length
    state='missing' if not ok else 'inferred'
    totals[(d,source[id][0],state,status)]+=s.length
    rows.append([id,j,n,*[round(c*100) for pt in s.coords for c in pt],d,status,round(s.length,3),left,right,len(weak.get(u,())),len(weak.get(v,())),int(i in suspect),u,v])
report=dict(version=2,epoch='2026-12',bounds=meta['bounds'],segments=rows,ways=source,
    counts=counts,metres=distances,installedObjects={k:len(v) for k,v in extras.items()},
    unreferencedInstalledWays=[k for k,r in db.items() if k not in source and g.intersects(limits,g.LineString([(x*.01,y*.01) for x,y in xy(r[8])]))],
    coincidentNodes=[[a,b,list(v)] for (a,b),v in ids.items() if len(v)>1],crossings=crossings,duplicates=duplicates)
(out/'inventory.bin').write_bytes(gzip.compress(json.dumps(report,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))
with open(out/'coverage.csv','w') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['district','class','state','network','km','rendered_km','verified_km','verified_forward_km','verified_reverse_km','curb_samples','median_m','p95_m'])
    for (d,k,s,t),m in sorted(totals.items()):
        km=round(m/1000,6)
        w.writerow([d,k,s,t,km,km if s=='inferred' else 0,0,0,0,0,'unknown','unknown'])
summary={k:(len(v) if isinstance(v,list) and k!='bounds' else v) for k,v in report.items() if k!='ways'}
summary.update(ways=len(source),suspectSegments=len(suspect),independentCurbSamples=0)
(out/'summary.json').write_text(json.dumps(summary,indent=2))
print(summary)
