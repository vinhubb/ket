// 所有路径都限定在本游戏的目录内。缓存只包含公开资源和密文。
const prefix='foshan-ket-', cacheName=prefix+'419af4af7974', files=["./","foshan.webp","lanterns.webp","pack-f9fe43556762.bin","scene1-96fe4dc4e.svg","scene2-6bdccc9d9.svg","scene3-c93789a97.svg","scene4-7d1ff848a.svg","scene5-7908494e5.svg","scene6-b2799fc4c.svg","scene8-b6d26f791.svg","listen0-ef2f4ae3f.mp3","listen1-bacb27373.mp3","listen10-60bce33ca.mp3","listen11-bd97f216e.mp3","listen12-e60b61d52.mp3","listen13-191ddcf49.mp3","listen14-a2cea33ea.mp3","listen15-9aa885e05.mp3","listen16-f0bf837eb.mp3","listen17-37cd2ea07.mp3","listen18-9b356e359.mp3","listen19-0c0f98715.mp3","listen2-5aa0d6681.mp3","listen20-30319660e.mp3","listen21-dcbe90b76.mp3","listen22-985727ce0.mp3","listen23-3b013a6c1.mp3","listen24-cbc6c2219.mp3","listen25-53dbb873f.mp3","listen3-299fdc266.mp3","listen4-459d2a37f.mp3","listen5-6bd05d0f6.mp3","listen6-178895631.mp3","listen7-2bb5d6a87.mp3","listen8-33dbed0fb.mp3","listen9-0f01b495c.mp3"]
const root=self.registration.scope
const urls=files.map(x=>new URL(x,root).href)
const allowed=new Set(urls)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function getFile(url){
 for(let i=0;i<3;i++){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),22000)
  try{
   const r=await fetch(url,{cache:'no-cache',signal:c.signal,referrerPolicy:'no-referrer'})
   if(r.ok&&r.status===200)return new Response(await r.arrayBuffer(),{headers:r.headers})
  }catch{}finally{clearTimeout(t)}
  await sleep(600*(i+1))
 }
 throw Error('资源暂时未就绪')
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 let ix=0
 // 限制并发下载，给正在玩的关卡留出带宽。
 async function take(){
  while(ix<urls.length){
   const url=urls[ix++]
   if(!(await cache.match(url)))await cache.put(url,await getFile(url))
  }
 }
 await Promise.all([take(),take(),take()])
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
async function cached(req,url){
 const item=await (await caches.open(cacheName)).match(url)
 if(!item)return fetch(req)
 const range=req.headers.get('range')
 if(!range||!url.endsWith('.mp3'))return item
 // 手机上的音频播放器常常只请求片段。
 const m=/^bytes=(\d*)-(\d*)$/.exec(range)
 if(!m)return item
 const data=await item.arrayBuffer(),n=data.byteLength
 const a=m[1]?Number(m[1]):Math.max(0,n-Number(m[2])),b=m[1]&&m[2]?Math.min(n-1,Number(m[2])):n-1
 if(a>b||a>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})
 return new Response(data.slice(a,b+1),{status:206,headers:{'Content-Range':'bytes '+a+'-'+b+'/'+n,'Accept-Ranges':'bytes','Content-Length':String(b-a+1),'Content-Type':'audio/mpeg'}})
}
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 let u=new URL(e.request.url)
 u.hash='';u.search=''
 if(u.href===root+'index.html')u=new URL(root)
 if(allowed.has(u.href))e.respondWith(cached(e.request,u.href))
})
