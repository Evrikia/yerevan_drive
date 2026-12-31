"""Bundle the captured developer comparisons into an offline HTML viewer."""
from pathlib import Path
from base64 import b64encode
import json,sys
root=Path(__file__).resolve().parents[1]
audit=root/'audit'
survey=root/'docs/reconstruction/survey'
def data(path):return 'data:image/jpeg;base64,'+b64encode(path.read_bytes()).decode()
def load(path):return json.loads(path.read_text())
views=load(audit/'views.json')
payload=dict(views=views,sources=load(audit/'references.json'),records=load(survey/'cameras.json'),
             photos={v['image']:data(audit/'photos'/v['image']) for v in views if 'image' in v},
             images={v['id']:data(survey/(v['id']+'.jpg')) for v in views})
template=(audit/'camera.html').read_text()
Path(sys.argv[1]).write_text(template.replace('/*OFFLINE*/ null',json.dumps(payload,ensure_ascii=False)))
