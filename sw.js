const scope=new URL(self.registration.scope).pathname,prefix='svitlo-static-'+scope+'-',key=prefix+'7.2.1'
const assets=['/launch.js?v=7.2.1','/','/style.css','/mobile.css','/admin.css?v=7.2','/five.css?v=7.2','/svitlo.css?v=7.2','/manifest.webmanifest','/battery.png','/archive.json','/river.webp',...['regions','picker','app','locale','data','admin','profile','plus','five','svitlo'].map(x=>'/'+x+'.js?v=7.2'),...['latin','cyrillic'].flatMap(sub=>[500,700,800].map(n=>'/manrope-'+sub+'-'+n+'-normal.woff2'))]
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets.map(x=>scope+x.slice(1)))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const id of await caches.keys())if(id.startsWith(prefix)&&id!==key)await caches.delete(id)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url)
 if(u.origin!==location.origin||r.method!=='GET'||u.pathname.startsWith('/api/'))return
 if(!u.pathname.startsWith(scope))return
 const local='/'+u.pathname.slice(scope.length)
 const path=local==='/'||local==='/index.html'?'/':local+u.search
 const entry=scope+path.slice(1)
 if(!assets.includes(path))return
 e.respondWith((async()=>{
 const cache=await caches.open(key)
 const cached=await cache.match(entry)
 if(cached&&path!=="/")return cached
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),cached?3500:15000)
 try{
  const result=await fetch(r,{signal:ctl.signal})
  if(result.ok){await cache.put(entry,result.clone()).catch(()=>{});return result}
  return cached||result
 }catch{return cached||Response.error()}finally{clearTimeout(timer)}
 })())
})