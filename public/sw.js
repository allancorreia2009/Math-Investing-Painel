/* Indica Invest PWA — nenhum dado financeiro, token, rota /api ou resposta pessoal é armazenado no cache. */
const VERSION='math-investing-v5-5-indica-1';
const SHELL=['/offline.html','/icon-192.png','/icon-512.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('math-investing-')&&key!==VERSION).map(key=>caches.delete(key)))),self.clients.claim()]));});
self.addEventListener('push',event=>{
 let payload={};
 try { payload=event.data?.json()||{}; } catch { /* Conteúdo inválido recebe mensagem genérica. */ }
 const symbol=typeof payload.symbol==='string'&&/^[A-Z0-9]{4,10}$/.test(payload.symbol)?payload.symbol:null;
 const title=symbol?`${symbol}: sinal para estudo`:'Indica Invest';
 const score=Number.isInteger(payload.score)&&payload.score>=75&&payload.score<=100?payload.score:null;
 const factor=typeof payload.factors?.[0]?.label==='string'?payload.factors[0].label.replace(/[\r\n\t]/g,' ').trim().slice(0,45):'';
 const body=score!==null&&factor?`Radar: ${score}/100. Destaque: ${factor}. Confira os riscos e a cotação antes de decidir.`:'Veja os critérios, as fontes e os riscos no Radar antes de decidir.';
 event.waitUntil(self.registration.showNotification(title,{body,icon:'/icon-192.png',badge:'/icon-192.png',tag:symbol?`radar-${symbol}`:'radar',data:{url:'/'}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(windows=>{
   const existing=windows.find(client=>new URL(client.url).origin===self.location.origin);
   return existing?existing.focus():clients.openWindow('/');
 }));
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 const url=new URL(req.url);
 if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/assets/')||url.pathname.startsWith('/images/'))return; // always fresh; no confidential cache
 if(req.mode==='navigate'){
   event.respondWith(fetch(req).catch(()=>caches.match('/offline.html')));
 }
});
