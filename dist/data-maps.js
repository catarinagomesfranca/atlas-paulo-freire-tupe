const relatedDataMaps={
  ANA:[['bacia','Bacia hidrográfica']],
  IBGE:[['hidrografia','Hidrografia'],['vegetacao','Vegetação e floresta'],['bioma','Bioma amazônico']],
  INCRA:[['fundiario','Gleba e parcelas'],['ocupacao','Ocupação cadastrada'],['dimensao','Dimensão das parcelas']],
  TERRABRASILIS:[['rds','RDS do Tupé'],['hidrografia','Hidrografia']]
};
const renderData=showData;
showData=function(group){
  renderData(group);
  const related=relatedDataMaps[group]||[];
  const back=document.getElementById('back-map');
  back.textContent='Ir ao mapa';
  back.onclick=()=>{showMap(related[0][0]);document.getElementById('workspace').scrollIntoView({behavior:'smooth'})};
  const section=document.createElement('div');section.className='notice';section.style.marginTop='16px';
  const title=document.createElement('strong');title.textContent='Mapas temáticos relacionados';section.append(title);
  const links=document.createElement('div');links.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:12px';
  related.forEach(([id,label])=>{const button=document.createElement('button');button.type='button';button.className='minor-button';button.textContent=label;button.onclick=()=>{showMap(id);document.getElementById('workspace').scrollIntoView({behavior:'smooth'})};links.append(button)});
  section.append(links);document.getElementById('content-body').append(section);
};
