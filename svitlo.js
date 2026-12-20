const addressURL='https://www.poe.pl.ua/disconnection/poshuk-vidkliuchennia-za-osobovym-rakhunkom/'
const lookup=(r=region)=>r!=='pl'?'':'<a class="link find" target="_blank" rel="noopener noreferrer" href="'+addressURL+'">'+L('Узнать очередь по адресу','Знайти чергу за адресою','Find group by address')+' ↗</a>'
const safeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const planLink=()=>new URL('./',location.href).href+'?region='+region+'&q='+queue
const requestedGroup=new URLSearchParams(location.search).get('q')
let incoming=UA.ok(linkRegion,requestedGroup)?requestedGroup:null,news={},installEvent=null,chosenDate=0,viewMonth=0
const meetingLink=a=>'https://t.me/svetgraphicbot?start=meet_'+Math.floor(a/60000)+'_'+sessionLength
function meeting(a){return btn('later:'+a,'Скопировать приглашение','action wide')+btn('meet:'+a,L('Напомнить в Telegram','Нагадати в Telegram','Remind in Telegram'),'primary wide')}
function moreQueues(){
 return '<details class="panel"><summary>'+L('Ещё участники','Ще учасники','More people')+' · '+new Set([queue,partner,...prefs.more].filter(Boolean)).size+'</summary><div class="groups">'+queues.filter(q=>q!==partner&&q!==queue).map(q=>btn('more:'+q,q,'',prefs.more.includes(q))).join('')+'</div><p class="hint">'+L('Чтобы получать напоминания, каждый подтверждает приглашение в боте.','Кожен підтверджує нагадування в боті за посиланням.','Each person confirms reminders in the bot using the link.')+'</p></details>'
}
function digestFields(){
 const at=(id,label)=>toggle(id,label,prefs[id]||L('По местному времени','За місцевим часом','Local time')).replace('data-go="toggle:', 'data-go="summary:').replace('aria-checked="'+prefs[id]+'"','aria-checked="'+!!prefs[id]+'"')+(prefs[id]?'<input type="time" aria-label="'+label+'" value="'+prefs[id]+'" data-digest="'+id+'">':'')
 return '<h3>'+L('Сводки и события','Огляди та події','Briefings and events')+'</h3>'+toggle('moment',L('В момент переключения','У момент перемикання','At switch time'),L('По расписанию','За розкладом','As scheduled'))+at('morning',L('Утро · сегодня','Ранок · сьогодні','Morning · today'))+at('evening',L('Вечер · завтра','Вечір · завтра','Evening · tomorrow'))+(!tg?.initData?'<p class="hint">'+L('Рассылку настрой в боте','Розсилку налаштуй у боті','Configure alerts in the bot')+'</p>':'')
}
document.addEventListener('change',e=>{
 const k=e.target.dataset.digest
 if(!['morning','evening'].includes(k))return
 if(/^([01]\d|2[0-3]):[0-5]\d$/.test(e.target.value)){prefs[k]=e.target.value;sync(true)}
 else e.target.value=prefs[k]
})
function decorOptions(){return toggle('autoTheme',L('Как в Telegram','Як у Telegram','Match Telegram'),L('В браузере — тема устройства','У браузері — тема пристрою','System theme in browser'))+'<h3>'+L('Сезонные эффекты','Сезонні ефекти','Seasonal effects')+'</h3>'+options('scenery',{auto:L('Авто','Авто','Auto'),spring:'🌸',summer:'☀️',autumn:'🍂',winter:'❄️',off:L('Нет','Ні','Off')})}
function seasonalScene(hero){
 const season=prefs.scenery==='auto'?['winter','spring','summer','autumn'][Math.floor(((new Date().getMonth()+1)%12)/3)]:prefs.scenery
 if(season==='off'||prefs.scenery==='auto'&&prefs.season==='off'&&season==='winter')return true
 if(prefs.scenery==='auto'&&prefs.season==='on'||season==='winter')return false
 hero.insertAdjacentHTML('afterbegin','<div aria-hidden="true" class="snow '+season+'">'+Array.from({length:12},(_,i)=>'<i style="left:'+((i*41)%99)+'%;animation-delay:-'+(i*1.35)+'s"></i>').join('')+'</div>')
 return true
}
function banner(){
 const msg=news.maintenance?L('Ведутся работы. График может быть устаревшим.','Технічні роботи. Графік може бути застарілим.','Maintenance. Schedule may be outdated.'):news.text
 return (incoming&&(incoming!==queue||linkRegion!==region)?'<div class="notice">'+btn('linkLocation',L('Перейти на очередь ','Перейти на чергу ','Switch to group ' )+UA.title(linkRegion)+' · '+incoming,'action')+btn('discard','×','round')+'</div>':'')+(msg?'<div class="notice">'+safeText(msg)+'</div>':'')+(held?.fact.conflicts?.[days[which]/1000]?.includes(queue)?'<div class="notice">'+L('Источники расходятся. Показан план облэнерго.','Джерела різняться. Показано план обленерго.','Sources differ. Showing official schedule.')+'</div>':'')
}
function quickLinks(){
 return '<div class="actions">'+btn('linkGroup',L('Ссылка на очередь','Посилання на чергу','Group link'),'action')+btn('inbox',L('Уведомления','Сповіщення','Notifications'),'action')+'</div>'
}
function installPanel(){
 return '<section class="panel"><h2>Svitlo</h2>'+btn('inbox',L('Центр уведомлений','Центр сповіщень','Notifications'),'action wide')+btn('install',L('На главный экран','На головний екран','Add to home screen'),'action wide')+'<p class="hint">'+L('Последний загруженный график доступен офлайн в браузере.','Останній завантажений графік доступний офлайн в браузері.','Last downloaded plan available offline in browser.')+'</p></section>'
}
function calendarView(){
 const dates=past(30),selected=dates.includes(chosenDate)?chosenDate:days[0]
 const t=selected,raw=archive[t/1000]?.raw?.['GPV'+queue],list=t===days[0]?segments(0):raw?read(raw,t):[]
 const name=d=>new Intl.DateTimeFormat(prefs.lang,{timeZone:ky,month:'short',day:'numeric'}).format(d)
 const weeks=[dates.slice(-7),dates.slice(-14,-7)].map(arr=>arr.map(d=>d===days[0]?(segments(0).length?totalOff(segments(0)):null):archive[d/1000]?.off?.[queue]))
 const diff=weeks.every(w=>w.every(n=>n!=null))?weeks.map(w=>w.reduce((a,b)=>a+b,0)):null
 return '<section class="panel settings"><h2>'+name(t)+' · '+queue+'</h2><div class="dateGrid">'+dates.map(d=>btn('calendar:'+d,localDay(d).slice(0,5),'',d===t)).join('')+'</div><p>'+(!list.length?'Нет данных':list.filter(r=>r.off).map(r=>range(r)).join(' · ')||'Плановых отключений нет')+'</p>'+(diff?'<p class="hint">'+L('Без света · 7 дней / предыдущие 7','Без світла · 7 днів / попередні 7','Outages · last 7 / previous 7')+' · '+dur(diff[0])+' / '+dur(diff[1])+'</p>':'')+'</section>'
}
function info(title,text){
 modal='note'
 $('modal').innerHTML='<div class="flex"><h2>'+title+'</h2>'+btn('close',icon('x'),'round')+'</div><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+safeText(text)+'</p>'
 $('modal').showModal()
}
function extraClick(k,v,el){
 if(tg?.HapticFeedback&&tg.isVersionAtLeast?.('6.1'))try{tg.HapticFeedback.selectionChanged()}catch{}
 if(['home','stats','places','together','settings','admin'].includes(k)){
  $('main').animate?.([{opacity:.4,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:210})
 }
 if(k==='calendar')chosenDate=+v
 else if(k==='more'){prefs.more=prefs.more.includes(v)?prefs.more.filter(q=>q!==v):prefs.more.concat(v);sync(true)}
 else if(k==='meet'){if(tg?.initData)tg.openTelegramLink(meetingLink(+v));else location.href=meetingLink(+v);return true}
 else if(k==='summary'){prefs[v]=prefs[v]?'':v==='morning'?'08:00':'20:00';sync(true)}
 else if(k==='scenery'){prefs.scenery=v;prefs.season='auto';sync(true)}
 else if(k==='switchGroup'){incoming=null;selectGroup(v,false);return true}
 else if(k==='discard')incoming=null
 else if(k==='linkGroup'){navigator.clipboard?.writeText(planLink()).catch(()=>{});info(L('Ссылка на очередь','Посилання на чергу','Group link'),planLink());return true}
 else if(k==='install'){
  if(tg?.addToHomeScreen&&tg.isVersionAtLeast?.('8.0'))tg.addToHomeScreen()
  else if(installEvent)installEvent.prompt()
  else info('Svitlo',L('Открой сайт в браузере → Поделиться или ⋮ → На экран «Домой».','Відкрий сайт у браузері → Поділитися або ⋮ → На початковий екран.','Open in browser → Share or ⋮ → Add to Home Screen.'))
  return true
 }else if(k==='inbox'){
  const rows=(news.events||[]).map(r=>localDay(r.t)+' · '+localClock.format(r.t)+'\n'+r.text)
  info(L('Уведомления','Сповіщення','Notifications'),[news.text,...rows,...historyLog.slice(0,8).map(x=>localDay(x.at)+' · '+localClock.format(x.at)+' · '+L('Изменения','Зміни','Changes')+' · '+queue)].filter(Boolean).join('\n\n')||L('Пока пусто','Поки порожньо','No alerts yet'));return true
 }else return false
 render();return true
}
function paintExtra(){
 if(page==='admin'&&typeof extraAdmin==='function')extraAdmin()
}
async function loadNews(){
 try{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12500)
 try{
 const r=await svNetwork.api('/api/news',{signal:ctl.signal,...(tg?.initData?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:tg.initData})}:{})})
 if(!r.ok)return
 const n=await r.json()
 if(JSON.stringify(n)!==JSON.stringify(news)){news=n;if(prefs.seen&&page==='home')render()}
 }finally{clearTimeout(timer)}
 }catch{}
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
setTimeout(()=>{loadNews();setInterval(()=>{if(!document.hidden)loadNews()},120000)
 if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
 tg?.onEvent?.('themeChanged',()=>{if(prefs.autoTheme)render()})
 matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(prefs.autoTheme)render()})
})
