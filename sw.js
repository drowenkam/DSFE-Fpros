const files=["advanced.pdf", "app.js", "arch.svg", "atlas-answers.pdf", "atlas-questions.pdf", "bank.js", "book-iii.pdf", "book1-answers.pdf", "book1-questions.pdf", "book2-answers.pdf", "book2-questions.pdf", "catalog.js", "combined-sba.pdf", "companion-i.pdf", "companion-ii.pdf", "conservative.pdf", "dashboard.html", "historical-1.pdf", "historical-2.pdf", "images.js", "index.html", "mandibular-overdenture.pdf", "maxillary-overdenture.pdf", "medical.pdf", "notebook.pdf", "notes.html", "pages.js", "pdf-engine.js", "pdf-worker.js", "pdfjs-license.txt", "plan.pdf", "sba.html", "site.css", "supplement.pdf", "tmd-140.pdf", "trauma-viva.pdf", "trauma.pdf", "viva.pdf"];
const scope=new URL(self.registration.scope);
const prefix='fpros-20261212-'+scope.pathname;
const cacheName=prefix+'-pause1';
const core=['index.html','site.css','bank.js','catalog.js','images.js','app.js','arch.svg'];
const uri=file=>new URL(file,scope).href;
async function fill(cache,file){
 const url=uri(file);
 const resp=await fetch(url,{cache:'reload'});
 if(!resp.ok || (file.endsWith('.pdf')&&!resp.headers.get('Content-Type')?.includes('pdf')))throw Error(file);
 await cache.put(url,resp)
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await Promise.all(core.map(f=>fill(cache,f)));
 // Reuse this release's unchanged PDF library and search files if already offline.
 const previous=prefix+'-revision3';
 if(await caches.has(previous)){
  const old=await caches.open(previous);
  for(const f of files.filter(f=>!core.includes(f))){
   try{const r=await old.match(uri(f));if(r)await cache.put(uri(f),r)}catch(e){break}
  }
 }
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(let k of await caches.keys())if(k!==cacheName&&k.startsWith(prefix))await caches.delete(k)
})()));
self.addEventListener('message',e=>{
 if(e.data?.type!=='save'||!e.ports[0])return;
 e.waitUntil((async()=>{
  let cache=await caches.open(cacheName),i=0;
  for(const file of files){
   try{
    if(!(await cache.match(uri(file))))await fill(cache,file);
    if(!(await cache.match(uri(file))))throw Error(file);
    e.ports[0].postMessage({i:++i,n:files.length})
   }catch(err){e.ports[0].postMessage({error:file});return}
  }
 })())
});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const file=u.pathname.slice(scope.pathname.length)||'index.html';
 if(!files.includes(file))return;
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName),cached=await cache.match(uri(file));
  if(cached)return cached;
  return fetch(e.request)
 })())
})
