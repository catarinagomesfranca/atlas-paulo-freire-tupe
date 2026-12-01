"""Empacota GeoJSON e catálogo para funcionar também em file://."""
from pathlib import Path
import json

site = Path(__file__).resolve().parents[1]
dist = site / 'dist'
camadas = {
    path.stem: json.loads(path.read_text(encoding='utf-8'))
    for path in sorted((dist / 'assets').glob('*.geojson'))
}
catalogo = json.loads((dist / 'catalogo.json').read_text(encoding='utf-8'))
destino = dist / 'assets' / 'dados-locais.js'
destino.write_text(
    'window.ATLAS_CAMADAS=' + json.dumps(camadas, ensure_ascii=False, separators=(',', ':')) + ';\n'
    + 'window.ATLAS_CATALOGO=' + json.dumps(catalogo, ensure_ascii=False, separators=(',', ':')) + ';\n',
    encoding='utf-8',
)
print(f'{len(camadas)} camadas em {destino} ({destino.stat().st_size} bytes)')
