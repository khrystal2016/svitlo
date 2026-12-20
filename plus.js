let queues=UA.groups(region)
let queue='',partner='',period=7,sessionLength=120,after=0
try{
 if(queues.includes(stored.queue))queue=stored.queue
 if(queues.includes(stored.partner))partner=stored.partner
}catch{}
const archive={}
let historyBusy=false,historyChecked=0,held=null
function sky(t){
 const hour=Number(localClock.format(t).slice(0,2))
 return hour<6||hour>=21?'night':hour<9?'dawn':hour<17?'daylight':'dusk'
}
function groupPanel(second=false){
 const selected=second?partner:queue
 return '<p class="hint">'+(second?''+L('Выберите вторую очередь этого оператора','Оберіть другу чергу цього оператора','Select another group from this provider')+'':'')+'</p><div class="groups">'+queues.map(q=>btn((second?'partner:':'group:')+q,q,'',selected===q)).join('')+'</div>'+
 lookup()+(second?btn('partner:none','Учитывать только мою очередь','action wide'):(tg?.initData?'':'<p class="hint">Для смены очереди в рассылке подтверди настройки в Telegram.</p>'))
}
function selectGroup(q,second){
 if(!queues.includes(q)&&!(second&&q==='none'))return
 close();modal=''
 if(second){partner=q==='none'?'':q;if(!partner)prefs.more=[];else prefs.more=prefs.more.filter(x=>x!==q)}
 else{queue=q;loadCache();which=0}
 sync()
 if(!second){
  if(held)consume(held)
  else refresh()
 }
 render()
}
function together(){
 let slots=[]
 for(const day of [0,1]){
  let other
  if(partner){
   const row=held?.fact.data[days[day]/1000]?.['GPV'+partner]
   if(!row)continue
   other=read(row,days[day]).filter(r=>!r.off)
  }else other=[{a:days[day],b:days[day+1]}]
  for(const q of prefs.more||[]){
   if(q===partner||q===queue)continue
   const windows=groupList(q,day).filter(r=>!r.off)
   other=other.flatMap(o=>windows.map(w=>({a:Math.max(o.a,w.a),b:Math.min(o.b,w.b)})).filter(r=>r.b>r.a))
  }
  for(const mine of segments(day).filter(r=>!r.off))for(const r of other){
   const a=Math.max(mine.a,r.a),b=Math.min(mine.b,r.b)
   if(b<=a)continue
   if(slots.at(-1)?.b===a)slots.at(-1).b=b
   else slots.push({a,b})
  }
 }
 const picks=[]
 for(const slot of slots){
  const a0=Math.max(slot.a,Math.ceil(Date.now()/900000)*900000)
  for(let a=a0;a+sessionLength*60000<=slot.b;a+=900000){
   if(Number(localClock.format(a).slice(0,2))<after)continue
   const b=a+sessionLength*60000
   const times=order().map((f,i)=>'<div><small>'+places()[i]+'</small><h3>'+range({a,b},f)+'</h3></div>').join('')
   picks.push('<section class="panel"><div class="flex"><h2>'+date(a<days[1]?0:1)+'</h2><span class="pill">'+dur(sessionLength)+'</span></div><div class="pair">'+times+'</div><p class="hint">Запас после окончания · '+dur(Math.floor((slot.b-b)/60000))+'</p>'+meeting(a)+'</section>')
   break
  }
 }
 return '<div class="settings"><h1>Время вдвоём</h1><p class="hint">Время начала по устройству.</p><div class="stack"><section class="panel"><h3>Сколько времени нужно?</h3><div class="switcher">'+[60,90,120,180].map(n=>btn('length:'+n,dur(n),'',sessionLength===n)).join('')+'</div><div class="switcher">'+[0,12,18,20].map(n=>btn('after:'+n,n?'С '+n+':00':'Любое','',after===n)).join('')+'</div>'+btn('second','Очередь '+queue+(partner?' и '+partner:' · добавить вторую')+' '+icon('chevron-down'),'action wide')+'</section>'+
 moreQueues()+(picks.join('')||'<div class="panel">В известных графиках пока нет такого окна. Попробуй выбрать другое время или длительность.</div>')+
 '<p class="hint">'+(!segments(1).length?'Завтра пока без графика. ':'')+'Время рассчитано по плану. +1 означает следующий день.</p></div></div>'
}
async function invite(a){
 const message=meetingLink(a)+' '+['Проведём время вместе?','Проведемо час разом?','Time together?'][['ru','uk','en'].indexOf(prefs.lang)]+' '+new Intl.DateTimeFormat(prefs.lang,{dateStyle:'medium',timeStyle:'short'}).format(a)+' · '+deviceZone()+' · '+tr(dur(sessionLength))
 try{await navigator.clipboard.writeText(message);notify('Приглашение скопировано')}catch{window.prompt('Скопируй приглашение',message)}
}
function past(n){
 const list=[days[0]]
 for(let i=1;i<n;i++)list.unshift(midnight(list[0]-1))
 return list
}
function statsPage(){
 const records=past(period).map(t=>{
  const off=t===days[0]?(segments(0).length?totalOff(segments(0)):null):archive[t/1000]?.off?.[queue]
  const len=(midnight(t+30*3600000)-t)/60000
  return {t,off,on:off==null?null:len-off,len}
 })
 const known=records.filter(r=>r.on!=null)
 const total=k=>known.reduce((n,r)=>n+r[k],0)
 const rows=records.reverse().map(r=>'<div class="statDay"><span>'+localDay(r.t).slice(0,5)+'</span><div class="meter">'+(r.on==null?'':'<div style="width:'+100*r.on/r.len+'%"></div>')+'</div><span>'+(r.on==null?'—':dur(r.on))+'</span><span>'+(r.on==null?'—':dur(r.off))+'</span></div>').join('')
 return calendarView()+'<div class="settings"><h1>История выключений</h1><p class="hint">Очередь '+queue+' · Последние дни, включая сегодня</p><div class="switcher">'+[7,30].map(n=>btn('period:'+n,n+' дней','',period===n)).join('')+'</div><section class="panel section"><div class="pair"><div><small>Со светом</small><div class="big">'+(known.length?dur(total('on')):'—')+'</div></div><div><small>Без света</small><div class="big">'+(known.length?dur(total('off')):'—')+'</div></div></div><p class="hint">Дней с данными · '+known.length+' из '+period+'. '+(historyBusy?'Проверяем архив…':'Пропущенные дни не учитываются.')+'</p></section><section class="panel"><div class="statDay muted"><span>Дата</span><span>По плану</span><span>Со светом</span><span>Без света</span></div>'+rows+'</section><p class="hint">Расчёт по последней доступной версии графика на конец каждых киевских суток. Сегодня учитывается весь день. Это плановые часы.</p></div>'
}
async function fillArchive(){
 if(historyBusy||Date.now()-historyChecked<300000)return
 historyBusy=true
 try{
  const reg=region,cacheName='archive7-'+reg
  const oldArchive=reg!=='pl'?{}:await fetch('archive.json').then(r=>r.json())
  try{Object.assign(archive,JSON.parse(localStorage[cacheName]||'{}'))}catch{}
  for(const t of past(30).slice(0,-1).reverse()){
   if(archive[t/1000]?.raw)continue
   try{
   const until=new Date(midnight(t+30*3600000)-1000).toISOString()
   const res=oldArchive[t/1000]?.sha?{ok:true}:await fetch('https://api.github.com/repos/'+UA.repo(reg)+'/commits?path='+UA.path(reg)+'&per_page=1&until='+until)
   if(!res.ok&&!oldArchive[t/1000]?.sha)break
   const sha=oldArchive[t/1000]?.sha||(await res.json())[0]?.sha
   if(!/^[0-9a-f]{40}$/.test(sha))continue
   const row=UA.normalize(reg,await fetch(UA.url(reg,sha)).then(r=>r.json()),t).fact.data[t/1000]
   if(region!==reg)return
   if(!row)continue
   const off={}
   for(const q of queues)if(row['GPV'+q])off[q]=totalOff(read(row['GPV'+q],t))
   archive[t/1000]={off,sha,raw:row};if(page==='stats'&&t===past(2)[0])render()
   try{localStorage[cacheName]=JSON.stringify(archive)}catch{}
   }catch{continue}
  }
 }catch{}finally{historyBusy=false;historyChecked=Date.now();if(page==='stats')render()}
}
