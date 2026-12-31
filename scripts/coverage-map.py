"""Embed the entire inventory in an offline HTML file, with no network requests."""
from pathlib import Path
from base64 import b64encode
import sys
root=Path(__file__).resolve().parents[1]/'audit'
template=(root/'index.html').read_text()
blob=b64encode((root/'inventory.bin').read_bytes()).decode()
Path(sys.argv[1]).write_text(template.replace('__INVENTORY__',blob))
