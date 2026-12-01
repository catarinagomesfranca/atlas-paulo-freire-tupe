from pathlib import Path
import json, shutil, hashlib

ROOT = Path(__file__).resolve().parents[2]
DIST = Path(__file__).resolve().parents[1] / 'dist'
DEST = DIST / 'downloads'
DEST.mkdir(parents=True, exist_ok=True)
GROUPS = {
  'ANA': 'DADOS_BAIXADOS_ANA',
  'IBGE': 'DADOS_BAIXADOS_IBGE',
  'INCRA': 'DADOS_BAIXADOS_INCRA',
  'TERRABRASILIS': 'DADOS_BAIXADOS_TERRABRASILIS',
}
CATALOG = []
for group, folder in GROUPS.items():
    for file in sorted((ROOT / folder).iterdir()):
        if not file.is_file() or file.suffix.lower() not in ('.zip', '.gpkg'):
            continue
        cloud = file.stat().st_size < 10_000_000
        if cloud:
            out = DEST / group.lower() / file.name
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(file, out)
        CATALOG.append({
          'group': group,
          'name': file.name,
          'bytes': file.stat().st_size,
          'local': f'../../{folder}/{file.name}',
          'cloud': f'downloads/{group.lower()}/{file.name}' if cloud else None,
          'sha256': hashlib.sha256(file.read_bytes()).hexdigest() if cloud else None,
        })
(DIST / 'catalogo.json').write_text(json.dumps(CATALOG, ensure_ascii=False, indent=2), encoding='utf-8')
print('catalogados', len(CATALOG), 'nuvem', sum(bool(x['cloud']) for x in CATALOG))
