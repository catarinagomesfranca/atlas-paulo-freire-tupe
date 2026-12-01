"""Recorta dados oficiais para os mapas temáticos da região do Tupé.

Os arquivos originais permanecem em versao_02; apenas recortes leves são
publicados em dist/assets. Coordenadas de saída: longitude/latitude (SIRGAS 2000).
"""
from pathlib import Path
import json

import shapefile
from shapely.geometry import Point, box, mapping, shape

SITE = Path(__file__).resolve().parents[1]
ROOT = SITE.parent
OUT = SITE / "dist" / "assets"
IBGE = ROOT / "DADOS_BAIXADOS_IBGE" / "bc_250_shapefiles_2026_03_03"
EXTRA = ROOT / "fontes-tematicas" / "ibge"
ROI = box(-60.37, -3.09, -60.08, -2.89)
SCHOOL = Point(-60.2104998, -2.9687408)


def export(name, source, fields, tolerance=0.00008):
    reader = shapefile.Reader(str(source), encoding="utf-8")
    features = []
    for item in reader.iterShapeRecords(bbox=ROI.bounds):
        geometry = shape(item.shape.__geo_interface__).intersection(ROI)
        if geometry.is_empty:
            continue
        if tolerance:
            geometry = geometry.simplify(tolerance, preserve_topology=True)
        props = item.record.as_dict()
        props = {field: props.get(field) for field in fields if props.get(field) not in (None, "")}
        features.append({"type": "Feature", "geometry": mapping(geometry), "properties": props})
    target = OUT / f"{name}.geojson"
    target.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{name}: {len(features)} feições, {target.stat().st_size} bytes")
    return features


if __name__ == "__main__":
    biomas = export(
        "bioma_ibge",
        EXTRA / "biomas_2025_250mil" / "lml_bioma_e250k_v20250911_A.shp",
        ["NM_BIOMA", "CD_BIOMA"],
        0.00004,
    )
    assert any(shape(f["geometry"]).covers(SCHOOL) and f["properties"]["CD_BIOMA"] == "1" for f in biomas), "Escola fora do polígono esperado de Amazônia"

    vegetacao = export(
        "vegetacao_ibge",
        EXTRA / "vegetacao_2025_250mil" / "vege_area.shp",
        ["legenda_1", "legenda_2", "nm_uveg", "leg_sup", "clas_domi"],
        0.00008,
    )
    escola_vegetacao = [f["properties"] for f in vegetacao if shape(f["geometry"]).covers(SCHOOL)]
    print("Vegetação na coordenada escolar (escala 1:250.000):", escola_vegetacao)

    export("hidro_ibge_linhas", IBGE / "hid_trecho_drenagem_l.shp", ["nome", "tipotrecho", "regime"], 0.00008)
    export("hidro_ibge_agua", IBGE / "hid_massa_dagua_a.shp", ["nome", "tipomassad", "regime"], 0.00008)
    export("ocupacao_ibge", IBGE / "lml_area_densamente_edificada_a.shp", ["nome"], 0.00006)
    export("aglomerados_ibge", IBGE / "lml_aglomerado_rural_isolado_p.shp", ["nome", "tipoaglomr"], 0)
    export("municipios_ibge", IBGE / "lml_municipio_a.shp", ["nome", "geocodigo"], 0.00012)
