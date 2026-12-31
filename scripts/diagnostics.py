"""Per-segment gaps, city totals, and sampled terrain sightlines. Python standard library."""
import csv,gzip,json,math,struct,io
from pathlib import Path
root=Path(__file__).resolve().parents[1]
audit=root/'audit'
db=json.load(gzip.open(audit/'inventory.bin'))
photos={s['segment']:s['file'] for s in json.loads((audit/'references.json').read_text())}
with open(audit/'gaps.csv.gz','wb') as raw,gzip.GzipFile(filename='',mode='wb',fileobj=raw,mtime=0) as buf,io.TextIOWrapper(buf,encoding='utf8') as stream:
 w=csv.writer(stream)
 w.writerow('segment district network evidence_state surface left_appearance right_appearance grade furniture historical_forward historical_reverse current_forward current_reverse need'.split())
 for row in db['segments']:
  key='/'.join(map(str,row[:3]))
  state='missing' if row[8].endswith('missing') else 'inferred'
  way=db['ways'][str(row[0])]
  w.writerow([key,row[7],row[8],state,state,'inferred' if row[10] else 'missing','inferred' if row[11] else 'missing','inferred',state,photos.get(key,''),'','missing','missing',
  'photos-both+fronts+curbs+profile+furniture'+('+exits' if max(row[12:14])>2 else '')+('+deck' if way[6]&6 or row[14] else '')+('+access' if row[8] not in ('inferred','walk') else '')])
def grid(k):return struct.unpack('<263169H',(root/f'public/data/{k}.bin').read_bytes())
city,terrain=grid('terrain'),grid('horizon')
def height(g,x,y,step):
 x=x/step+256;y=y/step+256;i,j=math.floor(x),math.floor(y);u=x-i;v=y-j;k=j*513+i
 return .1*((1-v)*(g[k]*(1-u)+g[k+1]*u)+v*(g[k+513]*(1-u)+g[k+514]*u))
# Highest regional grid point in the Ararat massif, projected at game scale.
peak=max((h,(i%513-256)*320,(i//513-256)*320) for i,h in enumerate(terrain) if -23000<(i%513-256)*320<-14000 and -58000<(i//513-256)*320<-47000)
with open(audit/'skyline.csv','w') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow('checkpoint x_m y_m summit_x_m summit_y_m summit_m bearing_deg range_km apparent_elevation_deg highest_foreground_deg_above_horizontal foreground_blocks'.split())
 for name,x,y,*_ in [row for row in json.loads((audit/'checkpoints.json').read_text()) if len(row)==4]+[['Airport',-9658,-2824]]:
  h,u,v=peak;eye=height(city,x,y,64)+3;dist=math.hypot(u-x,v-y)
  def angle(z,d):return math.degrees(math.atan((z-eye)/d-d/12742000))
  top=angle(h*.1,dist)
  fore=max(angle(height(terrain,x+(u-x)*d/dist,y+(v-y)*d/dist,320),d) for d in range(1800,int(dist)-1600,240))
  w.writerow([name,x,y,u,v,h*.1,round(math.degrees(math.atan2(u-x,v-y))%360,2),round(dist/1000,2),round(top,2),round(fore,2),int(fore>=top)])
