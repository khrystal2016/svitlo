const $=id=>document.getElementById(id)
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>'
const btn=(id,content,css='',active=false)=>'<button data-go="'+id+'" class="'+css+(active?' active':'')+'"'+(active?' aria-pressed="true"':'')+'>'+content+'</button>'
const pad=n=>String(n).padStart(2,'0')
const hm=n=>pad(Math.floor(n/60)%24)+':'+pad(n%60)
const dur=n=>[Math.floor(n/60)?Math.floor(n/60)+' ч':'',n%60?n%60+' мин':''].filter(Boolean).join(' ')||'0 мин'
const pages={home:['calendar-days','График'],together:['clapperboard','Вдвоём'],stats:['timer','История выключений'],places:['map-pin','Адреса'],settings:['settings-2','Настройки']}
const defaults={charge:false,light:false,lang:initialLang(),off:true,on:true,changes:true,lead:[15]}
let prefs={...defaults,...stored}
normalizePrefs(stored)
if(!queues.includes(queue))prefs.seen=false
function save(){try{persist()}catch{}}
const places=()=>['Ваше время','Киев']
const close=()=>$('modal').close()
function notify(text){$('toast').textContent=tr(text);clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',3800)}
function countdown(sec){return [Math.floor(sec/3600),Math.floor(sec%3600/60),sec%60].map(n=>'<span>'+pad(n)+'</span>').join('<em>:</em>')}
function toggle(key,label,desc){
 return '<button class="row" role="switch" aria-checked="'+prefs[key]+'" data-go="toggle:'+key+'"><div class="grow">'+label+'<p>'+desc+'</p></div><span class="switch '+(prefs[key]?'on':'')+'"></span></button>'
}
function reminders(){
 return btn('queues','Очередь '+queue+' '+icon('chevron-down'),'action section')+extraSettings()+toggle('off','Перед отключением','Когда свет скоро выключат')+toggle('on','Перед включением','Когда свет скоро появится')+toggle('changes','Изменения графика','При публикации новой версии')+'<h3 class="title">За сколько напомнить?</h3><div class="switcher leads">'+[10,15,30,0].map(n=>btn('lead:'+n,n?n+' мин':L('Нет','Ні','Off'),'',n?prefs.lead.includes(n):!prefs.lead.length)).join('')+'</div><p class="hint">'+L('Один интервал для всех адресов','Один інтервал для всіх адрес','One interval for all places')+'</p>'+(linked?btn('apply','Сохранить','primary wide'):btn('apply','Подтвердить в Telegram','primary wide')+'<p class="hint">Нажми «Старт» в чате. Настройки применятся после ответа бота с подтверждением.</p>'+'<p class="hint">'+L('Тихий режим, время зарядки и адреса для рассылки настрой внутри Telegram.','Тихий режим, час заряджання й адреси для розсилки налаштуй у Telegram.','Set quiet hours, charging time and alerts for places inside Telegram.')+'</p>')
}
function settings(){
 return '<div class="settings"><h1>Настройки</h1><div class="stack"><section class="panel"><h2>Интерфейс</h2>'+appearance()+decorOptions()+'<h3>Язык</h3>'+languages()+'<p class="hint">Ваше время · '+deviceZone()+'<br>Сутки считаются по Киеву</p>'+btn('guide','Как пользоваться','action wide')+'</section><section class="panel"><h2>Уведомления</h2>'+reminders()+digestFields()+'</section>'+installPanel()+'</div></div>'
}
let modalDate='',page=prefs.seen&&new URLSearchParams(location.search).get('tab')==='places'?'places':'home',which=0,modal='',last=-1,toastTimer
const localClock=clock(deviceZone())
const order=()=>[localClock,kfmt]
const iso=z=>new Intl.DateTimeFormat('sv-SE',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'})
const here=iso(deviceZone()),baseDay=iso(ky)
function relative(t,base){
 const n=(Date.parse(here.format(t))-Date.parse(baseDay.format(base)))/86400000
 return localClock.format(t)+(n?'<sup>'+(n>0?'+':'')+n+'</sup>':'')
}
function range(r,f=localClock){
 if(f===localClock)return relative(r.a,r.a)+'–'+relative(r.b,r.a)
 return f.format(r.a)+'–'+(localDay(r.a)!==localDay(r.b)?'24:00':f.format(r.b))
}
function hero(s){
 const clocks=order().map((f,i)=>'<div class="time">'+icon('clock-3')+'<span>'+places()[i]+'</span>'+f.format(s.now)+'</div>').join('')
 const top='<div class="location"><div class="flex"><h1>'+locName()+'</h1>'+btn('queues','Очередь '+queue+icon('chevron-down'),'pill')+'</div><div class="clocks">'+clocks+'</div></div>'
 const status=!s.i?'Нет данных':s.i.off?'Плановое отключение':'Свет по графику'
 const end=s.end?new Intl.DateTimeFormat(prefs.lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(s.end)+' · Ваше время':''
 const timer=s.end?'<p>До '+(s.i.off?'включения':'отключения')+' по графику</p><div class="count" id="counter">'+countdown(s.sec)+'</div><div class="detail">'+icon('clock-3')+end+'</div>':
 '<p class="noTime">'+(!s.i?(!checked&&!error?'Загружаем график…':'График на сегодня недоступен'):s.i.off?'Время включения пока неизвестно':'Следующее отключение пока не запланировано')+'</p>'
 return top+'<section class="hero '+sky(s.now)+'"><div class="status '+(s.i?.off?'out':'')+'"><i></i>'+status+'</div>'+timer+btn('alerts',icon('bell')+'Напоминания','heroBell')+'</section>'
}
function chart(s){
 const seg=segments(which),total=totalOff(seg),len=(days[which+1]-days[which])/60000,f=order()[0]
 const title='<div class="title"><div class="tabs">'+['Сегодня','Завтра'].map((n,i)=>btn('day:'+i,n,'',which===i)).join('')+'</div><div class="date">'+icon('calendar-days')+date(which)+'</div></div>'
 if(!seg.length)return title+'<section class="panel"><h2>'+(!checked&&!error?'Проверяем данные…':error?'Не удалось получить график':which?'График на завтра ещё не опубликован':'Нет графика на сегодня')+'</h2><p class="hint">Проверяем обновления каждую минуту, пока приложение открыто.</p>'+btn('refresh','Проверить сейчас','action wide')+'</section>'
 const position=100*(s.now-days[0])/(len*60000)
 const marker=which?'':'<div class="marker" style="left:'+position+'%"><b style="transform:translateX(-'+Math.max(8,Math.min(92,position))+'%)">'+f.format(s.now)+'</b></div>'
 const bars=seg.map((r,i)=>'<button class="segment '+(r.off?'off':'')+'" style="flex:'+minutes(r)+'" data-go="segment:'+i+'" aria-label="'+(r.off?'Нет света':'Есть свет')+' '+f.format(r.a)+' — '+f.format(r.b)+'" title="'+(r.off?'Без света':'Со светом')+' · '+f.format(r.a)+'–'+f.format(r.b)+' · '+dur(minutes(r))+'"></button>').join('')
 const axis=Array.from({length:9},(_,i)=>'<span>'+(i===8&&f===kfmt?'24:00':f.format(days[which]+i*len*7500))+'</span>').join('')
 return title+'<section class="panel chart"><div class="flex"><h2>График на сутки · '+places()[0]+'</h2><div class="legend"><div class="stat"><i class="dot"></i>Со светом <b>'+dur(len-total)+'</b></div><div class="stat"><i class="dot off"></i>Без света <b>'+dur(total)+'</b></div></div></div><div class="track">'+bars+marker+'</div><div class="axis">'+axis+'</div></section>'
}
function list(s){
 const seg=segments(which)
 if(!seg.length)return ''
 const rows=seg.map((r,i)=>r.off?btn('segment:'+i,order().map(f=>'<span>'+range(r,f)+'</span>').join('')+'<small>'+dur(minutes(r))+'</small>'+icon('chevron-right'),'interval '+(r===s.i?'current':'')):'').join('')
 const windows=seg.filter(r=>!r.off&&r.b>s.now).sort((a,b)=>a===s.i?-1:b===s.i?1:b.b-Math.max(s.now,b.a)-(a.b-Math.max(s.now,a.a)))
 const free=windows.slice(0,3).map((r,i)=>{
  const active=r.a<=s.now
  const n=active?Math.ceil((r.b-s.now)/60000):minutes(r)
  return btn('segment:'+seg.indexOf(r),'<span class="ico">'+icon(active?'zap':n>=120?'clapperboard':'coffee')+'</span><div class="grow">'+range(r)+'<p>'+(active?'Осталось со светом':i===0?'Самое длинное окно':'По графику')+'</p></div><b>'+dur(n)+'</b>'+icon('chevron-right'),'row')
 }).join('')
 return '<div class="grid"><section class="panel"><div class="flex"><h2>Отключения</h2>'+btn('history','Изменения '+icon('arrow-up-right'),'link')+'</div>'+(rows?'<div class="rowhead"><span>'+places()[0]+'</span><span>'+places()[1]+'</span><span>Длительность</span></div>'+rows:'<p class="hint">Плановых отключений нет.</p>')+(rows.includes('<sup>')?'<p class="hint">−1 / +1 · соседние дни</p>':'')+'</section><section class="panel"><h2>Окна со светом · '+places()[0]+'</h2>'+(free||'<p class="hint">До конца суток окон со светом нет.</p>')+'</section></div>'
}
function historyPage(){
 const intervals=list=>list.filter(r=>r.off).map(r=>range(r)).join(' · ')||'Нет отключений'
 return '<div class="settings"><h1>История изменений</h1><p class="hint">Изменения, замеченные на этом устройстве во время работы приложения. Интервалы · '+places()[0]+'</p><div class="stack">'+(historyLog.map(({at,t,old,list})=>{
  const diff=totalOff(old)-totalOff(list)
  return '<section class="panel"><small>График на '+localDay(t)+' · замечено '+localDay(at)+' в '+kfmt.format(at)+' по Киеву</small><h2 class="title '+(diff>0?'good':diff<0?'bad':'')+'">'+(diff?'Света '+(diff>0?'больше':'меньше')+' на '+dur(Math.abs(diff)):'Время отключений изменилось')+'</h2><p>Было · '+intervals(old)+'</p><p>Стало · '+intervals(list)+'</p></section>'
 }).join('')||'<section class="panel"><h2>Изменений пока нет</h2><p class="hint">После первой правки здесь появятся обе версии графика.</p></section>')+btn('home','К графику','primary')+'</div></div>'
}
const shortNav={
 ru:{home:'График',together:'Вдвоём',stats:'История',places:'Адреса',settings:'Опции',admin:'Админ'},
 uk:{home:'Графік',together:'Удвох',stats:'Історія',places:'Адреси',settings:'Опції',admin:'Адмін'},
 en:{home:'Plan',together:'Together',stats:'History',places:'Places',settings:'Settings',admin:'Admin'}
}
function render(){
 document.documentElement.lang=prefs.lang;svNetwork.message()
 const s=snapshot()
 document.title=queue?tr('Svitlo · Очередь ')+queue:'Svitlo'
 document.querySelector('.tools').style.display=prefs.seen?'':'none'
 const mode=prefs.autoTheme?(tg?.colorScheme||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')):prefs.theme;document.body.classList.toggle('light',mode==='light');document.body.dataset.theme=mode;pages.places[1]=L('Адреса','Адреси','Places')
 $('nav').hidden=!prefs.seen
 $('nav').innerHTML=Object.entries(pages).map(([id,[ic,l]])=>{
  const label=tr(l)
  return '<button data-go="'+id+'" aria-label="'+label+'" title="'+label+'"'+(page===id?' class="active" aria-current="page"':'')+'>'+icon(ic)+'<span class="longLabel">'+label+'</span><span class="shortLabel">'+shortNav[prefs.lang][id]+'</span></button>'
 }).join('')
 const refreshBtn=document.querySelector('.tools .demo')
 refreshBtn.lastChild.textContent=tr('Обновить')
 refreshBtn.setAttribute('aria-label',tr('Обновить график'))
 document.querySelector('.tools .round').setAttribute('aria-label',tr('Напоминания'))
 if(!prefs.seen){last=Math.floor(s.now/60000);$('main').innerHTML=tr(guide());return}
 const displayedStamp=String(held?.fact.stamps?.[days[which]/1000]??(segments(which).length?stamp:'')).replace(/[^0-9.: ]/g,'')
 const stale=error||checked&&Date.now()-checked>180000
 const hint=stale?'<div class="notice">Данные не обновились. '+(checked?'Последняя проверка '+localDay(checked)+' в '+kfmt.format(checked)+' по Киеву.':'Проверь подключение.')+'</div>':''
 $('main').innerHTML=(page==='admin'?adminPanel():page==='home'?hint+banner()+hero(s)+chart(s)+shareBtn()+list(s)+quickLinks():page==='places'?addressPage():page==='history'?historyPage():page==='stats'?comparison()+statsPage():page==='together'?together():settings())+'<footer>'+sourceNote()+(displayedStamp?'Обновлено '+displayedStamp+' по Киеву · ':'')+'<a href="'+sourceLink()+'" target="_blank" rel="noopener noreferrer">Источник графика</a><br>Фактическое наличие света может отличаться от плана.</footer>'
 $('main').innerHTML=tr($('main').innerHTML);fillNames();winter();paintExtra()
 last=Math.floor(s.now/60000)
 if(modal.startsWith('segment:')&&modalDate!==JSON.stringify(segments(which)))close()
}
function show(id){
 modal=id;modalDate=JSON.stringify(segments(which))
 let title,body
 if(id==='queues'||id==='second'){title=id==='second'?'Вторая очередь':'Моя очередь';body=id==='queues'?wizard():groupPanel(true)}else if(id==='book'){title=L('Добавить место','Додати місце','Add a place');body=addressForm()}else if(id.startsWith('look:')){title=L('График','Графік','Schedule');body=previewPlace(+id.split(':')[1])}else if(id==='alerts'){
  title='Напоминания'
  body=reminders()
 }else{
  const r=segments(which)[+id.split(':')[1]]
  if(!r)return
  title=r.off?'Без света':'Со светом'
  body='<div class="section"><span class="muted">'+date(which)+' · '+dur(minutes(r))+'</span></div>'+order().map((f,i)=>'<div class="row"><span>'+places()[i]+'</span><b class="big">'+range(r,f)+'</b></div>').join('')+'<p class="hint">Время по графику. '+(true?'−1 / +1 · соседние дни':'')+'</p>'+btn('alerts','Настроить напоминания','primary wide')
 }
 $('modal').innerHTML='<div class="flex"><h2 id="dialogtitle">'+title+'</h2><button class="round" aria-label="Закрыть" data-go="close">'+icon('x')+'</button></div>'+body
 $('modal').innerHTML=tr($('modal').innerHTML);fillNames()
 if(!$('modal').open)$('modal').showModal()
}
$('modal').onclose=()=>modal=''
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-go]')
 if(!el)return
 const id=el.dataset.go,[key,val]=id.split(':')
 if(pickerClick(key,val))return
 if(!prefs.seen&&!['lang','pick','begin','apply'].includes(key))return
 if(['begin','apply'].includes(key)&&!queues.includes(queue))return
 if(extraClick(key,val,el))return
 if(customAction(key,val))return
 if(key==='close')return close()
 if(key==='refresh')return refresh(true)
 if(['alerts','segment','queues','second'].includes(key))return show(id)
 if(key==='group'||key==='partner')return selectGroup(val,key==='partner')
 if(key==='later')return invite(+val)
 if(key==='length')sessionLength=+val
 if(key==='after')after=+val
 if(key==='period')period=+val
 if(key==='stats')fillArchive()
 if(key==='guide'){choice=null;prefs.seen=false;render();return}
 if(key==='pick'&&queues.includes(val)){incoming=null;queue=val;loadCache();if(held)consume(held);render();return}
 if(key==='begin'){if(!choice?.q||choice.phase!=='queue')return;choice=null;incoming=null;document.body.classList.add('entering');setTimeout(()=>document.body.classList.remove('entering'),600);if(!held)refresh();prefs.seen=true;page='home';window.scrollTo(0,0);sync(true);render();return}
 if(key==='lang'){prefs.lang=val;if(prefs.seen)sync();else revision++}
 if(key==='apply'){
  if(linked){sync();close();return}
  prefs.seen=true;save();render()
  const mask=[prefs.off,prefs.on,prefs.changes,...[10,15,30].map(n=>prefs.lead.includes(n))].map(Number).join('')
  const token='loc_'+region+'_'+queue.replace('.','x')+'_'+(UA.cities(region).indexOf(city)+1)+'_'+mask+Number(prefs.charge)+'_'+prefs.lang+'_'
  const zone=btoa(deviceZone()).replaceAll('/','_').replaceAll('+','-').replaceAll('=','')
  const link='https://t.me/svetgraphicbot?start='+token+(token.length+zone.length<=64?zone:'')
  if(tg?.initData&&tg.isVersionAtLeast('6.1'))tg.openTelegramLink(link)
  else location.href=link
  return
 }
 if(['control','confirm','adminRefresh'].includes(key))return
 if(key==='history'||Object.hasOwn(pages,key)){page=key;which=0;window.scrollTo(0,0)}
 if(key==='day')which=+val
 if(key==='toggle')prefs[val]=!prefs[val]
 if(key==='lead'){prefs.lead=+val?[+val]:[];sync(true);highlightLead();return}
 if(key==='toggle')sync(true)
 save();render()
 if(modal&&modal!=='note')show(modal)
 if(e.detail===0)document.querySelector((modal?'dialog ':'')+'[data-go="'+id+'"]')?.focus()
})
function tick(){
 if(document.hidden)return
 if(localClock.resolvedOptions().timeZone!==deviceZone())return location.reload()
 if(roll()){which=0;historyChecked=0;if(page==='stats')fillArchive();render();refresh();return}
 const s=snapshot()
 if(!document.activeElement?.closest('#cityForm')&&['home','together','places'].includes(page)&&Math.floor(s.now/60000)!==last)render()
 else if($('counter')&&s.end)$('counter').innerHTML=countdown(s.sec)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();refresh()}})
svNetwork.init()
setInterval(tick,1000)
setInterval(()=>{if(!document.hidden)refresh()},60000)
render()
restore()
refresh()
tg?.ready()
if(tg?.initData)tg.expand()


