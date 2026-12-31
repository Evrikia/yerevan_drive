"""Stream relevant OSM features from Geofabrik Armenia PBF into local metric JSONL."""
import sys, json
from math import radians, cos, tan, asinh
import osmium as osm

origin = (40.1776,44.5126)
scale = 6378137 * cos(radians(origin[0]))
base = asinh(tan(radians(origin[0])))
def point(node):
    return [round(scale*radians(node.lon-origin[1]), 2),
            round(scale*(asinh(tan(radians(node.lat)))-base), 2)]

def near(node):
    return node.location.valid() and 40.04 < node.lat < 40.30 and 44.30 < node.lon < 44.70

def emit(kind, id, tags, points):
    print(json.dumps([kind,id,dict(tags),points],ensure_ascii=False,separators=(',',':')))

wanted = osm.filter.KeyFilter("building", "building:part", "highway", "natural", "landuse", "waterway", "water", "leisure", "aeroway", "amenity", "boundary", "historic", "tourism", "aerialway","barrier","man_made","area:highway","entrance","power","manhole")
source = osm.FileProcessor(sys.argv[1]).with_locations().with_areas().with_filter(wanted)
for obj in source:
    if obj.is_way():
        if not obj.tags.get('highway') and not obj.tags.get('aeroway') and not obj.tags.get('barrier') and not obj.tags.get('power'): continue
        if not obj.nodes or not near(obj.nodes[0]): continue
        if not all(n.location.valid() for n in obj.nodes): continue
        tags=dict(obj.tags)
        if 'highway' in tags:
            tags['_nodes']=[n.ref for n in obj.nodes]
        emit('line',obj.id,tags,[point(n) for n in obj.nodes])
    elif obj.is_area():
        for i,ring in enumerate(obj.outer_rings()):
            if not near(ring[0]): continue
            rings=[[point(n) for n in r] for r in [ring,*obj.inner_rings(ring)]]
            key=('w' if obj.from_way() else 'r')+str(obj.orig_id())+(f'-{i}' if i else '')
            emit('area',key,obj.tags,rings)
    elif obj.is_node() and near(obj):
        emit('node',obj.id,obj.tags,point(obj))
