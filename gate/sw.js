let key;
const allowedClients=new Set();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.geojson':'application/geo+json','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.zip':'application/zip','.gpkg':'application/geopackage+sqlite3','.woff2':'font/woff2','.webp':'image/webp'};
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
  if(event.data?.type==='UNLOCK')event.waitUntil((async()=>{try{key=await crypto.subtle.importKey('raw',event.data.raw,{name:'AES-GCM'},false,['decrypt']);allowedClients.add(event.source.id);event.ports[0]?.postMessage({ok:true})}catch{event.ports[0]?.postMessage({ok:false})}})());
  if(event.data?.type==='LOCK'){key=null;allowedClients.delete(event.source.id);event.ports[0]?.postMessage({ok:true})}
  if(event.data?.type==='KEY_RESPONSE'&&event.data.raw)event.waitUntil(crypto.subtle.importKey('raw',event.data.raw,{name:'AES-GCM'},false,['decrypt']).then(value=>{key=value;allowedClients.add(event.source.id)}));
});
async function getKey(clientId){
  if(key&&allowedClients.has(clientId))return key;
  const client=await self.clients.get(clientId);
  if(client)client.postMessage({type:'REQUEST_KEY'});
  for(let i=0;i<20&&(!key||!allowedClients.has(clientId));i++)await new Promise(resolve=>setTimeout(resolve,100));
  return allowedClients.has(clientId)?key:null;
}
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  if(['/', '/index.html','/gate.js','/sw.js','/config.json','/checkpoint.enc'].includes(url.pathname))return;
  event.respondWith((async()=>{
    const active=await getKey(event.clientId);
    if(!active)return event.request.mode==='navigate'?Response.redirect('/',302):new Response('Acesso restrito',{status:401});
    if(event.request.mode==='navigate'&&event.resultingClientId)allowedClients.add(event.resultingClientId);
    try{
      const path=url.pathname.replace(/^\//,'');
      const response=await fetch('/'+path+'.enc',{cache:'no-store'});
      if(!response.ok)return new Response('Arquivo não encontrado',{status:404});
      const encrypted=new Uint8Array(await response.arrayBuffer());
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:encrypted.slice(0,12)},active,encrypted.slice(12));
      const extension='.'+path.split('.').pop().toLowerCase();
      return new Response(plain,{status:200,headers:{'Content-Type':mime[extension]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }catch{return new Response('Não foi possível abrir o arquivo protegido.',{status:503})}
  })());
});
