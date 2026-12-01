from pathlib import Path
import json
import shapefile
import sqlite3
from shapely import wkb
from shapely.geometry import shape, mapping, box
from pyproj import Geod

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parents[1] / 'dist' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
ROI = box(-60.37, -3.09, -60.08, -2.89)
GEOD = Geod(ellps='GRS80')
dimension_features = []

SOURCES = {
    'rds_tupe': ROOT / 'DADOS_BAIXADOS_TERRABRASILIS/RES_SUST_TUPE_/REC_RES_TUPE.shp',
    'gleba_cuieiras': ROOT / 'DADOS_BAIXADOS_INCRA/REC_GLEBA_CUIEIRAS_TARUMA/REC_GLEBA_CUIEIRAS.shp',
    'sigef_publico': ROOT / 'DADOS_BAIXADOS_INCRA/Sigef Público_AM/Sigef Público_AM.shp',
    'sigef_privado': ROOT / 'DADOS_BAIXADOS_INCRA/Sigef Privado_AM/Sigef Privado_AM.shp',
    'unidades_conservacao': ROOT / 'DADOS_BAIXADOS_TERRABRASILIS/conservation_units_legal_amazon/conservation_units_legal_amazon.shp',
    'hidrografia': ROOT / 'DADOS_BAIXADOS_TERRABRASILIS/hydrography_amazonia_legal_v20261016/hydrography_amazonia_legal_v20261016.shp',
}

for name, path in SOURCES.items():
    reader = shapefile.Reader(str(path), encoding='latin1')
    fields = [field[0] for field in reader.fields[1:]]
    features = []
    for item in reader.iterShapeRecords():
        bounds = box(*item.shape.bbox)
        if not ROI.intersects(bounds):
            continue
        geometry = shape(item.shape.__geo_interface__)
        clipped = geometry.intersection(ROI)
        if clipped.is_empty:
            continue
        clipped = clipped.simplify(0.00018, preserve_topology=True)
        props = dict(zip(fields, item.record))
        props = {k: str(v) for k, v in props.items() if k in ('nome', 'nome_area', 'categoria', 'municipio_', 'ano_cria', 'class_name', 'status') and v is not None}
        if name in ('sigef_publico', 'sigef_privado'):
            area_ha = abs(GEOD.geometry_area_perimeter(geometry)[0]) / 10000
            props['area_ha'] = round(area_ha, 1)
            props['classe_area'] = '< 100 ha' if area_ha < 100 else ('100–500 ha' if area_ha < 500 else '≥ 500 ha')
            dimension_features.append({'type': 'Feature', 'geometry': mapping(clipped), 'properties': {**props, 'base_sigef': 'Público' if name == 'sigef_publico' else 'Privado'}})
        features.append({'type': 'Feature', 'geometry': mapping(clipped), 'properties': props})
    target = OUT / f'{name}.geojson'
    target.write_text(json.dumps({'type': 'FeatureCollection', 'features': features}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(name, len(features), target.stat().st_size)

target = OUT / 'sigef_dimensao.geojson'
target.write_text(json.dumps({'type': 'FeatureCollection', 'features': dimension_features}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('sigef_dimensao', len(dimension_features), target.stat().st_size)

# Ottobacia ANA de nível 04 que contém o ponto cadastral da escola.
gpkg = ROOT / 'DADOS_BAIXADOS_ANA/geoft_bho_ach_otto_nivel_04.gpkg'
with sqlite3.connect(gpkg) as db:
    blob, code = db.execute('SELECT geom, wts_cd_pfafstetterbasin FROM geoft_bho_ach_otto_nivel_04 WHERE fid = 1201').fetchone()
envelope_bytes = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(blob[3] >> 1) & 7]
basin = wkb.loads(blob[8 + envelope_bytes:]).simplify(0.001, preserve_topology=True)
target = OUT / 'bacia_ana.geojson'
target.write_text(json.dumps({'type': 'FeatureCollection', 'features': [
    {'type': 'Feature', 'geometry': mapping(basin), 'properties': {'nome': 'Ottobacia ANA nível 04', 'codigo': code}}
]}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('bacia_ana', code, target.stat().st_size)
