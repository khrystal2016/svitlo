// Shared directory for Pages, Telegram, Worker and local tests.
globalThis.UA=(()=>{
const repos=['yaroslav2901/OE_OUTAGE_DATA','oldevnet/eos_ua','uapowerguardkit/outage-data-ua','szheliab/DNIPRO_CEK_PARSER']
const list={
 vn:['Вінницька',1,'Vinnytsiaoblenerho','Вінниця|Жмеринка|Хмільник|Козятин|Гайсин|Могилів-Подільський'],
 vo:['Волинська',1,'Volynoblenerho','Луцьк|Ковель|Нововолинськ|Володимир|Ківерці|Любомль'],
 dp:['Дніпропетровська',2,'dnipro','Дніпро|Кривий Ріг|Кам’янське|Павлоград|Нікополь|Самар|Жовті Води|Марганець'],
 zt:['Житомирська',0,'Zhytomyroblenergo','Житомир|Бердичів|Коростень|Звягель|Малин|Коростишів'],
 zk:['Закарпатська',0,'Zakarpattiaoblenerho','Ужгород|Мукачево|Хуст|Берегове|Виноградів|Рахів'],
 zp:['Запорізька',0,'Zaporizhzhiaoblenergo','Запоріжжя|Вільнянськ|Оріхів|Гуляйполе'],
 ifr:['Івано-Франківська',0,'Prykarpattiaoblenerho','Івано-Франківськ|Калуш|Коломия|Надвірна|Долина|Яремче'],
 kv:['Київ',2,'kyiv','Київ'],
 ko:['Київська область',2,'kyiv-region','Біла Церква|Бровари|Ірпінь|Буча|Бориспіль|Вишневе|Фастів|Вишгород|Обухів|Боярка'],
 kr:['Кіровоградська',1,'Kirovohradoblenerho','Кропивницький|Олександрія|Світловодськ|Знам’янка|Новоукраїнка'],
 lv:['Львівська',0,'Lvivoblenerho','Львів|Дрогобич|Стрий|Самбір|Броди|Трускавець|Шептицький|Золочів|Яворів'],
 mk:['Миколаївська',1,'Mykolaivoblenerho','Миколаїв|Первомайськ|Вознесенськ|Південноукраїнськ|Баштанка'],
 od:['Одеська',2,'odesa','Одеса|Чорноморськ|Ізмаїл|Білгород-Дністровський|Подільськ|Південне|Балта'],
 pl:['Полтавська',0,'Poltavaoblenergo','Полтава|Кременчук|Горішні Плавні|Лубни|Миргород|Гадяч|Пирятин|Хорол|Карлівка|Лохвиця'],
 rv:['Рівненська',0,'Rivneoblenergo','Рівне|Дубно|Вараш|Костопіль|Сарни|Здолбунів'],
 su:['Сумська',1,'Sumyoblenerho','Суми|Конотоп|Шостка|Охтирка|Ромни|Глухів'],
 te:['Тернопільська',0,'Ternopiloblenerho','Тернопіль|Чортків|Кременець|Бережани|Збараж|Теребовля'],
 kh:['Харківська',0,'Kharkivoblenerho','Харків|Лозова|Ізюм|Чугуїв|Златопіль|Зміїв|Дергачі|Люботин'],
 km:['Хмельницька',0,'Khmelnytskoblenerho','Хмельницький|Кам’янець-Подільський|Шепетівка|Нетішин|Славута|Старокостянтинів'],
 ck:['Черкаська',0,'Cherkasyoblenergo','Черкаси|Умань|Сміла|Золотоноша|Канів|Звенигородка'],
 cv:['Чернівецька',1,'Chernivtsioblenerho','Чернівці|Хотин|Сторожинець|Новодністровськ|Кіцмань|Вижниця'],
 cn:['Чернігівська',0,'Chernihivoblenergo','Чернігів|Ніжин|Прилуки|Бахмач|Носівка|Новгород-Сіверський']
}
const ids=Object.keys(list)
list.cek=[list.dp[0],3,'cek',list.dp[3]]
const valid=r=>typeof r==='string'&&Object.hasOwn(list,r)
const cities=r=>list[r][3].split('|')
const title=r=>list[r][0]+(r==='dp'?' · ДТЕК':r==='cek'?' · ЦЕК':'')
const cityOK=(s,r)=>typeof s==='string'&&s===s.trim()&&/^[а-яёіїєґa-z][а-яёіїєґa-z0-9 .’ʼ'-]{0,39}$/iu.test(s)&&(r!=='kv'||s==='Київ')
const groups=r=>Array.from({length:r==='kv'?60:r==='dp'?18:12},(_,i)=>r==='cv'?String(i+1):r==='kv'||r==='dp'?(i+1)+'.1':(1+(i>>1))+'.'+(i%2+1))
const ok=(r,q)=>valid(r)&&groups(r).includes(q)
const rowKey=(r,q)=>'GPV'+q
const repo=r=>repos[list[r][1]]
const path=r=>(r==='cek'?'out':'data')+'/'+list[r][2]+'.json'
const url=(r,ref='HEAD')=>'https://raw.githubusercontent.com/'+repo(r)+'/'+ref+'/'+path(r)
const normDate=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(t)
function normalize(r,x,now=Date.now()){
 if(!valid(r)||!x?.fact?.data||x.lastUpdateStatus?.ok===false)throw Error('invalid provider')
 const data={}, start=normDate(now),next=new Date(Date.parse(start)+86400000).toISOString().slice(0,10)
 for(const [key,raw] of Object.entries(x.fact.data)){
  if(!/^\d{10}$/.test(key))continue
  const d=normDate(+key*1000)
  if(d!==start&&d!==next)continue
  let t=Date.parse(d)-4*3600000
  while(normDate(t)!==d)t+=3600000
  const rows={}
  for(const q of groups(r)){
   const row=raw['GPV'+q]||(r==='cv'?raw[q]:null)
   if(!row||!Array.from({length:24},(_,i)=>row[i+1]).every(v=>['yes','no','first','second','mfirst','msecond','maybe'].includes(v)))continue
   rows['GPV'+q]=row
  }
  if(Object.keys(rows).length)data[t/1000]=rows
 }
 if(!Object.keys(data).length)throw Error('no current schedule')
 return {region:r,fact:{...x.fact,data}}
}
return {ids,list,valid,title,cities,cityOK,groups,ok,repo,url,path,normalize}
})()
