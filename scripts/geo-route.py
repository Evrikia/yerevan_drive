"""Check directed connectivity from Republic Square and write a road-center route."""
import gzip, json, heapq, math, sys
from pathlib import Path
from collections import defaultdict
from shapely import Point, Polygon
ROOT=Path(__file__).resolve().parents[1]
meta=json.loads((ROOT/'src/data/districts.json').read_text())

def points(coords):
    return [(x/100,y/100) for x,y in zip(coords[::2],coords[1::2])]

def graph():
    seen=set()
    adj=defaultdict(list)
    main=set()
    for file in sorted((ROOT/'public/data').glob('*_*.bin')):
        for id,kind,width,name,flags,lanes,layer,surface,coords,en,junc in json.load(gzip.open(file))[0]:
            if id in seen or kind=='track' or width<3.5: continue
            seen.add(id)
            pts=points(coords)
            if kind in ('trunk','primary','secondary','tertiary'): main.update(pts)
            if id=='688970721': start=pts[-1]
            if id=='442956948': end=pts[-1]
            penalty=3 if kind=='service' else 1.5 if kind in ('residential','living_street') else 1
            for u,v in zip(pts,pts[1:]):
                d=math.dist(u,v)*penalty
                adj[u].append((v,d))
                if not flags&1: adj[v].append((u,d))
    return start,end,adj,main

def traverse(start,adj):
    queue=[(0,start)]
    distances={start:0}
    parent={}
    west,south,east,north=meta['bounds']
    while queue:
        cost,u=heapq.heappop(queue)
        if distances[u]<cost: continue
        for v,d in adj[u]:
            if not (west<v[0]<east and south<v[1]<north): continue
            if distances.get(v,math.inf)<=cost+d: continue
            distances[v]=cost+d
            parent[v]=u
            heapq.heappush(queue,(cost+d,v))
    return parent

def main():
    start,end,adj,main=graph()
    prev=traverse(start,adj)
    print('Nodes reached:',len(prev))
    covered={}
    for name,rings in meta['districts']:
        district=Polygon(points(rings[0]),list(map(points,rings[1:])))
        center=district.representative_point().coords[0]
        nearby=sorted(main.intersection(prev),key=lambda p:math.dist(p,center))
        match=next((p for p in nearby if district.contains(Point(*p))),None)
        if match: covered[name]=match
    print('Reachable districts:',json.dumps(covered))
    assert len(covered)==12
    route=[end]
    while route[-1]!=start: route.append(prev[route[-1]])
    route.append((-24,-6.876))
    route.reverse()
    print('Airport route:',len(route),'points,',round(sum(math.dist(a,b) for a,b in zip(route,route[1:])),1),'m')
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_text(json.dumps([dict(x=x,y=y) for x,y in route]))
if __name__=='__main__':main()
