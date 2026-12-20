const source='https://raw.githubusercontent.com/yaroslav2901/OE_OUTAGE_DATA/main/data/Poltavaoblenergo.json'
const ky='Europe/Kyiv',ms='Europe/Moscow'
const fmt=(z,options)=>new Intl.DateTimeFormat('ru-RU',{timeZone:z,...options})
const clock=z=>fmt(z,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const kfmt=clock(ky),mfmt=clock(ms),dayFmt=fmt(ky,{day:'2-digit',month:'2-digit',year:'numeric'})
const localDay=t=>dayFmt.format(t)
const date=d=>new Intl.DateTimeFormat(prefs.lang,{timeZone:ky,day:'numeric',month:'long',weekday:'short'}).format(days[d]+36000000).replace(/^./,c=>c.toUpperCase())
const cacheKey=()=>'svitlo7:'+region+':'+queue
let controller,reloadAfter=false
const tg=window.svitloTG
const step=1800000
let days=[],plans={},historyLog=[],checked=0,error=false,busy=false,stamp=''
function midnight(t){
 let v=Math.floor(t/step)*step
 while(localDay(v-step)===localDay(t))v-=step
 return v
}
function roll(){
 const start=midnight(Date.now())
 if(start===days[0])return false
 days=[start,midnight(start+30*3600000),midnight(start+54*3600000)]
 return true
}
roll()
function read(row,t){
 const codes={yes:'00',no:'11',first:'10',second:'01',mfirst:'00',msecond:'10',maybe:'00'}
 const slots=Array.from({length:24},(_,i)=>codes[row[i+1]])
 if(slots.some(s=>typeof s!=='string'))throw Error('format')
 const list=[]
 for(let a=t;localDay(a)===localDay(t);a+=step){
  const [h,m]=kfmt.format(a).split(':').map(Number),off=slots[h][m/30]==='1'
  const prev=list.at(-1)
  if(prev?.off===off)prev.b=a+step
  else list.push({a,b:a+step,off})
 }
 return list
}
function valid(t,list){
 return Array.isArray(list)&&list.length>0&&list[0].a===t&&list.every((r,i)=>typeof r.off==='boolean'&&Number.isSafeInteger(r.b)&&r.b>r.a&&r.b<=t+25*3600000&&(!i||r.a===list[i-1].b))&&list.at(-1).b===midnight(t+30*3600000)
}
function loadCache(){
 plans={};historyLog=[];checked=0;stamp="";error=false
 try{
 const data=JSON.parse(localStorage.getItem(cacheKey()))
 for(const t of days.slice(0,2))if(valid(t,data.plans[t]))plans[t]=data.plans[t]
 historyLog=data.historyLog.filter(x=>Number.isSafeInteger(x.at)&&Number.isSafeInteger(x.t)&&valid(x.t,x.old)&&valid(x.t,x.list))
 checked=Number(data.checked)||0
 stamp=String(data.stamp).replace(/[^0-9.: ]/g,'')
}catch{}
}
if(queue)loadCache()
const minutes=r=>(r.b-r.a)/60000
const totalOff=list=>list.filter(r=>r.off).reduce((n,r)=>n+minutes(r),0)
const segments=d=>plans[days[d]]||[]
function snapshot(){
 const now=Date.now(),i=segments(0).find(r=>r.a<=now&&now<r.b)
 let end=i?.b
 if(end===days[1]){
  const next=segments(1)[0]
  end=!next?null:next.off===i.off?next.b:next.a
 }
 if(end===days[2])end=null
 return {i,end,now,sec:end?Math.max(0,Math.ceil((end-now)/1000)):0}
}
async function refresh(manual=false){
 if(busy||!queue)return
 busy=true
 let timer
 try{
  const reg=region
  let success=false
  for(const url of ['/api/schedule'+(reg==='pl'?'':'?region='+reg),UA.url(reg)]){
   if(reloadAfter||reg!==region)return
   const ctl=controller=new AbortController()
   timer=setTimeout(()=>ctl.abort(),url.startsWith("/")?15500:6500)
   try{
    const res=await (url.startsWith("/")?svNetwork.api:fetch)(url,{cache:'no-store',signal:ctl.signal,referrerPolicy:'no-referrer'})
    if(!res.ok)continue
    const raw=await res.json()
    if(reg!==region||reloadAfter)return
    if(url.startsWith('/')&&reg!=='pl'&&raw.region!==reg)continue
    const data=UA.normalize(reg,raw)
    if(!data.fact.data[days[0]/1000])continue
    if(!queue){held=data;success=true;error=false;break}
    if(!data.fact.data[days[0]/1000]['GPV'+queue])continue
    consume(data);held=data;success=true;break
   }catch{}finally{clearTimeout(timer)}
  }
  if(!success)throw Error('unavailable')
  if(error)throw Error("missing")
  if(manual)notify('График проверен · '+localClock.format(checked)+' · Ваше время')
 }catch{
  error=true
  if(manual)notify('Не удалось обновить график')
 }finally{
  clearTimeout(timer)
  busy=false;controller=null
  if(reloadAfter){reloadAfter=false;refresh();return}
  if(page!=='settings'&&!(modal==='book'||document.activeElement?.closest('#cityForm')))render()
 }
}

function consume(data){
  roll()
  const fresh={}
  for(const t of days.slice(0,2)){
   const row=data.fact.data[t/1000]?.['GPV'+queue]
   if(row)fresh[t]=read(row,t)
  }
  if(!Object.keys(fresh).length){error=true;return}
  for(const t of days.slice(0,2)){
   const old=plans[t],list=fresh[t]
   if(old&&list&&JSON.stringify(old)!==JSON.stringify(list))historyLog.unshift({at:Date.now(),t,old,list})
  }
  historyLog=historyLog.slice(0,40)
  plans=fresh
  stamp=String(data.fact.update||'').replace(/[^0-9.: ]/g,'')
  checked=Date.now()
  error=false
  try{localStorage.setItem(cacheKey(),JSON.stringify({plans,checked,stamp,historyLog}))}catch{}
}
