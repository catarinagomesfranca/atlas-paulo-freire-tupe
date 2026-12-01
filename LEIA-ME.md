# Atlas territorial · Escola Municipal Paulo Freire

## Acessar

- Site público, sem login: https://atlas-paulo-freire-tupe.catarina-franc450086.chatgpt.site
- No computador com as bases originais, abra `ABRIR_SITE_HTML_CORRIGIDO.cmd`. Ele inicia o servidor local e abre o HTML corrigido no navegador, com acesso às quatro pastas de dados em `versao_02`.

## Organização

- `dist/`: site público publicado e arquivos de download aceitos pela hospedagem. `index.html` atualiza o serviço antigo do navegador e abre `atlas.html`.
- `dist/assets/`: imagem aérea reutilizada do site anterior e recortes cartográficos GeoJSON derivados das bases originais.
- `dist/downloads/`: oito arquivos originais hospedados para download.
- `scripts/preparar-camadas.py`: reproduz os recortes cartográficos.
- `scripts/preparar-tematicos.py`: recorta os shapefiles IBGE de bioma, vegetação, hidrografia, ocupação e municípios.
- `../fontes-tematicas/ibge/`: shapefiles originais de biomas e vegetação do IBGE, guardados fora do pacote do site.

Fontes adicionais: [Biomas do Brasil, IBGE 2025](https://geoftp.ibge.gov.br/informacoes_ambientais/estudos_ambientais/biomas/vetores/2025_Biomas-e-Sistema-Costeiro-Marinho-do-Brasil-1-250000_shp.zip) e [Mapa de Vegetação, IBGE 2025](https://geoftp.ibge.gov.br/informacoes_ambientais/vegetacao/vetores/escala_250_mil/versao_2025/vege_area.zip). Os dados cartográficos IBGE locais vêm das pastas `DADOS_BAIXADOS_IBGE` fornecidas.
- `scripts/preparar-catalogo.py`: recria o catálogo e as cópias menores de download.
- `scripts/iniciar-site-local.ps1`: serve o site e as bases do diretório `versao_02` no computador.
- `ABRIR_SITE_HTML_CORRIGIDO.cmd`: acesso único para abrir a versão HTML local.
- `scripts/preparar-dados-locais.py`: incorpora os recortes GeoJSON e o catálogo em `dist/assets/dados-locais.js`, permitindo que a seção 03 funcione mesmo quando `dist/index.html` é aberto diretamente do disco.
- `../pacotes/`: arquivo usado na publicação da versão hospedada.

## Mapas de localização

A localização da escola oferece três visualizações: Imagem Manaus 2024, Google Earth Pro e Google Maps. A imagem municipal é consultada diretamente no serviço cartográfico da Prefeitura de Manaus conforme a área visível; a cópia local da imagem serve de prévia. Os demais mapas da seção 03 usam uma base cartográfica clara, sem imagem de satélite, para destacar os vetores oficiais: bioma e vegetação (IBGE 2025), hidrografia e ocupação (IBGE), RDS e unidades de conservação (TerraBrasilis/INPE), ottobacia (ANA), gleba e parcelas SIGEF (INCRA). O mapa de dimensão classifica os polígonos SIGEF pela área geodésica total original; as faixas são descritivas, não uma identificação jurídica de latifúndio. O serviço de mosaicos do OpenStreetMap foi retirado após apresentar erro 403 nas laterais da imagem municipal.

## Limites dos dados

O cadastro escolar fornece um ponto aproximado da escola. A planta de 2017 é um contorno histórico. O processo SIGED descreve o Ecomuseu como anexo, mas não fornece coordenada própria comprovada. As camadas SIGEF, RDS e hidrografia orientam a pesquisa e não comprovam dominialidade. O mapa de bacia mostra a ottobacia ANA de nível 04, código 4811, que contém o ponto cadastral; não delimita a microbacia do lote. Todo o recorte local está dentro do bioma Amazônia no shapefile IBGE. A classificação de vegetação do IBGE é regional (1:250.000) e indica vegetação secundária na coordenada escolar, sem caracterizar a cobertura exata do imóvel. A área densamente edificada do IBGE também é generalizada nessa escala, e ausência de polígono não significa ausência de ocupação.

Os arquivos originais da ANA (GeoPackage, cerca de 490 MB), a Base Cartográfica Contínua do IBGE (ZIP, cerca de 798 MB) e três ZIPs entre 13 e 41 MB não couberam no repositório da hospedagem. Esses cinco arquivos permanecem nas pastas locais e estão listados no catálogo. O site hospedado permite baixar os outros oito arquivos; o site local permite baixar todos os treze.
