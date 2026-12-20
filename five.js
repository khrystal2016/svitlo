function L(ru,uk,en){return prefs.lang==='uk'?uk:prefs.lang==='en'?en:ru}
function normalizePrefs(raw){
 const p={...raw},r=UA.valid(raw.region)?raw.region:region
 if(!['ru','uk','en'].includes(prefs.lang))prefs.lang='uk'
 for(const k of ['morning','evening','start','end'])if(typeof p[k]!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p[k]))delete p[k]
 p.places=Array.isArray(p.places)?p.places.filter(x=>x&&typeof x.name==='string'&&UA.ok(r,x.q)&&['home','study','work','person'].includes(x.kind)).slice(0,12):[]
 p.more=Array.isArray(p.more)?p.more.filter(q=>UA.ok(r,q)).slice(0,12):[]
 if(!Array.isArray(p.lead))delete p.lead
 if(![30,60,90].includes(p.chargeLead))delete p.chargeLead
 Object.assign(prefs,{autoTheme:!!p.autoTheme,scenery:p.scenery||'auto',moment:!!p.moment,morning:p.morning||'',evening:p.evening||'',more:p.more||[]})
 prefs.theme=p.theme||(p.light?'light':'dark')
 prefs.season=p.season||'auto'
 prefs.quiet=p.quiet??false
 prefs.start=p.start||'23:00';prefs.end=p.end||'08:00'
 prefs.chargeLead=p.chargeLead||60
 prefs.places=p.places||[]
 prefs.lead=(p.lead??[15]).filter(n=>[10,15,30].includes(n)).slice(0,1)
}
function options(field,labels){
 return '<div class="switcher choices">'+Object.entries(labels).map(([v,name])=>btn(field+':'+v,name,'',String(prefs[field])===v)).join('')+'</div>'
}
function appearance(){
 return '<div class="palettes">'+['dark','light','amoled','violet'].map((v,i)=>btn('theme:'+v,'<i class="swatch '+v+'"></i>'+[L('Тёмная','Темна','Dark'),L('Светлая','Світла','Light'),'AMOLED',L('Сирень','Бузок','Lilac')][i],'',prefs.theme===v)).join('')+'</div>'
}
function extraSettings(){
 const field=(name,label)=>'<label>'+label+'<input type="time" required data-time="'+name+'" value="'+prefs[name]+'"></label>'
 return toggle('quiet',L('Тихий режим','Тихий режим','Quiet hours'),L('Без автоуведомлений по вашему времени','Без автосповіщень за вашим часом','Mute automatic alerts in local time'))+(prefs.quiet?'<div class="nightTime">'+field('start',L('С','З','From'))+field('end',L('До','До','Until'))+'</div>':'')+
 toggle('charge',L('Умная зарядка','Розумна зарядка','Smart charging'),L('До отключения на 2 часа и дольше','До відключення на 2 години чи довше','Before an outage lasting at least 2 hours'))+(prefs.charge?options('chargeLead',{30:'30 мин',60:'60 мин',90:'90 мин'}):'')
}
document.addEventListener('change',e=>{
 const k=e.target.dataset.time
 if(!k)return
 const v=e.target.value
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)||v===prefs[k==='end'?'start':'end']){
  e.target.value=prefs[k];notify(L('Укажи разное время','Вкажи різний час','Choose different times'));return
 }
 prefs[k]=v;sync(true)
})
function highlightLead(){
 for(const b of document.querySelectorAll('[data-go^="lead:"]')){
  const chosen=+b.dataset.go.split(':')[1]===(prefs.lead[0]||0)
  b.classList.toggle('active',chosen);b.setAttribute('aria-pressed',String(chosen))
 }
}
const placeEmoji={home:'🏠',study:'🎓',work:'💼',person:'💜'}
function addressForm(){
 return '<form id="newPlace"><p class="hint">'+L('Хватит названия и очереди. Улицу вводить не нужно.','Досить назви та черги. Вулиця не потрібна.','Use a nickname and group. No street address needed.')+'</p><input required maxlength="32" name="alias" placeholder="'+L('Например, Бабушка','Наприклад, Бабуся','For example, Grandma')+'"><div class="nightTime"><select name="kind" aria-label="Type">'+Object.keys(placeEmoji).map((k,i)=>'<option value="'+k+'">'+placeEmoji[k]+' '+[L('Дом','Дім','Home'),L('Учёба','Навчання','School'),L('Работа','Робота','Work'),L('Свой круг','Своє коло','My circle')][i]+'</option>').join('')+'</select><select name="q" aria-label="Group">'+queues.map(q=>'<option>'+q+'</option>').join('')+'</select></div><button class="primary wide">Сохранить</button></form>'
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='newPlace')return
 e.preventDefault()
 const f=new FormData(e.target),name=f.get('alias').trim()
 if(!name||prefs.places.length>=12)return
 prefs.places.push({name,kind:f.get('kind'),q:f.get('q'),alert:false})
 close();sync();render()
})
function fillNames(){
 document.querySelectorAll('[data-alias]').forEach(el=>el.textContent=prefs.places[+el.dataset.alias]?.name||'')
}
function groupList(q,i){
 const row=held?.fact.data[days[i]/1000]?.['GPV'+q]
 return row?read(row,days[i]):[]
}
function addressPage(){
 const rows=(people)=>prefs.places.map(({q,kind,alert},i)=>{
  if((kind==='person')!==people)return ''
  const now=Date.now(),cur=groupList(q,0).find(x=>x.a<=now&&x.b>now)
  const status=error||!cur?'Нет данных':(cur.off?'Без света':'Со светом')+' · '+range(cur)
  return '<section class="panel address">'+btn('look:'+i,'<span class="ico">'+placeEmoji[kind]+'</span><div class="grow"><strong data-alias="'+i+'"></strong> · '+q+'<p>'+status+'</p></div>'+icon('chevron-right'),'row')+'<div class="placeTools">'+btn('watch:'+i,(alert?'✓ ':'')+L('Уведомления','Сповіщення','Alerts'),'action',alert)+btn('make:'+i,q===queue?'✓ '+L('Основная','Основна','Primary'):L('Выбрать','Обрати','Select'),'action')+btn('forget:'+i,icon('x'),'round')+'</div></section>'
 }).join('')
 return '<div class="settings"><h1>'+L('Мои адреса','Мої адреси','My places')+'</h1><p class="hint">По графику · '+L('Основная очередь','Основна черга','Primary group')+' '+queue+' · '+L('Основная всегда в рассылке. Повторы убираем','Основна завжди у розсилці. Без повторів','Primary included. No duplicate alerts')+'</p><div class="stack">'+(prefs.places.length<12?btn('book','＋ '+L('Добавить место','Додати місце','Add a place'),'primary wide'):'')+rows(false)+'<h2>'+L('Свой круг','Своє коло','My circle')+'</h2>'+(rows(true)||'<p class="hint">'+L('Добавь очередь родных с отметкой 💜','Додай чергу рідних із позначкою 💜','Choose 💜 when adding your family’s group')+'</p>')+'</div></div>'
}
function previewPlace(i){
 const p=prefs.places[i]
 return '<p><b data-alias="'+i+'"></b> · '+p.q+'</p>'+[0,1].map(d=>{
  const list=groupList(p.q,d)
  return '<h3>'+date(d)+'</h3><p>'+(!list.length?'Нет данных':list.filter(x=>x.off).map(x=>'⚡ '+range(x)+' · '+dur(minutes(x))).join('<br>')||'Плановых отключений нет')+'</p>'
 }).join('')+btn('partner:'+p.q,L('Сравнить во «Вдвоём»','Порівняти в «Удвох»','Compare together'),'action wide')
}
function customAction(key,v){
 if(key==='book'||key==='look'){show(key==='book'?key:key+':'+v);return true}
 if(key==='partner'&&modal.startsWith('look:')){page='together';selectGroup(v,true);return true}
 if(key==='share'){shareSchedule().catch(()=>notify(L('Не удалось поделиться','Не вдалося поділитися','Sharing failed')));return true}
 if(key==='make'){page='home';selectGroup(prefs.places[v].q,false);return true}
 if(key==='forget'){
  if(!confirm(L('Убрать из списка?','Прибрати зі списку?','Remove from list?')))return true
  prefs.places.splice(+v,1)
 }else if(key==='watch')prefs.places[v].alert=!prefs.places[v].alert
 else if(['theme','season','chargeLead'].includes(key)){
  if(key==='theme')prefs.autoTheme=false
  prefs[key]=key==='chargeLead'?+v:v;prefs.light=prefs.theme==='light'
 }else return false
 sync(true);render();if(modal==='alerts')show('alerts')
 return true
}
function comparison(){
 const yesterday=past(2)[0],off=archive[yesterday/1000]?.off?.[queue]
 const mins=[off==null?null:(days[0]-yesterday)/60000-off,...[0,1].map(i=>segments(i).length?(days[i+1]-days[i])/60000-totalOff(segments(i)):null)]
 return '<section class="settings panel"><div class="flex"><h2>Со светом</h2>'+btn('history','Изменения '+icon('arrow-up-right'),'link')+'</div><div class="compare">'+mins.map((n,i)=>{
 const len=([days[0],days[1],days[2]][i]-[yesterday,days[0],days[1]][i])/60000
 return '<div><small>'+[L('Вчера','Учора','Yesterday'),'Сегодня','Завтра'][i]+'</small><b>'+(n==null?'—':dur(n))+'</b><div class="meter"><div style="width:'+Math.min(100,n*100/len)+'%"></div></div></div>'
 }).join('')+'</div>'+[1,2].map(i=>{
 if(mins[i]==null||mins[i-1]==null)return ''
 const d=mins[i]-mins[i-1]
 return '<p class="hint">'+(i===1?L('Сегодня относительно вчерашнего дня','Сьогодні проти вчора','Today vs yesterday'):L('Завтра относительно сегодняшнего дня','Завтра проти сьогодні','Tomorrow vs today'))+' · '+(d>0?'+':d<0?'−':'')+dur(Math.abs(d))+'</p>'
 }).join('')+'</section>'
}
function sourceNote(){if(region!=='pl')return UA.title(region)+' · ';return held?.fact.sources?.[days[which]/1000]==='poe'? 'Полтаваобленерго · ':held?'OE Outage Data · ':''}
function sourceLink(){if(region!=='pl')return 'https://github.com/'+UA.repo(region);return sourceNote().startsWith('Полтава')?'https://www.poe.pl.ua/':'https://github.com/yaroslav2901/OE_OUTAGE_DATA'}
function shareBtn(){return segments(which).length?btn('share',L('Поделиться графиком','Поділитися графіком','Share schedule')+' '+icon('arrow-up-right'),'action wide section'):''}

async function shareSchedule(){
 const list=segments(which),items=list.filter(x=>x.off),off=totalOff(list)
 const label=locName()+' · '+tr('Очередь '+queue+' · '+date(which)+' (Киев)')
 const times=items.map(r=>range(r).replaceAll('<sup>',' ').replaceAll('</sup>',''))
 const title=L('Отключения','Відключення','Outages')
 const text=[label,title+' · '+deviceZone(),...times,!times.length?tr('Плановых отключений нет'):'',tr('Без света · '+dur(off))].filter(Boolean).join('\n')
 const url=planLink()
 const c=document.createElement('canvas');c.width=960;c.height=505+Math.max(items.length,1)*84
 const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,960,c.height)
 bg.addColorStop(0,'#493099');bg.addColorStop(.55,'#1e193c');bg.addColorStop(1,'#161626')
 g.fillStyle=bg;g.fillRect(0,0,c.width,c.height)
 const line=(s,x,y,size,color='#fff',width=850)=>{g.fillStyle=color;g.font='700 '+size+'px Manrope, sans-serif';g.fillText(s,x,y,width)}
 line('⚡ SVITLO    /    '+label,50,80,34,'#e0dbff')
 line(title,50,180,66);line(deviceZone()+'  ·  '+tr('По плану'),52,239,32,'#d0c7ff')
 let x=50
 for(const r of list){
  const w=860*minutes(r)/((list.at(-1).b-list[0].a)/60000)
  g.fillStyle=r.off?'#16142a':'#b19afa';g.fillRect(x,286,w-2,26);x+=w
 }
 if(!items.length)line(tr('Плановых отключений нет'),50,394,42)
 items.forEach((r,i)=>{line(times[i],50,394+i*84,46,'white',560);line(tr(dur(minutes(r))),640,394+i*84,35,'#cbc1fd',265)})
 line(tr('Без света · '+dur(off)),50,c.height-92,37,'#76f3cb')
 line('@svetgraphicbot',50,c.height-38,28,'#ddd6fe')
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'))
 const file=new File([blob],'svet.png',{type:'image/png'})
 if(navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file],text:text+'\n'+url});return}catch(e){if(e.name==='AbortError')return}
 }
 const href=URL.createObjectURL(blob)
 modal='export'
 $('modal').innerHTML='<div class="flex"><h2>'+title+'</h2>'+btn('close',icon('x'),'round')+'</div><img alt="Svitlo" style="width:100%;border-radius:18px;margin:16px auto" src="'+href+'"><a download="svet.png" class="action wide" href="'+href+'">'+L('Скачать PNG','Завантажити PNG','Download PNG')+'</a>'+btn('sendText',L('Отправить текст в Telegram','Надіслати текст у Telegram','Send text via Telegram'),'primary wide')
 $('modal').querySelector('[data-go=sendText]').onclick=e=>{
  e.stopPropagation()
  const link='https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(text)
  if(tg?.initData)tg.openTelegramLink(link);else window.open(link,'_blank','noopener')
 }
 $('modal').addEventListener('close',()=>URL.revokeObjectURL(href),{once:true})
 $('modal').showModal()
}
function winter(){
 const heroEl=document.querySelector('.hero')
 if(!heroEl||seasonalScene(heroEl))return
 const flakes=Array.from({length:17},(_,i)=>'<i style="left:'+((i*47)%99)+'%;animation-duration:'+(10+i%8)+'s;animation-delay:-'+(i*1.71)+'s"></i>').join('')
 const tree='<svg class="fir" viewBox="0 0 90 100" aria-hidden="true"><path d="M45 6 23 39 32 38 14 62 25 61 4 89 Q45 100 86 89 L65 61 76 62 58 38 67 39Z" fill="#15334f" stroke="#a3e9ed"/><path d="M28 34Q40 45 61 34M23 55Q46 67 67 54M15 79Q45 92 76 79" stroke="#d2f8ff" stroke-width="4"/><path d="m45 1 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#ffdc96" stroke="none"/>'+[[36,29],[47,47],[31,51],[61,69],[40,74],[52,27],[23,71]].map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="2.7" style="animation-delay:-'+i*.8+'s"/>').join('')+'</svg>'
 heroEl.insertAdjacentHTML('afterbegin','<div class="snow" aria-hidden="true">'+flakes+tree+'</div>')
}