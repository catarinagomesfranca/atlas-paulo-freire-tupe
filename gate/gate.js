const SESSION_KEY='atlas-session-key';
const TIME_KEY='atlas-session-time';
const TTL=8*60*60*1000;
const form=document.querySelector('#login');
const message=document.querySelector('#message');
const decoder=new TextDecoder();
function bytes(base64){return Uint8Array.from(atob(base64), c=>c.charCodeAt(0))}
async function decrypt(key, data){return crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))}
async function activate(raw){
  const registration=await navigator.serviceWorker.register('/sw.js',{scope:'/'});
  await navigator.serviceWorker.ready;
  const worker=registration.active || registration.waiting || registration.installing;
  const channel=new MessageChannel();
  const confirmed=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Não foi possível ativar a sessão.')),10000);channel.port1.onmessage=event=>{clearTimeout(timer);event.data?.ok?resolve():reject(new Error('Não foi possível ativar a sessão.'))}});
  worker.postMessage({type:'UNLOCK',raw},[channel.port2]);
  await confirmed;
  const route=location.hash||sessionStorage.getItem('atlasRoute')||'#map/localizacao';
  location.replace('/atlas.html'+route);
}
async function keyFromRaw(raw){return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt'])}
(async()=>{try{
  const cached=sessionStorage.getItem(SESSION_KEY);
  const time=Number(sessionStorage.getItem(TIME_KEY));
  if(cached&&Date.now()-time<TTL){const raw=bytes(cached);const key=await keyFromRaw(raw);const response=await fetch('/checkpoint.enc',{cache:'no-store'});const value=decoder.decode(await decrypt(key,new Uint8Array(await response.arrayBuffer())));if(value==='ATLAS_ACCESS_OK_V1')await activate(raw)}
}catch{sessionStorage.removeItem(SESSION_KEY)}})();
form.addEventListener('submit',async event=>{
  event.preventDefault();message.textContent='';const button=form.querySelector('button');button.disabled=true;
  try{
    if(!('serviceWorker'in navigator)||!crypto.subtle)throw new Error('Use um navegador atualizado com conexão segura.');
    const config=await(await fetch('/config.json',{cache:'no-store'})).json();
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(form.username.value+'\0'+form.password.value),'PBKDF2',false,['deriveBits']);
    const raw=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(config.salt),iterations:config.iterations,hash:'SHA-256'},material,256));
    const key=await keyFromRaw(raw);const response=await fetch('/checkpoint.enc',{cache:'no-store'});
    const value=decoder.decode(await decrypt(key,new Uint8Array(await response.arrayBuffer())));
    if(value!=='ATLAS_ACCESS_OK_V1')throw new Error('Login ou senha incorretos.');
    sessionStorage.setItem(SESSION_KEY,btoa(String.fromCharCode(...raw)));sessionStorage.setItem(TIME_KEY,String(Date.now()));
    form.password.value='';await activate(raw);
  }catch(error){message.textContent=error.name==='OperationError'?'Login ou senha incorretos.':error.message;button.disabled=false}
});
