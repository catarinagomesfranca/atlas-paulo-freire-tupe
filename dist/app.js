const SCHOOL=[-2.9687408,-60.2104998];
const OUTLINE=[[-2.9684687422,-60.2106508234],[-2.9687063166,-60.2104314423],[-2.9686526020,-60.2103687955],[-2.9688615479,-60.2101742187],[-2.9690558230,-60.2103691288],[-2.9685810538,-60.2108160577]];
// Croqui fornecido pela usuária, calibrado com o contorno histórico da escola.
// Área hipotética: não representa levantamento, limite oficial ou domínio.
const MUSEUM_OUTLINE=[[-2.9682606422,-60.2103342888],[-2.9680145911,-60.2099182435],[-2.9685681344,-60.2094939614],[-2.9688454814,-60.2099403586]];
// Centro aproximado do polígono hipotético acima; não é coordenada cadastral do museu.
const MUSEUM_POINT=[-2.9684266032,-60.2099193700];
const layers={};let map,catalog=[];
let currentTheme='localizacao',currentView='municipal',municipalPreview,municipalDetail,imageryTimer,imageryRequest=0;
let routeReady=false,restoringRoute=false;
function setRoute(kind,id){
  if(!routeReady||restoringRoute)return;
  const hash='#'+[kind,id].filter(Boolean).map(encodeURIComponent).join('/');
  try{sessionStorage.setItem('atlasRoute',hash)}catch{}
  if(location.hash!==hash)history.pushState(null,'',hash);
}
function restoreRoute(){
  if(!routeReady)return;
  const [kind,rawId]=location.hash.slice(1).split('/');
  let id='';try{id=decodeURIComponent(rawId||'')}catch{return}
  try{sessionStorage.setItem('atlasRoute',location.hash||'#map/localizacao')}catch{}
  restoringRoute=true;
  try{
    if(kind==='map'&&themes[id])showMap(id);
    else if(kind==='portal'&&portals[id])showPortal(id);
    else if(kind==='data'&&['ANA','IBGE','INCRA','TERRABRASILIS'].includes(id))showData(id);
    else if(kind==='research')showStudies();
    else if(kind==='laws')showLaws();
    else if(kind==='concept')showConceptMaps(id);
    else showMap('localizacao');
  }finally{restoringRoute=false}
}
const municipalPending=new Set();
const MUNICIPAL_IMAGE='https://pmm.manaus.am.gov.br/image/rest/services/IMAGE_SIRGAS2000/IMAGENS_2024_ZONA_RURAL_SRGS2000/ImageServer/exportImage';
const PREVIEW_BOUNDS=[[-2.973985519571114,-60.21768408147282],[-2.964944838513893,-60.20329015527192]];
const themes={
localizacao:{title:'Localização da escola',summary:'Ponto cadastral da escola, planta histórica de 2017, área hipotética do museu e imagem rural municipal de 2024.',center:SCHOOL,zoom:17,show:['museu','planta','escola'],legend:[['Ponto cadastral da escola','#116bd0','#116bd0','dot'],['Contorno histórico da escola (2017)','#c9ec72','#c9ec7260'],['Área hipotética do Ecomuseu Tarumã','#d25b3a','#d25b3a30']],note:'O contorno da escola vem da planta histórica de 2017. O contorno do Ecomuseu Tarumã foi interpretado de um croqui fornecido pela solicitante; não há levantamento georreferenciado nem perímetro oficial confirmado. Nenhum dos desenhos comprova limite atual, domínio ou propriedade.'},
bioma:{title:'Bioma Amazônia · IBGE 2025',summary:'Recorte do limite oficial de biomas do IBGE (1:250.000) sobre a região de Manaus e da escola.',center:[-2.9687408,-60.2104998],zoom:14,resetZoom:14,show:['bioma','municipios','agua','rds','escola'],legend:[['Bioma Amazônia no recorte','#367c52','#d9eacb'],['RDS do Tupé','#098e72','#098e7226'],['Massas d’água · IBGE','#338db3','#a6d5e6'],['Escola','#116bd0','#116bd0','dot']],note:'Todo o recorte local pertence ao bioma Amazônia segundo o IBGE (2025, escala 1:250.000). O limite do bioma está fora desta janela; a mancha verde representa a interseção do polígono oficial com a área de estudo. A barra de 500 m indica a escala de visualização; a camada de biomas continua regional, em 1:250.000. As classes de cobertura vegetal aparecem no mapa Vegetação e floresta.',source:'IBGE · Biomas 2025 (1:250.000), hidrografia e municípios; TerraBrasilis/INPE · RDS do Tupé'},
rds:{title:'RDS do Tupé e unidades de conservação',summary:'Limites vetoriais de unidades de conservação na área de estudo.',center:SCHOOL,zoom:14,resetZoom:14,show:['municipios','ucs','rds','agua','ucsContorno','rdsContorno','escola'],legend:[['RDS do Tupé','#008e70','#48b99355'],['Outras unidades de conservação','#8d62b4','#8d62b422'],['Massas d’água · IBGE','#338db3','#a6d5e6'],['Escola','#116bd0','#116bd0','dot']],note:'Os limites orientam a consulta ambiental. A incidência sobre uma parcela requer sobreposição e validação com a fonte oficial atualizada.',source:'TerraBrasilis/INPE · unidades de conservação; IBGE · hidrografia e municípios'},
hidrografia:{title:'Hidrografia do entorno',summary:'Trechos de drenagem e massas d’água do IBGE, com a camada hidrográfica TerraBrasilis/INPE.',center:SCHOOL,zoom:14,resetZoom:14,show:['territorioHidro','municipios','hidro','agua','drenagem','drenagemHit','escola'],legend:[['Território municipal · IBGE','#819d8d','#eef3e9'],['Trechos de drenagem · IBGE','#087aa9','#087aa9','line'],['Massas d’água · IBGE','#338db3','#a6d5e6'],['Hidrografia · INPE','#71aacc','#8cc6dd66'],['Escola','#116bd0','#116bd0','dot']],note:'Clique também no território fora dos cursos e massas d’água para identificar o município e os limites de leitura da base hidrográfica. A massa d’água mais próxima da escola não tem nome no atributo do polígono IBGE. A camada de trechos de drenagem que a cruza identifica, entre outros, o Igarapé Tarumã-Mirim e o Igarapé Acácia; não é possível atribuir automaticamente um único nome ao polígono. Camadas regionais não resolvem pequenos cursos d’água no lote. APP e distância à margem exigem levantamento de maior escala e análise normativa.',source:'IBGE · Base Cartográfica 1:250.000 e municípios; TerraBrasilis/INPE · hidrografia'},
bacia:{title:'Ottobacia ANA · nível 04',summary:'Polígono da ottobacia ANA código 4811, com rede de drenagem do IBGE.',center:[-2.9,-60.14],zoom:10,show:['bacia','municipios','agua','drenagem','escola'],legend:[['Ottobacia ANA 4811','#c37a25','#edc88255'],['Trechos de drenagem · IBGE','#087aa9','#087aa9','line'],['Massas d’água · IBGE','#338db3','#a6d5e6'],['Escola','#116bd0','#116bd0','dot']],note:'A ottobacia é uma unidade regional da ANA, nível 04. Não define microbacia, APP ou situação hídrica do lote.',source:'ANA · BHO Ottocodificada nível 04; IBGE · drenagem e massas d’água'},
vegetacao:{title:'Vegetação e formações florestais',summary:'Classes do Mapa de Vegetação do IBGE (2025, escala 1:250.000) recortadas para o entorno escolar.',center:SCHOOL,zoom:14,resetZoom:14,show:['vegetacao','municipios','escola'],legend:[['Floresta ombrófila densa','#236d4a','#5a9d70'],['Floresta ombrófila aberta','#579963','#9cc583'],['Campinarana florestada','#816eab','#b9a8d0'],['Formação pioneira','#378e8b','#7fc4ad'],['Vegetação secundária','#af8535','#e3bf70'],['Área agrícola','#b16d43','#dfa479'],['Corpo d’água continental · mapa de vegetação IBGE','#338db3','#a6d5e6'],['Escola','#116bd0','#116bd0','dot']],note:'Na coordenada escolar, a classe do IBGE é vegetação secundária. A escala 1:250.000 descreve o contexto regional e não comprova cobertura, uso ou restrição dentro do terreno.',source:'IBGE · Mapa de Vegetação 2025 (1:250.000) e municípios'},
fundiario:{title:'Gleba Cuieiras e parcelas SIGEF',summary:'Gleba e parcelas públicas e privadas dos shapefiles INCRA/SIGEF fornecidos.',center:[-2.98,-60.22],zoom:12,show:['municipios','gleba','publico','privado','escola'],legend:[['Gleba Cuieiras-Tarumã · Parte 01','#58a65f','#cfe6c8'],['P.A. Tarumã-Mirim · Parte 1','#278e4f','#78bc88'],['Outras parcelas SIGEF públicas','#278e4f','#9bd5a0'],['Parcelas SIGEF privadas','#9467b1','#b899d366'],['Limite da gleba · camada INCRA','#db902e','#e9b96600','line'],['Escola','#116bd0','#116bd0','dot']],note:'Os dois tons de verde identificam polígonos públicos sobrepostos no cadastro SIGEF. A sobreposição cartográfica não prova domínio, matrícula, posse ou situação jurídica da escola.',source:'INCRA · Gleba Cuieiras e SIGEF público/privado; IBGE · municípios'},
ocupacao:{title:'Ocupação mapeada e cadastro fundiário',summary:'Povoados rurais do IBGE e parcelas SIGEF na região da escola.',center:[-2.986,-60.22],zoom:12,show:['municipios','gleba','publico','privado','ocupacao','aglomerados','escola'],legend:[['Povoados rurais · IBGE','#9e573f','#e19c76','dot'],['Área densamente edificada · IBGE','#aa6046','#df9c7b'],['Gleba Cuieiras-Tarumã · Parte 01','#58a65f','#cfe6c8'],['P.A. Tarumã-Mirim · Parte 1','#278e4f','#78bc88'],['Outras parcelas SIGEF públicas','#278e4f','#9bd5a0'],['Parcelas SIGEF privadas','#9467b1','#b899d366'],['Limite da gleba · camada INCRA','#db902e','#e9b96600','line'],['Escola','#116bd0','#116bd0','dot']],note:'Os dois tons de verde identificam polígonos públicos sobrepostos no cadastro SIGEF. Pontos de povoado e área edificada são generalizados na escala 1:250.000; o cadastro não comprova ocupação real ou domínio.',source:'IBGE · aglomerados rurais e áreas densamente edificadas 1:250.000; INCRA · gleba e SIGEF'},
dimensao:{title:'Dimensão das parcelas cadastradas',summary:'Área total calculada dos polígonos SIGEF que intersectam o recorte da escola.',center:[-2.986,-60.22],zoom:12,show:['municipios','gleba','dimensao','escola'],legend:[['Menos de 100 ha','#699e67','#b6d6a8'],['100 a 500 ha','#cc933f','#e8c88a'],['500 ha ou mais','#9c5c8d','#c9a7c1'],['Gleba Cuieiras','#db902e','#e9b96633'],['Escola','#116bd0','#116bd0','dot']],note:'Faixas descritivas calculadas da área total dos polígonos originais, antes do recorte do mapa. Elas não equivalem à classificação jurídica de latifúndio, que depende de módulos fiscais e outros requisitos. A certificação não prova domínio.',source:'INCRA · shapefiles SIGEF público/privado; área geodésica calculada em SIRGAS 2000'}
};
for(const [id,theme] of Object.entries(themes)){
  if(id==='localizacao')continue;
  // Mantém a escola por último na ordem das camadas.
  theme.show.splice(theme.show.indexOf('escola'),0,'museuPonto');
  theme.legend.push(['Ecomuseu Tarumã · ponto aproximado (croqui)','#d25b3a','#d25b3a','dot']);
  theme.note+=' O ponto do Ecomuseu Tarumã representa apenas o centro do contorno hipotético desenhado a partir de um croqui; a localização e o perímetro não foram levantados em campo. Os dois pontos permanecem nas respectivas coordenadas. Como a distância entre eles é pequena, amplie o mapa para distingui-los na escala regional.';
  theme.source+='; croqui fornecido pela solicitante (ponto aproximado do museu)';
}
const portals={sigef:['Sistema de Gestão Fundiária · SIGEF','https://www.gov.br/governodigital/pt-br/infraestrutura-nacional-de-dados/territoriais/bases-e-sistemas/sigef/sigef','Conheça o SIGEF e acesse, pela página oficial, a consulta de parcelas georreferenciadas.'],incra:['Instituto Nacional de Colonização e Reforma Agrária · INCRA','https://www.gov.br/incra/pt-br/assuntos/sistemas','Sistemas oficiais do INCRA, incluindo o Acervo Fundiário.'],ana:['Agência Nacional de Águas e Saneamento Básico · ANA','https://dadosabertos.ana.gov.br/','Catálogo oficial de dados abertos de hidrografia e bacias.'],car:['Cadastro Ambiental Rural · CAR','https://consulta.car.gov.br/','Consulta pública do CAR. O cadastro ambiental não prova propriedade.'],terrabrasilis:['TerraBrasilis · INPE','https://terrabrasilis.dpi.inpe.br/','Monitoramento territorial e ambiental da Amazônia.']};
const portalPreviews={sigef:['sigef.jpg','Página do Governo Digital sobre o SIGEF','https://www.gov.br/governodigital/pt-br/infraestrutura-nacional-de-dados/territoriais/bases-e-sistemas/sigef/sigef'],incra:['incra.jpg','Página de sistemas do INCRA, com acesso ao Acervo Fundiário','https://www.gov.br/incra/pt-br/assuntos/sistemas'],ana:['ana.jpg','Portal de Dados Abertos da ANA','https://dadosabertos.ana.gov.br/'],car:['car.jpg','Consulta Pública do CAR','https://consulta.car.gov.br/']};
const studies=[
['Arqueologia','Gestão do patrimônio arqueológico na Amazônia: curadoria compartilhada na RDS do Tupé','UNICAMP · Revista Arqueologia Pública · 2017','https://periodicos.sbu.unicamp.br/ojs/index.php/rap/article/view/8649677'],
['Território','População tradicional e espaço protegido: comunidades da RDS do Tupé','UEPG · Emancipação · 2015','https://revistas.uepg.br/index.php/emancipacao/pt_BR/article/view/7453'],
['Turismo','Os significados do turismo comunitário indígena na RDS do Tupé','UESC · CULTUR · 2011','https://funartemaisdigital.funarte.gov.br/periodicos/os-significados-do-turismo-comunitario-indigena-sob-a-perspectiva-do-desenvolvimento-local-o-caso-da-reserva-de-desenvolvimento-sustentavel-do-tupe-am-3/'],
['Comunidades','Desenvolvimento socioambiental na comunidade São João do Tupé','IJDR · 2022','https://www.journalijdr.com/node/10814'],
['Educação','Os estilos de pensamento de professores que ensinam biodiversidade na RDS do Tupé','Revista de Ensino de Biologia · 2024','https://renbio.org.br/index.php/sbenbio/article/view/1638']
];
const laws=[
['Municipal','Plano Diretor Urbano e Ambiental de Manaus · LC 002/2014','https://www2.manaus.am.gov.br/docs/portal/secretarias/implurb/Legisla%C3%A7%C3%A3o/01-Plano%20Diretor/PLANO%20DIRETOR%202014%20-%20SEM%20LOGO.pdf','assets/leis-e-fontes/01_plano_diretor_manaus_2014.pdf'],
['Municipal','Decreto 8.044/2005 · criação da RDS do Tupé','https://www.manaus.am.gov.br/semmas/wp-content/uploads/sites/26/2023/08/Decreto-8.044-de-25-de-Agosto-de-2005.pdf','assets/leis-e-fontes/02_decreto_rds_tupe_8044_2005.pdf'],
['Federal','Lei 9.985/2000 · Sistema Nacional de Unidades de Conservação','https://www.planalto.gov.br/ccivil_03/leis/l9985.htm','assets/leis-e-fontes/03_lei_9985_2000_snuc.pdf'],
['Federal','Lei 12.651/2012 · proteção da vegetação nativa e CAR','https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651compilado.htm','assets/leis-e-fontes/04_lei_12651_2012_vegetacao_car.pdf'],
['Federal','Lei 13.465/2017 · regularização fundiária','https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13465.htm','assets/leis-e-fontes/05_lei_13465_2017_regularizacao_fundiaria.pdf'],
['Federal','Lei 6.015/1973 · registros públicos','https://www.planalto.gov.br/ccivil_03/leis/l6015compilada.htm','assets/leis-e-fontes/06_lei_6015_1973_registros_publicos.pdf'],
['Gestão local','Prefeitura de Manaus · plano de gestão da RDS do Tupé','https://www.manaus.am.gov.br/noticia/sustentabilidade/plano-de-gestao-define-novas-regras-de-uso-da-rds-do-tupe-para-as-comunidades-tradicionais/','assets/leis-e-fontes/07_pagina_prefeitura_plano_gestao_rds_tupe.pdf','PDF da notícia oficial; não é o plano de gestão integral.'],
['Dados oficiais','Portal de mapas temáticos de Manaus','https://www.manaus.am.gov.br/noticia/planejamento-urbano/mapas-tematicos-de-manaus-sao-atualizados-e-tem-versao-digital-disponivel-pela-prefeitura/','assets/leis-e-fontes/08_pagina_prefeitura_mapas_tematicos_manaus.pdf','PDF da notícia oficial; não inclui os mapas digitais.']
];
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function active(kind,id){document.querySelectorAll('#menu button').forEach(b=>b.classList.toggle('active',b.dataset.kind===kind&&b.dataset.id===id));}
function showMap(id){
  const t=themes[id];currentTheme=id;active('map',id);
  setRoute('map',id);
  document.getElementById('content-view').hidden=true;
  document.getElementById('map-view').hidden=false;
  document.getElementById('map-title').textContent=t.title;
  document.getElementById('map-summary').textContent=t.summary;
  document.getElementById('map-note').textContent=t.note;
  document.getElementById('map-source').textContent=t.source||'Prefeitura de Manaus · imagem rural 2024; cadastro escolar; planta histórica de 2017; croqui do museu fornecido pela solicitante';
  document.getElementById('map-legend').innerHTML=t.legend.map(([label,color,fill,type])=>`<div class="legend-row"><span class="swatch ${type||''}" style="--c:${color};--fill:${fill}"></span>${esc(label)}</div>`).join('');
  const locationTheme=id==='localizacao';
  document.getElementById('map-toolbar').hidden=!locationTheme;
  document.querySelector('.map-bottom').hidden=!locationTheme;
  document.getElementById('map-credit').textContent=locationTheme?'Imagem rural 2024: Prefeitura de Manaus · Cadastro escolar, planta de 2017 e croqui do museu · SIRGAS 2000':t.source+' · SIRGAS 2000';
  if(!locationTheme) setMapView('municipal');
  if(locationTheme)municipalPreview.addTo(map);
  else{clearTimeout(imageryTimer);++imageryRequest;municipalPending.forEach(layer=>map.removeLayer(layer));municipalPending.clear();map.removeLayer(municipalPreview);if(municipalDetail){map.removeLayer(municipalDetail);municipalDetail=null}}
  Object.values(layers).forEach(layer=>map.removeLayer(layer));
  layers.escola.setRadius(locationTheme?4:2);
  layers.escola.setStyle({weight:locationTheme?1:0,opacity:locationTheme?1:0});
  t.show.forEach(key=>{if(layers[key])layers[key].addTo(map)});
  requestAnimationFrame(()=>{map.invalidateSize();map.setView(t.center,t.zoom);scheduleMunicipalImage()});
}
const relatedMaps={ANA:['bacia'],IBGE:['bioma','hidrografia','vegetacao','ocupacao'],INCRA:['fundiario','ocupacao','dimensao'],TERRABRASILIS:['rds','hidrografia']};
function showContent(kind,id,title,summary,html){active(kind,id);if(kind!=='concept')setRoute(kind,kind==='portal'||kind==='data'?id:null);document.getElementById('map-view').hidden=true;document.getElementById('content-view').hidden=false;document.getElementById('content-kicker').textContent=({portal:'01 / PORTAIS OFICIAIS',data:'02 / DADOS BAIXADOS',research:'04 / PESQUISA CIENTÍFICA',laws:'05 / LEIS E FONTES',concept:'06 / MAPAS CONCEITUAIS'})[kind];document.getElementById('content-title').textContent=title;document.getElementById('content-summary').textContent=summary;document.getElementById('content-body').innerHTML=html;const hideMapControls=['portal','research','laws','concept'].includes(kind);const back=document.getElementById('back-map');back.hidden=hideMapControls;back.textContent='Ir ao mapa';back.onclick=()=>showMap(relatedMaps[id]?.[0]||'localizacao');}
function showPortal(id){const [title,url,desc]=portals[id],preview=portalPreviews[id];const visual=preview?`<figure class="portal-preview"><img src="assets/portais/${preview[0]}" alt="Captura da página oficial: ${esc(preview[1])}" loading="eager"><figcaption>Prévia estática capturada em 09/11/2026: <a href="${preview[2]}" target="_blank" rel="noopener noreferrer">${esc(preview[1])} ↗</a>. Para consultar dados atuais, abra o portal oficial.</figcaption></figure>`:`<iframe class="portal-frame" title="Portal oficial: ${esc(title)}" src="${url}" loading="lazy" referrerpolicy="no-referrer"></iframe>`;showContent('portal',id,title,desc,`<div class="notice">${preview?'A imagem abaixo mostra uma captura da página oficial. Ela não é interativa; use o botão para consultar o portal atualizado.':'O portal original será carregado abaixo quando permitir incorporação. Se a página ficar em branco ou indicar bloqueio, abra o site oficial no botão.'}</div><a class="portal-link" target="_blank" rel="noopener noreferrer" href="${url}">Abrir portal oficial em nova aba ↗</a><div class="portal-help">Área de interesse: Manaus (AM), Agrovila Amazonino Mendes, RDS do Tupé. Coordenada de busca: 2,9687408° S; 60,2104998° O.</div>${visual}`);}
function size(n){return n>=1e9?(n/1e9).toFixed(2)+' GB':(n/1e6).toFixed(1)+' MB'}
function showData(group){const items=catalog.filter(x=>x.group===group),local=location.protocol==='file:'||(['localhost','127.0.0.1'].includes(location.hostname)&&location.pathname.includes('/site-territorio-paulo-freire/dist/'));const rows=items.map(x=>`<div class="file-row"><div><strong>${esc(x.name)}</strong><small>Formato original · ${size(x.bytes)} · ${group}</small></div><div class="file-actions">${x.cloud?`<a class="primary" href="${x.multipart&&location.protocol==='file:'?'https://atlas-paulo-freire-tupe.catarina-franc450086.chatgpt.site/'+encodeURI(x.cloud):encodeURI(x.cloud)}" ${x.multipart||x.external?'target="_blank" rel="noopener noreferrer"':'download'}>Download na nuvem</a>`:''}${local?`<a href="${encodeURI(x.local)}" download>Download local</a>`:''}${!x.cloud?'<span class="tag">Cópia local; nuvem pendente</span>':''}</div></div>`).join('');const related=(relatedMaps[group]||[]).map(id=>`<button type="button" class="minor-button" data-related-map="${id}">${esc(themes[id].title)}</button>`).join('');showContent('data',group,`Dados baixados · ${group}`,`${items.length} arquivo(s) no formato original, sem converter as bases.`,`<div class="notice">Os itens com “Download na nuvem” estão disponíveis no site hospedado ou no servidor oficial indicado. Os itens marcados como “nuvem pendente” permanecem apenas nas pastas locais de versao_02. Ao abrir o HTML local, aparece “Download local”. ZIPs de shapefile mantêm os componentes necessários. O ZIP maior da TerraBrasilis é reunido e conferido no navegador antes de baixar.</div>${rows||'<div class="notice">Não há arquivos originais catalogados.</div>'}<div class="related-maps"><strong>Mapas temáticos relacionados</strong><div>${related}</div></div>`);}
function showStudies(){showContent('research','research','Pesquisa científica da região','Cinco publicações sobre a RDS do Tupé, baixo Rio Negro e temas próximos à análise territorial.',`<div class="cards">${studies.map(([tag,title,source,url],index)=>`<article class="card"><span class="card-kicker">${esc(tag)}</span><h3>${esc(title)}</h3><p>${esc(source)}</p><div class="study-actions"><a href="${url}" target="_blank" rel="noopener noreferrer">Acessar publicação no site oficial ↗</a><button type="button" data-download-study="${index}">Baixar PDF ↓</button></div></article>`).join('')}</div>`);}
const studyPdfFiles=['01_arqueologia_rds_tupe.pdf','02_populacao_tradicional_rds_tupe.pdf','03_turismo_comunitario_indigena.pdf','04_desenvolvimento_socioambiental_sao_joao.pdf','05_ensino_biodiversidade_rds_tupe.pdf'];
async function downloadStudyPdf(button){
  const index=Number(button.dataset.downloadStudy),name=studyPdfFiles[index];
  if(!name)return;
  button.disabled=true;
  try{
    const key=`estudo-${String(index+1).padStart(2,'0')}`;
    if(!window.ATLAS_DOWNLOADS?.[key]){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=`assets/pesquisa-cientifica/downloads/${key}.js`;
        script.onload=resolve;
        script.onerror=()=>reject(new Error(`Arquivo de download indisponível: ${key}`));
        document.head.append(script);
      });
    }
    const encoded=window.ATLAS_DOWNLOADS?.[key];
    if(!encoded)throw new Error(`PDF não preparado: ${key}`);
    const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const link=document.createElement('a');
    link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(error){console.error('Falha ao baixar estudo científico',error);alert('Não foi possível baixar o PDF. Tente novamente.');}
  finally{button.disabled=false}
}
function showLaws(){showContent('laws','laws','Leis, normas e fontes oficiais','Referências para conferir conservação, regularização, cadastro e registro de imóveis.',`<div class="notice">A incidência de cada norma sobre o terreno depende de localização confirmada, documentos de domínio e análise jurídica. A inscrição em SIGEF ou CAR, isoladamente, não comprova propriedade.</div><div class="cards">${laws.map(([tag,title,url,pdf,note],index)=>`<article class="card"><span class="card-kicker">${esc(tag)}</span><h3>${esc(title)}</h3><div class="law-actions"><a href="${url}" target="_blank" rel="noopener noreferrer">Consultar fonte oficial ↗</a><button type="button" data-download-law="${index}">Baixar PDF ↓</button></div>${note?`<small class="law-pdf-note">${esc(note)}</small>`:''}</article>`).join('')}</div>`);}
async function downloadLawPdf(button){
  const index=Number(button.dataset.downloadLaw),item=laws[index];
  if(!item)return;
  button.disabled=true;
  try{
    const key=`lei-${String(index+1).padStart(2,'0')}`;
    if(!window.ATLAS_DOWNLOADS?.[key]){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=`assets/leis-e-fontes/downloads/${key}.js`;
        script.onload=resolve;
        script.onerror=()=>reject(new Error(`Arquivo de download indisponível: ${key}`));
        document.head.append(script);
      });
    }
    const encoded=window.ATLAS_DOWNLOADS?.[key];
    if(!encoded)throw new Error(`PDF não preparado: ${key}`);
    const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const link=document.createElement('a');
    link.href=url;link.download=item[3].split('/').pop();
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(error){console.error('Falha ao baixar PDF normativo',error);alert('Não foi possível baixar o PDF. Tente novamente.');}
  finally{button.disabled=false}
}
function showConceptMaps(selectedId){
  const items=window.ATLAS_MAPAS_CONCEITUAIS||[];
  if(!items.length){showContent('concept','concept','Mapas conceituais dos textos','Pré-visualização indisponível.','<div class="notice">O catálogo de mapas conceituais não foi carregado.</div>');return}
  const count={estudos:0,leis:0};
  const buttons=items.map((item,index)=>`<button type="button" class="concept-item${index===0?' selected':''}" data-concept-id="${esc(item.id)}" aria-pressed="${index===0}"><span>${item.group==='estudos'?'PESQUISA CIENTÍFICA':'LEIS E FONTES'} · ${String(++count[item.group]).padStart(2,'0')}</span><strong>${esc(item.title)}</strong><small>${item.pages.length} ${item.pages.length===1?'mapa':'mapas'} · PDF horizontal</small></button>`).join('');
  showContent('concept','concept','Mapas conceituais dos textos',`${items.length} referências, ${items.reduce((total,item)=>total+item.pages.length,0)} mapas com pré-visualização e acesso aos PDFs em formato horizontal.`,`<div class="concept-layout"><div class="concept-list" aria-label="Textos com mapas conceituais">${buttons}</div><div class="concept-preview" id="concept-preview" aria-live="polite"></div></div>`);
  showConceptPreview(items.some(item=>item.id===selectedId)?selectedId:items[0].id);
}
async function downloadConceptPdf(button){
  const item=(window.ATLAS_MAPAS_CONCEITUAIS||[]).find(entry=>entry.id===button.dataset.downloadConcept);
  if(!item)return;
  button.disabled=true;
  try{
    if(!window.ATLAS_DOWNLOADS?.[item.id]){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=`assets/mapas-conceituais/downloads/${item.id}.js`;
        script.onload=resolve;
        script.onerror=()=>reject(new Error(`Arquivo de download indisponível: ${item.id}`));
        document.head.append(script);
      });
    }
    const encoded=window.ATLAS_DOWNLOADS?.[item.id];
    if(!encoded)throw new Error(`PDF não preparado: ${item.id}`);
    const binary=atob(encoded);
    const bytes=Uint8Array.from(binary,character=>character.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const link=document.createElement('a');
    link.href=url;link.download=decodeURIComponent(item.pdf.split('/').pop());
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(error){console.error('Falha ao baixar mapa conceitual',error);alert('Não foi possível baixar o PDF. Tente novamente.');}
  finally{button.disabled=false}
}
function showConceptPreview(id){
  const items=window.ATLAS_MAPAS_CONCEITUAIS||[],item=items.find(entry=>entry.id===id);
  const preview=document.getElementById('concept-preview');if(!item||!preview)return;
  setRoute('concept',id);
  document.querySelectorAll('.concept-item').forEach(button=>{const selected=button.dataset.conceptId===id;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected))});
  preview.innerHTML=`<div class="concept-preview-head"><div><span class="eyebrow">${item.group==='estudos'?'PESQUISA CIENTÍFICA':'LEIS E FONTES'}</span><h3>${esc(item.title)}</h3><p>${item.pages.length} ${item.pages.length===1?'mapa conceitual':'mapas conceituais'} no mesmo PDF · A3 horizontal</p></div><div class="concept-actions"><a href="${item.pdf}" target="_blank" rel="noopener">Abrir PDF ↗</a><button type="button" data-download-concept="${esc(item.id)}">Baixar PDF ↓</button></div></div>${item.pages.map((page,index)=>`<figure class="concept-page"><img src="${page}" alt="Pré-visualização do mapa conceitual ${index+1} de ${item.pages.length}: ${esc(item.title)}" loading="${index===0?'eager':'lazy'}"><figcaption>Mapa ${index+1} de ${item.pages.length} · A referência ABNT está no rodapé da página.</figcaption></figure>`).join('')}`;
}
function vegetationClass(p){
  const name=String(p.legenda_2||''),dominant=String(p.leg_sup||'');
  if(name.includes('Secundária'))return 'Vegetação secundária';
  if(name.includes('Agricultura'))return 'Área agrícola';
  if(name.includes('Campinarana'))return 'Campinarana florestada';
  if(name.includes('Pioneira'))return 'Formação pioneira';
  if(name.includes('Aberta'))return 'Floresta ombrófila aberta';
  if(name.includes('água')||dominant.includes('D’Água'))return 'Corpo d’água continental';
  return 'Floresta ombrófila densa';
}
function readable(value){
  const s=String(value);
  if(!/[ÃÂ]/.test(s))return s;
  try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from([...s],c=>c.charCodeAt(0)))}catch{return s}
}
function popupFor(key,p,fallback,labelField){
  const name=p[labelField]||p.nome||p.NM_BIOMA||p.nome_area||p.class_name;
  const category={bioma:'Bioma Amazônia',agua:'Massa d’água',drenagem:'Trecho de drenagem',hidro:'Hidrografia',ocupacao:'Área densamente edificada',aglomerados:'Povoado rural',rds:'Reserva de Desenvolvimento Sustentável',ucs:'Unidade de conservação',gleba:'Gleba',publico:'Parcela SIGEF pública',privado:'Parcela SIGEF privada',bacia:'Ottobacia ANA nível 04',dimensao:'Parcela SIGEF'}[key]||fallback;
  const kind=key==='vegetacao'?vegetationClass(p):key==='dimensao'?(Number(p.area_ha)<100?'Menos de 100 ha':Number(p.area_ha)<500?'100 a 500 ha':'500 ha ou mais'):category;
  const lines=[`<strong>${esc(kind)}</strong>`];
  if(name&&key!=='vegetacao'&&readable(name).toLowerCase()!==String(kind).toLowerCase())lines.push(`Nome: ${esc(readable(name))}`);
  if(!name&&(key==='agua'||key==='drenagem'))lines.push('Nome: não informado nesta camada do IBGE');
  if(key==='agua'&&p.tipomassad)lines.push(`Tipo: ${esc(readable(p.tipomassad))}`);
  if(key==='drenagem'&&p.tipotrecho)lines.push(`Tipo: ${esc(readable(p.tipotrecho).replace('Curso dágua','Curso d’água'))}`);
  if((key==='agua'||key==='drenagem')&&p.regime)lines.push(`Regime: ${esc(readable(p.regime))}`);
  if(key==='vegetacao'&&p.legenda_2&&p.legenda_2!==kind)lines.push(`Classe IBGE: ${esc(readable(p.legenda_2))}`);
  if(key==='dimensao')lines.push(`Área do polígono original: ${Number(p.area_ha||0).toLocaleString('pt-BR',{maximumFractionDigits:2})} ha`);
  if(key==='bacia')lines.push('Código da ottobacia: 4811');
  lines.push(`Camada: ${esc(fallback)}`,'Fonte e escala indicadas na lateral do mapa.');
  return lines.join('<br>');
}
async function geo(name,key,style,popup,labelField){
  try{
    let data=window.ATLAS_CAMADAS?.[name];
    if(!data){const r=await fetch('assets/'+name+'.geojson');if(!r.ok)throw Error(r.status);data=await r.json()}
    if(key==='publico')data={...data,features:[...data.features].sort((a,b)=>Number(b.properties?.area_ha||0)-Number(a.properties?.area_ha||0))};
    layers[key]=L.geoJSON(data,{
      style,interactive:key!=='municipios',
      pointToLayer:key==='aglomerados'?(_f,latlng)=>L.circleMarker(latlng,{radius:3,color:'#fff',weight:1,fillColor:'#9e573f',fillOpacity:1}):undefined,
      onEachFeature:(f,l)=>{if(key!=='municipios')l.bindPopup(popupFor(key,f.properties||{},popup,labelField))}
    });
  }catch(e){console.warn('Camada indisponível',name,e)}
}
function vegetationStyle(feature){const p=feature.properties||{},name=p.legenda_2||'',dominant=p.leg_sup||'';let color='#5a9d70';if(name.includes('Secundária'))color='#e3bf70';else if(name.includes('Agricultura'))color='#dfa479';else if(name.includes('Campinarana'))color='#b9a8d0';else if(name.includes('Pioneira'))color='#7fc4ad';else if(name.includes('Aberta'))color='#9cc583';else if(name.includes("água")||dominant.includes('D’Água'))color='#a6d5e6';return{color:color==='#a6d5e6'?'#338db3':'#567264',weight:.7,fillColor:color,fillOpacity:.9}}
function dimensionStyle(feature){const area=Number(feature.properties.area_ha)||0,color=area<100?'#b6d6a8':area<500?'#e8c88a':'#c9a7c1';return{color:'#665c57',weight:1,fillColor:color,fillOpacity:.8}}
function publicStyle(feature){
  const name=String(feature.properties?.nome_area||'').toUpperCase();
  if(name.includes('GLEBA CUIEIRAS'))return{color:'#58a65f',weight:1.3,fillColor:'#cfe6c8',fillOpacity:1};
  if(name.startsWith('P.A. TARUMÃ-MIRIM'))return{color:'#278e4f',weight:1.6,fillColor:'#78bc88',fillOpacity:1};
  return{color:'#278e4f',weight:1.3,fillColor:'#9bd5a0',fillOpacity:1};
}
function scheduleMunicipalImage(){clearTimeout(imageryTimer);imageryTimer=setTimeout(refreshMunicipalImage,180)}
function refreshMunicipalImage(){
  if(currentTheme!=='localizacao'||currentView!=='municipal'||document.getElementById('map-view').hidden)return;
  const b=map.getBounds(),el=document.getElementById('map');
  if(!el.clientWidth||!el.clientHeight)return;
  const factor=Math.min(3,5000/el.clientWidth,4000/el.clientHeight);
  const q=new URLSearchParams({bbox:[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()].join(','),bboxSR:'4326',imageSR:'4326',size:`${Math.round(el.clientWidth*factor)},${Math.round(el.clientHeight*factor)}`,format:'jpgpng',adjustAspectRatio:'false',f:'image'});
  const serial=++imageryRequest;
  const next=L.imageOverlay(`${MUNICIPAL_IMAGE}?${q}`,b,{attribution:'Imagem rural 2024: Prefeitura de Manaus'});
  next.on('load',()=>{
    municipalPending.delete(next);
    if(serial!==imageryRequest||currentView!=='municipal'||currentTheme!=='localizacao'){map.removeLayer(next);return}
    if(municipalDetail)map.removeLayer(municipalDetail);
    municipalDetail=next;
    Object.values(layers).forEach(layer=>{if(map.hasLayer(layer)&&layer.bringToFront)layer.bringToFront()});
  });
  next.on('error',()=>{municipalPending.delete(next);if(map.hasLayer(next))map.removeLayer(next)});
  municipalPending.add(next);
  next.addTo(map);
}
function setMapView(view){
  currentView=view;
  document.querySelectorAll('.map-tab').forEach(b=>{const selected=b.dataset.view===view;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))});
  const municipal=view==='municipal';
  document.getElementById('map').hidden=!municipal;
  document.getElementById('earth-map-panel').hidden=view!=='earth';
  document.getElementById('google-map-panel').hidden=view!=='google';
  document.getElementById('north-indicator').hidden=!municipal;
  document.getElementById('map-credit').hidden=!municipal;
  if(view==='google'){
    const frame=document.getElementById('google-map-frame');
    if(!frame.src)frame.src='https://www.google.com/maps?q=-2.9687408,-60.2104998&z=17&output=embed';
  }
  if(municipal)requestAnimationFrame(()=>{map.invalidateSize();scheduleMunicipalImage()});
}
function setupEarthControls(){
  const img=document.getElementById('earth-map-image'),level=document.getElementById('earth-zoom-level');
  let scale=1,offsetX=0,offsetY=0,drag=null;
  const render=()=>{img.style.transform=`translate(${offsetX}px,${offsetY}px) scale(${scale})`;level.value=`${Math.round(scale*100)}%`};
  const zoom=f=>{scale=Math.max(1,Math.min(3,scale*f));if(scale===1){offsetX=0;offsetY=0}render()};
  document.getElementById('earth-zoom-in').onclick=()=>zoom(1.35);
  document.getElementById('earth-zoom-out').onclick=()=>zoom(1/1.35);
  document.getElementById('earth-zoom-reset').onclick=()=>{scale=1;offsetX=0;offsetY=0;render()};
  img.addEventListener('pointerdown',e=>{if(scale===1||e.button!==0)return;drag={x:e.clientX,y:e.clientY,left:offsetX,top:offsetY};img.setPointerCapture(e.pointerId);img.classList.add('dragging')});
  img.addEventListener('pointermove',e=>{if(!drag)return;offsetX=drag.left+e.clientX-drag.x;offsetY=drag.top+e.clientY-drag.y;render()});
  const stop=()=>{drag=null;img.classList.remove('dragging')};
  img.addEventListener('pointerup',stop);img.addEventListener('pointercancel',stop);
  document.getElementById('earth-map-panel').addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2)},{passive:false});
}
async function start(){
  map=L.map('map',{scrollWheelZoom:false}).setView(SCHOOL,17);
  L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
  municipalPreview=L.imageOverlay('assets/manaus-rural-2024-preview.jpg',PREVIEW_BOUNDS,{attribution:'Imagem rural 2024: Prefeitura de Manaus'});
  layers.planta=L.polygon(OUTLINE,{color:'#c9ec72',weight:3,fillColor:'#c9ec72',fillOpacity:.2}).bindPopup('Planta histórica da Escola Municipal Paulo Freire, 2017. Não comprova limite atual.');
  layers.museu=L.polygon(MUSEUM_OUTLINE,{color:'#d25b3a',weight:3,fillColor:'#d25b3a',fillOpacity:.16}).bindPopup('<strong>Área hipotética do Ecomuseu Tarumã</strong><br>Interpretação de croqui sobre a imagem de 2024. Não é levantamento georreferenciado nem limite oficial.').bindTooltip('Ecomuseu Tarumã · área hipotética');
  layers.escola=L.circleMarker(SCHOOL,{radius:4,color:'#fff',weight:1,fillColor:'#116bd0',fillOpacity:1}).bindPopup('Ponto aproximado da Escola Municipal Paulo Freire; cadastro escolar de 2025.');
  layers.museuPonto=L.circleMarker(MUSEUM_POINT,{radius:2,color:'#d25b3a',weight:0,fillColor:'#d25b3a',fillOpacity:1}).bindPopup('<strong>Ecomuseu Tarumã · ponto aproximado</strong><br>Centro do contorno hipotético interpretado de um croqui. Não é uma coordenada cadastral ou posição confirmada em campo.').bindTooltip('Ecomuseu Tarumã · ponto aproximado');
  map.on('moveend resize',scheduleMunicipalImage);
  setupEarthControls();
  document.getElementById('map-toolbar').addEventListener('click',e=>{const button=e.target.closest('button[data-view]');if(button)setMapView(button.dataset.view)});
  document.getElementById('menu').addEventListener('click',e=>{const b=e.target.closest('button[data-kind]');if(!b)return;const{kind,id}=b.dataset;if(kind==='map')showMap(id);else if(kind==='portal')showPortal(id);else if(kind==='data')showData(id);else if(kind==='research')showStudies();else if(kind==='laws')showLaws();else showConceptMaps();document.getElementById('workspace').scrollIntoView({behavior:'smooth'})});
  window.addEventListener('popstate',restoreRoute);
  window.addEventListener('hashchange',restoreRoute);
  document.getElementById('content-body').addEventListener('click',e=>{const related=e.target.closest('button[data-related-map]');if(related)showMap(related.dataset.relatedMap);const button=e.target.closest('button[data-concept-id]');if(button)showConceptPreview(button.dataset.conceptId);const download=e.target.closest('button[data-download-concept]');if(download)downloadConceptPdf(download);const law=e.target.closest('button[data-download-law]');if(law)downloadLawPdf(law);const study=e.target.closest('button[data-download-study]');if(study)downloadStudyPdf(study)});
  document.getElementById('reset-map').onclick=()=>{
    if(currentView!=='municipal')setMapView('municipal');
    const theme=themes[currentTheme];
    requestAnimationFrame(()=>{map.invalidateSize();map.setView(theme.center,theme.resetZoom??theme.zoom,{animate:false})});
  };
  showMap('localizacao');
  await Promise.all([
    geo('bioma_ibge','bioma',{color:'#367c52',weight:1,fillColor:'#d9eacb',fillOpacity:.84},'Bioma Amazônia · IBGE 2025','NM_BIOMA'),
    geo('municipios_ibge','municipios',{color:'#819d8d',weight:1.2,fillOpacity:0},'Limite municipal · IBGE','nome'),
    geo('vegetacao_ibge','vegetacao',vegetationStyle,'Vegetação · IBGE 2025','legenda_2'),
    geo('hidro_ibge_agua','agua',{color:'#338db3',weight:1,fillColor:'#a6d5e6',fillOpacity:.95},'Massa d’água · IBGE','nome'),
    geo('hidro_ibge_linhas','drenagem',{color:'#087aa9',weight:1.8,opacity:.9},'Trecho de drenagem · IBGE','nome'),
    geo('ocupacao_ibge','ocupacao',{color:'#aa6046',weight:1.3,fillColor:'#df9c7b',fillOpacity:.78},'Área densamente edificada · IBGE','nome'),
    geo('aglomerados_ibge','aglomerados',{},'Aglomerado rural · IBGE','nome'),
    geo('sigef_dimensao','dimensao',dimensionStyle,'Parcela SIGEF','nome_area'),
    geo('rds_tupe','rds',{color:'#00a97a',weight:2,fillColor:'#00a97a',fillOpacity:.08},'RDS do Tupé'),
    geo('gleba_cuieiras','gleba',{color:'#e9a63f',weight:2,fillColor:'#e9a63f',fillOpacity:.05},'Gleba Cuieiras'),
    geo('sigef_publico','publico',publicStyle,'Parcela SIGEF pública'),
    geo('sigef_privado','privado',{color:'#a978c3',weight:1.2,fillColor:'#a978c3',fillOpacity:.13},'Parcela SIGEF privada'),
    geo('unidades_conservacao','ucs',{color:'#8d62b4',weight:1.5,fillColor:'#8d62b4',fillOpacity:.05},'Unidade de conservação'),
    geo('hidrografia','hidro',{color:'#3a9ac1',weight:1,fillColor:'#3a9ac1',fillOpacity:.28},'Hidrografia TerraBrasilis'),
    geo('bacia_ana','bacia',{color:'#d18432',weight:2,fillColor:'#d18432',fillOpacity:.08},'Ottobacia ANA nível 04 · código 4811')
  ]);
  // Repete somente os contornos sobre a água, sem encobrir a massa d’água nem interceptar seus cliques.
  if(layers.ucs)layers.ucsContorno=L.geoJSON(layers.ucs.toGeoJSON(),{style:{color:'#8d62b4',weight:1.5,fill:false},interactive:false});
  if(layers.rds)layers.rdsContorno=L.geoJSON(layers.rds.toGeoJSON(),{style:{color:'#00a97a',weight:2,fill:false},interactive:false});
  // Um traço transparente amplia a área de clique sem alterar a simbologia da drenagem.
  if(layers.drenagem)layers.drenagemHit=L.geoJSON(layers.drenagem.toGeoJSON(),{style:{color:'#087aa9',weight:10,opacity:0,fill:false},onEachFeature:(f,l)=>l.bindPopup(popupFor('drenagem',f.properties||{},'Trecho de drenagem · IBGE','nome'))});
  // O polígono municipal fica atrás da hidrografia e responde aos cliques no território sem feição hídrica selecionada.
  if(layers.municipios)layers.territorioHidro=L.geoJSON(layers.municipios.toGeoJSON(),{style:{stroke:false,fillColor:'#eef3e9',fillOpacity:0.01},onEachFeature:(f,l)=>l.bindPopup(`<strong>Território municipal · IBGE</strong><br>Município: ${esc(f.properties?.nome||'não informado')}<br>Nenhuma feição de drenagem ou massa d’água foi selecionada neste ponto. A base 1:250.000 não permite concluir que não existam cursos menores ou APP no terreno.`)});
  if(!document.getElementById('map-view').hidden)showMap(currentTheme);
  try{if(window.ATLAS_CATALOGO)catalog=window.ATLAS_CATALOGO;else{const r=await fetch('catalogo.json');catalog=await r.json()}}catch(e){console.warn('Catálogo indisponível',e)}
  routeReady=true;
  restoreRoute();
}
start();
