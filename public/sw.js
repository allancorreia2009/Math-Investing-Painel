/* Math Investing PWA — nenhum dado financeiro, token, rota /api ou resposta pessoal é armazenado no cache. */
const VERSION='math-investing-v5-5-ios-1';
const SHELL=['/offline.html','/icon-192.png','/icon-512.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('math-investing-')&&key!==VERSION).map(key=>caches.delete(key)))),self.clients.claim()]));});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 const url=new URL(req.url);
 if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/assets/')||url.pathname.startsWith('/images/'))return; // always fresh; no confidential cache
 if(req.mode==='navigate'){
   event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')));
 }
});
