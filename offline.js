// 网页先离线可用，背景图和听力随后分批写入。缓存仅限游戏目录。
const prefix='foshan-ket-',cacheName=prefix+'3000d544f20b',files=["./","lanterns.webp","scene1-96fe4dc4e.svg","scene2-6bdccc9d9.svg","scene3-c93789a97.svg","scene4-7d1ff848a.svg","scene5-7908494e5.svg","scene6-b2799fc4c.svg","scene8-b6d26f791.svg","foshan.webp","listen0-64774c61ea60.mp3","listen1-599b98780f44.mp3","listen10-21b597db79b0.mp3","listen11-16ca186cacad.mp3","listen12-4eabb8470a30.mp3","listen13-1a9631197131.mp3","listen14-42f9fd1571ec.mp3","listen15-ff4b662691ae.mp3","listen16-bf321c3a6b10.mp3","listen17-1bef022a9745.mp3","listen18-de4fc5a9922d.mp3","listen19-38a0dbe68541.mp3","listen2-43f0f36cb3f9.mp3","listen20-218c0c9e5075.mp3","listen21-66a9f49675de.mp3","listen22-13bad9484d7d.mp3","listen23-48cc4c7f28ef.mp3","listen24-b4c3a547a547.mp3","listen25-cc0b2256cc55.mp3","listen3-80154d5d407a.mp3","listen4-19ad863dd8cb.mp3","listen5-9ba0b89f6db8.mp3","listen6-f1f7827d5fd5.mp3","listen7-88ebaf28ecc2.mp3","listen8-80009c4f3b05.mp3","listen9-10576fa454a7.mp3","pack-cfb88d382406.bin"]
const landingPack='pack-cfb88d382406.bin'
const root=self.registration.scope,urls=files.map(f=>new URL(f,root).href),allowed=new Set(urls)
const sleep=t=>new Promise(r=>setTimeout(r,t))
async function take(url,cache){
 if(await cache.match(url))return true
 for(let i=0;i<3;i++){
  const ac=new AbortController(),end=setTimeout(()=>ac.abort(),22000)
  try{
   const r=await fetch(url===root?root+'?v='+cacheName:url,{signal:ac.signal,cache:url===root?'no-cache':'force-cache',referrerPolicy:'no-referrer'})
   if(url===root&&r.status===200&&!(await r.clone().text()).includes(landingPack))throw Error('等待新版首页');if(r.status===200){await cache.put(url,r);return true}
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
 const upgrade=await existingClips()
 await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))
 await self.clients.claim()
 if(upgrade)await updateVisiblePage()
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

// 旧站优先拿缓存。只对当前打开原首页、仍在用旧版的窗口做一次原址升级。
// 新页先报到，避免安装时重复刷新。对后台窗口及缺少完整邀请的链接不做跳转。
const currentPages=new Set()
self.addEventListener('message',e=>{
 if(e.data==='ket-recording-enabled'&&e.source)currentPages.add(e.source.id)
})
async function updateVisiblePage(){
 const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 for(const p of pages)p.postMessage({topic:'ket-version-check'})
 if(!pages.length)return
 await sleep(350)
 for(const p of pages){
   if(currentPages.has(p.id))continue
   const live=await self.clients.get(p.id)
   if(!live||live.visibilityState!=='visible'||currentPages.has(p.id))continue
   const u=new URL(live.url)
   if((u.origin+u.pathname)!==root||u.search||!/^#[A-Za-z0-9_-]{43}$/.test(u.hash))continue
   u.search='?update=voice'
   // 不能在激活事件里等待由自身接管的导航，否则浏览器会等激活结束。
   live.navigate(u.href).catch(()=>{})
 }
}
// 复用已经核验过的同名音频和插画。新版本的题库与入口只用本次发布的内容。
async function existingClips(){
 const previous=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName)
 if(!previous.length)return false
 const output=await caches.open(cacheName)
 for(const name of previous){
   const source=await caches.open(name)
   for(const req of await source.keys()){
     if(!allowed.has(req.url)||!/(?:-[a-f0-9]+\.(?:svg|mp3)|\/(?:lanterns|foshan)\.webp)$/.test(req.url))continue
     try{
       const file=await source.match(req)
       if(file?.status===200)await output.put(req,file)
     }catch{}
   }
 }
 return true
}
