const CACHE='orario-docente-v16.15.0';
const CORE=['/','/index.html','/auth-callback.html','/identity-client.js','/identity-confirmation-client.js','/account-storage.js','/schedule-file-type.js','/school-upload-dispatcher.js','/school-update.js','/school-hours-sync.js','/school-permissions.js','/pdf-layout-parser.js','/schedule-grid.js','/schedule-docx.js','/scuole.html','/area-scuola.html','/admin.html','/grazie-scuola.html','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/apple-touch-icon.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(url.origin!==location.origin) return;
  // Never cache Identity, Functions or any request carrying credentials.
  if(url.pathname.startsWith('/.netlify/')||url.pathname.startsWith('/api/')||
     event.request.headers.has('authorization')||event.request.headers.has('x-orario-identity')) return;
  // Cache only the public application shell and static assets.
  if(!CORE.includes(url.pathname)&&!/^\/(?:icons|assets)\//.test(url.pathname)) return;
  event.respondWith(fetch(event.request).then(resp=>{const clone=resp.clone();caches.open(CACHE).then(c=>resp.ok&&!/no-store|private/i.test(resp.headers.get('cache-control')||'')?c.put(event.request,clone):undefined);return resp}).catch(()=>caches.match(event.request).then(r=>r||(event.request.mode==='navigate'?caches.match('/index.html'):Response.error()))));
});
