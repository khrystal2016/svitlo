const account=window.svitloTG?.initDataUnsafe?.user
const profileKey='svet:user:'+(account?.id||'browser')
const deviceZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Kyiv'
function initialLang(){return 'uk'}
let stored={}
try{stored=JSON.parse(localStorage.getItem(profileKey)||'{}')}catch{}
if(!stored||typeof stored!=="object"||Array.isArray(stored))stored={}
const tr=s=>translate(s,prefs.lang)
const languages=()=>'<div class="switcher">'+['uk','ru','en'].map((l,i)=>btn('lang:'+l,['UA','RU','EN'][i],'',prefs.lang===l)).join('')+'</div>'
let loadingProfile=!!window.svitloTG?.initData&&!stored.seen
function guide(){
 
 if(loadingProfile)return '<section class="panel" role="status">'+L('Загружаем настройки…','Завантажуємо налаштування…','Loading settings…')+'</section>'
 const proceed=(id,text,css)=>'<button data-go="'+id+'" class="'+css+'"'+(choice?.phase==='queue'&&choice.q&&choice.q===queue?'':' disabled')+'>'+text+'</button>'
 return '<div class="stack"><section class="panel"><h2>⚡ Svitlo</h2>'+languages()+'<p class="hint">Ваше время · '+deviceZone()+'<br>Сутки считаются по Киеву</p>'+wizard()+'<p>Нажми на полоску графика, чтобы узнать точное время.</p><p>Открой настройки, чтобы включить напоминания.</p>'+proceed('begin','Открыть график','primary wide')+(!tg?.initData?proceed('apply','Подключить Telegram','action wide')+'<p class="hint">Нажми «Старт» в чате. Настройки применятся после ответа бота с подтверждением.</p>':'')+'</section></div>'
}
function persist(){
 localStorage.setItem(profileKey,JSON.stringify({...prefs,region,city,queue,partner,zone:deviceZone()}))
}
let revision=0,chain=Promise.resolve(),linked=false
async function profile(data){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12500)
 try{const r=await svNetwork.api('/api/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,prefs:data}),signal:ctl.signal})
 if(!r.ok)throw Error()
 return await r.json()}finally{clearTimeout(timer)}
}
function sync(silent=false){
 if(!queues.includes(queue))return
 revision++
 try{persist()}catch{}
 if(!tg?.initData)return
 const data={...prefs,region,city,queue,partner,zone:deviceZone()}
 chain=chain.then(()=>profile(data)).then(()=>{linked=true;if(!silent)notify('Настройки сохранены')}).catch(()=>{notify('Сохранено на устройстве')})
}
async function restore(){
 if(!tg?.initData)return
 try{
  const {prefs:p}=await profile()
  if(revision)return
  linked=true
  if(p&&(!p.city||UA.cityOK(p.city,p.region||"pl"))&&UA.ok(p.region||'pl',p.queue)){
   Object.assign(prefs,p,{seen:true});normalizePrefs(p)
   region=p.region||'pl';city=p.city||'';queues=UA.groups(region);partner=queues.includes(p.partner)?p.partner:'';choice=null
   switchContext(region,city,p.queue)
   if(p.zone!==deviceZone()||p.lead?.length>1)sync(true)
   else try{persist()}catch{}
  }else if(prefs.seen)sync(true)
 }catch{notify(L('Не удалось загрузить настройки','Не вдалося завантажити налаштування','Could not load settings'))}
 finally{loadingProfile=false;render()}
}