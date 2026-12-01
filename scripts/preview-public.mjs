import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
const root=resolve(new URL('../dist',import.meta.url).pathname.replace(/^\/(?:([A-Za-z]):)/,'$1:'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.pdf':'application/pdf'};
createServer((req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return}
  try{const stat=statSync(file);if(!stat.isFile())throw new Error();const extension='.'+file.split('.').pop().toLowerCase();res.writeHead(200,{'Content-Type':types[extension]||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-store'});createReadStream(file).pipe(res)}catch{res.writeHead(404).end()}
}).listen(Number(process.env.ATLAS_PREVIEW_PORT||8882),'127.0.0.1',()=>console.log('Preview público local iniciado'));
