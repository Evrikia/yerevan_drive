"""Verify bundled Poly Haven originals. Use --restore to recover missing files."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--restore', action='store_true')
args = parser.parse_args()
assets = json.loads((root / 'scripts/materials.json').read_text())
for entry in assets:
    path = root / 'public/textures' / entry['file']
    if not path.exists() and args.restore:
        with urlopen(entry['url'], timeout=60) as source:
            data = source.read()
        if hashlib.sha256(data).hexdigest() != entry['sha256']:
            raise ValueError(f'New upstream revision for {path.name}, inspect before using it')
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as stream:
            stream.write(data)
    if hashlib.sha256(path.read_bytes()).hexdigest() != entry['sha256']:
        raise ValueError(f'Local asset differs from manifest: {path.name}')
print(f'Checked {len(assets)} bundled CC0 materials and HDR images')
