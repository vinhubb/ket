// 网页先离线可用，背景图和听力随后分批写入。缓存仅限游戏目录。
const prefix='foshan-ket-',cacheName=prefix+'07ef75406142',files=["./","lanterns.webp","scene1-96fe4dc4e.svg","scene2-6bdccc9d9.svg","scene3-c93789a97.svg","scene4-7d1ff848a.svg","scene5-7908494e5.svg","scene6-b2799fc4c.svg","scene8-b6d26f791.svg","foshan.webp","listen0-ef2f4ae3f.mp3","listen1-bacb27373.mp3","listen10-60bce33ca.mp3","listen11-bd97f216e.mp3","listen12-e60b61d52.mp3","listen13-191ddcf49.mp3","listen14-a2cea33ea.mp3","listen15-9aa885e05.mp3","listen16-f0bf837eb.mp3","listen17-37cd2ea07.mp3","listen18-9b356e359.mp3","listen19-0c0f98715.mp3","listen2-5aa0d6681.mp3","listen20-30319660e.mp3","listen21-dcbe90b76.mp3","listen22-985727ce0.mp3","listen23-3b013a6c1.mp3","listen24-cbc6c2219.mp3","listen25-53dbb873f.mp3","listen3-299fdc266.mp3","listen4-459d2a37f.mp3","listen5-6bd05d0f6.mp3","listen6-178895631.mp3","listen7-2bb5d6a87.mp3","listen8-33dbed0fb.mp3","listen9-0f01b495c.mp3","pack-f9fe43556762.bin"]
const root=self.registration.scope,urls=files.map(f=>new URL(f,root).href),allowed=new Set(urls)
const sleep=t=>new Promise(r=>setTimeout(r,t))
async function take(url,cache){
 if(await cache.match(url))return true
 for(let i=0;i<3;i++){
  const ac=new AbortController(),end=setTimeout(()=>ac.abort(),22000)
  try{
   const r=await fetch(url,{signal:ac.signal,cache:url===root?'no-cache':'force-cache',referrerPolicy:'no-referrer'})
   if(r.status===200){await cache.put(url,r);return true}
  }catch{}finally{clearTimeout(end)}
  await sleep(650*(i+1))
 }
 return false
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 if(!(await take(root,c)))throw Error('首页未缓存')
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
let pending
async function report(done,ended){
 const clients=await self.clients.matchAll({type:'window'})
 for(const p of clients)p.postMessage({topic:'ket-offline',done,total:urls.length,ended})
}
async function prepare(){
 const c=await caches.open(cacheName)
 const seen=new Set((await c.keys()).map(r=>r.url))
 const next=urls.filter(u=>!seen.has(u))
 let done=urls.length-next.length,ix=0
 await report(done,false)
 async function loop(){
  while(ix<next.length){
   const url=next[ix++]
   if(await take(url,c))await report(++done,false)
  }
 }
 await Promise.all([loop(),loop(),loop()])
 await report(done,true)
}
self.addEventListener('message',e=>{
 if(e.data!=='ket-warm')return
 if(!pending)pending=prepare().finally(()=>{pending=null})
 e.waitUntil(pending)
})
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
