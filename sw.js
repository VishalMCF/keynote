// Activate only after the complete offline bundle is ready.
const prefix='keynote-'+self.registration.scope+'-'
const cacheName=prefix+'24cc47384b105658'
const assets=['./cleanup.js','./grand.js','./grand-samples.js','./piano-credits.txt','./transcribe.html','./transcribe.css','./transcribe.js','./pitch-engine.js','./notices.txt','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png',
 './sidecar.css','./studio.css','./midi.css','./tablet.css','./library.js','./path.js','./courses.js',
 './timing.js','./app.js','./mixer.js','./roll.js','./studio.js','./pitch.js','./microphone.js','./midi.js','./install.js']
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const all=await caches.keys()
 await Promise.all(all.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
 const path=url.pathname===new URL(self.registration.scope).pathname?'./index.html':e.request
 e.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   return await cache.match(path,{ignoreSearch:true})||fetch(e.request)
 })())
})
