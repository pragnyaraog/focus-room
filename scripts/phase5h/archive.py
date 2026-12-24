"""Create and re-read an allowlisted source review archive, excluding runtime state."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
import os
import re

root = Path(__file__).resolve().parents[2]
os.chdir(root)
archive = Path('phase5-review.zip')
sources = {Path(p) for p in ('package.json', 'package-lock.json', 'next.config.js',
    'middleware.js', 'jsconfig.json', 'eslint.config.mjs', 'scripts/phase3/start-local-next.mjs')}
for folder in ('app', 'components', 'middleware', 'lib', 'tests/unit/security', 'tests/fixtures',
               'tests/integration', 'scripts/phase5h', 'docs/phase5h', 'supabase/migrations'):
    for path in Path(folder).rglob('*'):
        if any(part.startswith('.') or part in ('node_modules','__pycache__') for part in path.parts):
            continue
        if path.is_file() and path.suffix in {'.mjs','.js','.jsx','.sh','.py','.sql','.md','.css','.txt','.json'}:
            sources.add(path)
sources.update(Path('docs').glob('phase5*.md'))
payload = {}
for path in sorted(sources):
    if path.is_symlink() or root not in path.resolve().parents:
        raise ValueError(path)
    data = path.read_bytes()
    if re.search(rb'AIza[\w-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[\w-]{20,}|eyJ[\w-]{20,}\.[\w-]{20,}\.[\w-]{20,}', data):
        raise ValueError(f'Review potential secret in {path}')
    payload[str(path)] = data
payload['SHA256SUMS'] = ''.join(f'{sha256(data).hexdigest()}  {name}\n' for name,data in payload.items()).encode()
with ZipFile(archive,'w') as output:
    for name,data in payload.items():
        output.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED)
with ZipFile(archive) as check:
    assert check.testzip() is None and set(check.namelist()) == set(payload)
    for line in check.read('SHA256SUMS').decode().splitlines():
        digest, name = line.split('  ',1)
        assert sha256(check.read(name)).hexdigest() == digest
digest = sha256(archive.read_bytes()).hexdigest()
Path(str(archive)+'.sha256').write_text(f'{digest}  {archive}\n')
print(len(payload)-1, 'payload files verified', digest)
