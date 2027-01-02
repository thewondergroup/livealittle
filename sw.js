const name='little-shell-1',assets=['/','/beta/cloud.js','/manifest.webmanifest','/little192.png','/little512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('little-shell-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||e.request.method!=='GET'||!assets.includes(u.pathname))return
 e.respondWith((async()=>{
 const cache=await caches.open(name)
 try{
 const response=await fetch(e.request)
 if(response.ok&&!response.redirected&&!u.search)await cache.put(u.pathname,response.clone())
 if(response.ok)return response
 return await cache.match(u.pathname)||response
 }catch{return await cache.match(u.pathname)||Response.error()}
 })())
})
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('Live a Little',{body:'Your new adventure is waiting.',tag:'weekly-letter',icon:'/little192.png'})))
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/'))})
