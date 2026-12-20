// The server verifies the original Telegram launch data on every request.
let dashboard=null,requested='',requestAt=0,sending=false,reading=false,adminTimer
const adminCards=['active','reminders','changes','charge']
const adminLabels=['Подписчики','Напоминания','Изменения','Зарядка']
const adminIcons=['zap','bell','history','power']
const adminText={sync:'Проверить графики',pause:'Приостановить рассылку',resume:'Возобновить рассылку'}
const num=v=>Number.isSafeInteger(v)&&v>=0?v:0
function chartDaily(data){
 const today=days[0],items=[]
 let t=today
 for(let i=0;i<7;i++){
  const k=localDay(t).split('.').reverse().join('-')
  items.unshift({label:localDay(t).slice(0,5),value:data[k]})
  t=midnight(t-1)
 }
 const max=Math.max(1,...items.map(x=>num(x.value)))
 return '<div class="week">'+items.map(x=>'<div><b>'+(x.value==null?'—':num(x.value))+'</b><div class="column"><i style="height:'+100*num(x.value)/max+'%"></i></div><small>'+x.label+'</small></div>').join('')+'</div>'
}
function adminPanel(){
 if(!dashboard)return ''
 const d=dashboard.snapshot,age=Math.max(0,Date.now()-dashboard.received+dashboard.age),online=age<65000
 const waiting=requested||dashboard.job||sending
 const status=online?'На связи':'Связь потеряна'
 const stats=adminCards.map((k,i)=>'<div class="metric"><div class="ico">'+icon(adminIcons[i])+'</div><strong>'+num(d[k])+'</strong><small>'+adminLabels[i]+'</small></div>').join('')
 const bars=Object.keys(d.groups||{}).filter(q=>num(d.groups[q])).sort((a,b)=>d.groups[b]-d.groups[a]).map(q=>'<div class="groupBar"><span>'+q+'</span><div class="meter"><div style="width:'+100*num(d.groups[q])/Math.max(1,num(d.active))+'%"></div></div><b>'+num(d.groups[q])+'</b></div>').join('')
 const control=k=>'<button data-go="control:'+k+'" class="'+(k==='sync'?'action':'primary')+'" '+(!online||waiting?'disabled':'')+'>'+icon(k==='sync'?'rotate-ccw':k==='pause'?'pause':'circle-play')+adminText[k]+'</button>'
 return '<div class="adminView"><div class="flex"><div><h1>Управление Svitlo</h1><p class="hint">@svetgraphicbot · Только владелец</p></div>'+btn('adminRefresh',icon('rotate-ccw')+' Обновить','action')+'</div>'+
 '<section class="adminHero"><div class="flex"><div class="status '+(online?'':'out')+'"><i></i>'+status+'</div><span>Ответ бота · '+kfmt.format(Date.now()-age)+' Киев</span></div><h2>'+(d.paused?'Рассылка на паузе':'Рассылка включена')+'</h2><p>'+(d.planOK?'Графики проверены в '+kfmt.format(num(d.checked))+' по Киеву':'Источник графиков недоступен')+'</p></section>'+
 '<div class="metrics">'+stats+'</div><section class="panel"><h2>Команды бота</h2><p class="hint">'+(!online?'Данные устарели. Управление вернётся после ответа бота.':waiting?'Ожидаем подтверждения бота…':'Пауза отключает автоматические сообщения для всех. Ручные запросы останутся доступны.')+'</p><div class="actions">'+control('sync')+control(d.paused?'resume':'pause')+'</div></section>'+
 '<div class="grid"><section class="panel"><h2>Подписчики за неделю</h2><p class="hint">На конец дня · сегодня на текущий момент</p>'+chartDaily(d.daily)+'<p class="hint">Прочерк — нет наблюдений.</p></section><section class="panel"><h2>По очередям</h2>'+(bars||'<p class="hint">Нет активных подписок</p>')+'<p class="hint">Всего чатов · '+num(d.total)+' · Без рассылки · '+Math.max(0,num(d.total)-num(d.active))+'</p></section></div></div>'
}
async function adminFetch(action){
 const res=await svNetwork.api('/api/admin',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(12500),headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,action})})
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}
function redrawAdmin(){
 if(page!=='admin'||document.activeElement?.id==='draft')return
 render()
}
async function getPanel(){
 if(reading||!tg?.initData||document.hidden)return
 reading=true
 try{
  const data=await adminFetch()
  if(!data.snapshot)return
  dashboard={...data,received:Date.now()}
  if(!pages.admin){
   pages.admin=['sliders-horizontal','Админ']
   document.body.classList.add('owner')
   render()
  }
  if(requested&&data.applied===requested){
   requested=''
   notify(data.snapshot.planOK?'Бот подтвердил выполнение':'Бот ответил. Источник графиков недоступен')
  }else if(requested&&Date.now()-requestAt>95000){
   requested=''
   notify('Нет подтверждения. Проверь состояние бота.')
  }
 }catch(err){
  if(err.message==='403'){
   const visible=page==='admin'
   dashboard=null
   delete pages.admin
   document.body.classList.remove('owner')
   if(visible){page='home';notify('Открой приложение заново через меню Telegram')}
   render()
  }
 }finally{
  reading=false
  redrawAdmin()
  clearTimeout(adminTimer)
  if(dashboard)adminTimer=setTimeout(getPanel,requested||dashboard.job?3500:20000)
 }
}
async function sendControl(action){
 if(!dashboard||sending||requested||!Object.hasOwn(adminText,action))return
 sending=true
 redrawAdmin()
 try{
  const response=await adminFetch(action)
  requested=response.job
  requestAt=Date.now()
  notify('Команда отправлена. Ждём ответа бота.')
 }catch{notify('Команда не подтверждена. Обнови панель.')}
 finally{sending=false;redrawAdmin();setTimeout(getPanel,1800)}
}
document.addEventListener('click',event=>{
 const id=event.target.closest('[data-go]')?.dataset.go||''
 const [k,val]=id.split(':')
 if(k==='adminRefresh'||k==='admin')getPanel()
 if(k==='control'){
  if(val==='sync')return sendControl(val)
  modal='confirm'
  $('modal').innerHTML='<h2 id="dialogtitle">'+adminText[val]+'?</h2><p class="hint">Это повлияет на всех подписчиков. Графики по запросу продолжат работать.</p><div class="actions">'+btn('close','Отмена','action')+btn('confirm:'+val,'Подтвердить','primary')+'</div>'
  {$('modal').innerHTML=tr($('modal').innerHTML);$('modal').showModal()}
 }
 if(k==='confirm'&&modal==='confirm'){close();sendControl(val)}
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)getPanel()})
getPanel()

let draft=''
function extraAdmin(){
 const root=document.querySelector('.adminView')
 if(!root||!dashboard)return
 const s=dashboard.snapshot,n=dashboard.news||{}
 const row=(name,v)=>'<div class="row"><span>'+name+'</span><strong>'+safeText(v)+'</strong></div>'
 const errs=(s.errors||[]).map(e=>localClock.format(e.t)+' · '+safeText(e.kind)).join('<br>')
 const history=Object.entries(s.daily||{}).sort()
 const delta=history.length>1?s.active-history[0][1]:null
 root.insertAdjacentHTML('beforeend','<section class="panel"><h2>'+L('Аудитория','Аудиторія','Audience')+'</h2>'+
 row(L('Новые сегодня / за 7 дней','Нові сьогодні / за 7 днів','New today / 7 days'),num(s.newDay)+' / '+num(s.newWeek))+
 row(L('Изменение за период','Зміна за період','Change in period'),delta==null?'—':(delta>0?'+':'')+delta)+row('UA / RU / EN',['uk','ru','en'].map(l=>num(s.languages?.[l])).join(' / '))+
 row(L('Темы профилей','Теми профілів','Profile themes'),(dashboard.themes||[]).map(t=>t.mode+' '+t.n).join(' · '))+'</section>'+
 '<section class="panel"><h2>'+L('Состояние системы','Стан системи','System health')+'</h2>'+
 row(L('Источник','Джерело','Source'),s.source||'—')+row(L('Расхождения','Розбіжності','Conflicts'),s.conflictGroups?.join(', ')||'—')+
 row(L('Резервная копия','Резервна копія','Backup'),s.backup?localDay(s.backup):'—')+'<p class="hint">'+(errs||L('Нет ошибок','Без помилок','No errors'))+'</p>'+
 btn('ops:maintenance',n.maintenance?L('Снять предупреждение о работах','Прибрати попередження про роботи','End maintenance'):L('Предупредить о техработах','Попередити про технічні роботи','Show maintenance warning'),'action wide')+'</section>'+
 '<section class="panel"><h2>'+L('Объявления','Оголошення','Announcements')+'</h2><p class="hint">'+safeText(n.text||'—')+'</p><textarea id="draft" maxlength="480" rows="4" aria-label="Message"></textarea><div class="actions">'+btn('ops:notice',L('На сайт','На сайт','Publish on site'),'action')+btn('ops:clear',L('Снять','Зняти','Remove'),'action')+btn('ops:announce',L('Всем в Telegram','Усім у Telegram','Telegram broadcast'),'primary')+'</div><p class="hint">'+(s.campaignBusy?L('Идёт рассылка','Триває розсилка','Sending…'):'')+'</p></section>')
 const input=$('draft');input.value=draft;input.oninput=()=>{draft=input.value}
}
let pendingOps
document.addEventListener('click',async e=>{
 const key=e.target.closest('[data-go]')?.dataset.go
 if(!dashboard||!key||sending)return
 if(key.startsWith('ops:')){
  const type=key.split(':')[1],message=type==='clear'?'':draft.trim()
  if(['notice','announce'].includes(type)&&!message)return $('draft').focus()
  const title=e.target.closest('button').textContent
  pendingOps={action:type==='clear'?'notice':type,message,confirm:true,enabled:!dashboard.news?.maintenance}
  info(title,type==='announce'?L('Все активные подписчики','Усі активні підписники','All active subscribers')+' · '+num(dashboard.snapshot.active)+'\n\n'+message:type==='notice'?message:title)
  $('modal').insertAdjacentHTML('beforeend',btn('publish',tr('Подтвердить'),'primary wide'))
 }else if(key==='publish'&&pendingOps&&modal==='note'){
  const body=pendingOps;pendingOps=null;close();sending=true
  try{
   const res=await svNetwork.api('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,initData:tg.initData})})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(data.job){requested=data.job;requestAt=Date.now()}
   else await loadNews()
   draft='';notify(L('Принято','Прийнято','Accepted'))
  }catch{notify(L('Не выполнено. Проверь статус бота','Не виконано. Перевір стан бота','Failed. Check bot status'))}
  finally{sending=false;getPanel()}
 }
})
