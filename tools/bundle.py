"""Build the deployable Pages archive and the private download fallback."""
from pathlib import Path
import base64
import json
import re
import zipfile
import zlib

root = Path(__file__).resolve().parent.parent / 'dist'
zippath = root / 'Jozi-Taxi-Rush-v10.zip'
page = root / 'transfer.html'
assets = sorted(f for f in root.iterdir() if f.is_file() and f != page
                and f.suffix != '.zip' and not f.name.startswith('.'))
manifest, embedded = [], {}
with zipfile.ZipFile(zippath, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    for file in assets:
        content = file.read_bytes()
        manifest.append([file.name, len(content), zlib.crc32(content)])
        if file.suffix == '.html' or file.name.startswith('_'):
            embedded[file.name] = base64.b64encode(content).decode()
        info = zipfile.ZipInfo(file.name)
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, content)
with zipfile.ZipFile(zippath) as z:
    assert z.testzip() is None
    assert {'_routes.json','_worker.js','index.html'}.issubset(z.namelist())
template = page.read_text()
template = re.sub(r'const manifest=.*','const manifest='+json.dumps(manifest,separators=(',',':')),template)
template = re.sub(r'const pages=.*','const pages='+json.dumps(embedded),template)
page.write_text(template)
print(f'{len(assets)} files, {zippath.stat().st_size} bytes')
