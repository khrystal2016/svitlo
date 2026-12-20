// One origin for the Telegram session. Never accept API hosts from links or storage.
const svNetwork=(()=>{
 const hosts=['https://svetgraphic.pages.dev','https://courageous-jalebi-eed41f.netlify.app']
 const key='svitlo:route:1'
 let active=0,failed=false,epoch=0,probing=null,initialized=false
 try{active=localStorage.getItem(key)==='1'?1:0}catch{}
 const splash=document.getElementById('svLaunch'),bar=document.getElementById('svStatus'),again=document.getElementById('svRetry')
 function message(){
  bar.hidden=!failed
  if(!failed||!initialized)return
  bar.firstElementChild.textContent=L('Серверы недоступны. Данные могут устареть.','Сервери недоступні. Дані можуть застаріти.','Servers unavailable. Data may be outdated.')
  again.textContent=L('Повторить','Повторити','Retry')
 }
 function select(i){
  active=i;failed=false;epoch++
  try{localStorage.setItem(key,String(i))}catch{}
  message()
 }
 function disconnected(){failed=true;message()}
 async function send(i,path,opts,ms){
  const ctrl=new AbortController(),stop=()=>ctrl.abort()
  if(opts.signal?.aborted)throw Error('cancelled')
  opts.signal?.addEventListener('abort',stop,{once:true})
  const timer=setTimeout(stop,ms)
  try{
   const res=await fetch(hosts[i]+path,{...opts,headers:opts.body?{'Content-Type':'text/plain;charset=UTF-8'}:{},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal})
   if(res.status>=500||res.status===404||!res.headers.get('content-type')?.includes('application/json'))throw Error('unavailable')
   const data=await res.json()
   if(!data||typeof data!=='object')throw Error('format')
   return {ok:res.ok,status:res.status,json:async()=>data}
  }finally{clearTimeout(timer);opts.signal?.removeEventListener('abort',stop)}
 }
 function probe(){
  if(probing)return probing
  const before=epoch,first=active
  probing=new Promise(resolve=>{
   let done=false,started=false,count=0
   async function check(i){
    try{
     const r=await send(i,'/api/health',{},3300)
     if(r.ok&&(await r.json()).database==='ok'){
      if(!done&&before===epoch)select(i)
      done=true;resolve(true);return
     }
    }catch{}
    if(++count===2){if(before===epoch)disconnected();resolve(false)}
    else backup()
   }
   function backup(){if(!done&&!started){started=true;check(1-first)}}
   check(first);setTimeout(backup,600)
  }).finally(()=>{probing=null})
  return probing
 }
 const ready=probe()
 const start=performance.now()
 function init(){
  initialized=true;message()
  Promise.all([ready,new Promise(r=>setTimeout(r,Math.max(0,500-performance.now()+start)))]).then(()=>{
   splash.classList.add('svDone');setTimeout(()=>splash.remove(),260)
  })
 }
 async function api(path,opts={}){
  if(!/^\/api\/(schedule(?:\?region=[a-z]+)?|preferences|news|admin)$/.test(path))throw Error('path')
  await ready
  const before=epoch,first=active,control=path==='/api/admin'&&!!JSON.parse(opts.body).action
  if(path.startsWith('/api/schedule')){
   const stop=new AbortController(),cancel=()=>stop.abort()
   if(opts.signal?.aborted)throw Error('cancelled')
   opts.signal?.addEventListener('abort',cancel,{once:true})
   let resume,timer
   const delay=new Promise(resolve=>{resume=resolve;timer=setTimeout(resolve,1500)})
   async function read(i){
    const r=await send(i,path,{...opts,signal:stop.signal},10000)
    const reg=path.split('=')[1]||'pl',raw=await r.json()
    if(!r.ok||(raw.region||'pl')!==reg||!UA.normalize(reg,raw).fact.data[days[0]/1000]?.['GPV'+queue])throw Error('missing data')
    return {i,r}
   }
   try{
    const primary=read(first).catch(e=>{resume();throw e})
    const {i,r}=await Promise.any([primary,delay.then(()=>read(1-first))])
    if(!stop.signal.aborted)select(i)
    return r
   }catch(e){
    if(!stop.signal.aborted&&epoch===before)disconnected()
    throw e
   }finally{
    clearTimeout(timer);cancel();opts.signal?.removeEventListener('abort',cancel)
   }
  }
  for(const i of [first,1-first]){
   if(opts.signal?.aborted)throw Error('cancelled')
   try{
    const r=await send(i,path,opts,control?8000:3500)
    if(!r.ok)return r
    if(epoch===before||i!==first)select(i)
    return r
   }catch(e){
    if(opts.signal?.aborted)throw e
    // A lost response to a broadcast, pause or other admin action must never replay it.
    if(control){probe();throw e}
   }
  }
  if(epoch===before)disconnected()
  throw Error('offline')
 }
 async function reconnect(){
  if(!initialized||again.disabled)return
  again.disabled=true
  try{
   const ok=await probe()
   if(ok){
    if(tg?.initData&&!linked&&!revision)await restore()
    loadNews();getPanel()
   }
   await refresh(true)
  }finally{again.disabled=false;message()}
 }
 again.onclick=reconnect
 window.addEventListener('offline',()=>{epoch++;disconnected()})
 window.addEventListener('online',reconnect)
 return {api,init,message}
})()
