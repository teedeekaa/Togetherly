const CACHE = 'togetherly-shell-v1'
const scope = new URL(self.registration.scope)
const shell = new URL('./',scope).href
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const response = await fetch(shell,{cache:'reload'})
    if (!response.ok) throw Error('shell unavailable')
    const html = await response.clone().text()
    const urls = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
      .map(m=>new URL(m[1],scope))
      .filter(u=>u.origin===scope.origin && u.pathname.startsWith(scope.pathname+'assets/'))
      .map(u=>u.href)
    await cache.put(shell,response)
    await cache.addAll([...new Set(urls),new URL('manifest.webmanifest',scope).href,new URL('icon-192.png',scope).href,new URL('icon-512.png',scope).href])
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('togetherly-shell-') && key!==CACHE) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const request=event.request, url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)) return
  if(request.mode==='navigate') {
    event.respondWith((async()=>{
      try {
        const response=await fetch(request)
        if(response.ok) await (await caches.open(CACHE)).put(shell,response.clone())
        return response
      } catch {
        return await caches.match(shell,{ignoreVary:true}) || Response.error()
      }
    })())
  } else if(url.pathname.startsWith(scope.pathname+'assets/') || ['manifest.webmanifest','icon-192.png','icon-512.png'].some(name=>url.pathname===new URL(name,scope).pathname)) {
    event.respondWith((async()=>{
      const cached=await caches.match(request.url,{ignoreVary:true})
      if(cached) return cached
      const response=await fetch(request)
      if(response.ok) await (await caches.open(CACHE)).put(request,response.clone())
      return response
    })())
  }
})

