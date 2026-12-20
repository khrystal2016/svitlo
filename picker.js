let region=UA.valid(stored.region)?stored.region:'pl',city=UA.cityOK(stored.city,region)?stored.city:''
const query=new URLSearchParams(location.search)
const linkRegion=UA.valid(query.get('region'))?query.get('region'):'pl'
let choice=null
const locName=()=>city?(city+(region==='dp'?' · ДТЕК':region==='cek'?' · ЦЕК':'')):UA.title(region)
function startChoice(fromLink=false){
 choice={r:fromLink?linkRegion:region,city:fromLink?'':city,phase:fromLink?'city':'region',q:'',linked:fromLink}
}
function wizard(){
 if(!choice)startChoice(!!incoming)
 const {r,phase}=choice
 const labels=[L('Область','Область','Region'),L('Город','Місто','City'),phase==='operator'?L('Оператор','Оператор','Provider'):L('Очередь','Черга','Group')]
 const n=phase==='region'?0:phase==='city'?1:2
 const head='<div class="steps">'+labels.map((l,i)=>'<span'+(n===i?' class="current" aria-current="step"':'')+'>'+l+'</span>').join('')+'</div>'
 const back=n?btn('locBack','‹ '+UA.title(r)+(n>1?' · '+choice.city:''),'link backLoc'):''
 if(!n)return head+'<div class="regions">'+UA.ids.map(id=>btn('locRegion:'+id,UA.list[id][0])).join('')+'</div>'
 if(n===1)return head+back+'<div class="regions">'+UA.cities(r).map((v,i)=>btn('locCity:'+i,v)).join('')+'</div>'+(r==='kv'?'':'<form id="cityForm"><input name="city" autocomplete="off" maxlength="40" required placeholder="'+L('Другой населённый пункт','Інший населений пункт','Other locality')+'"><button>→</button></form>')
 if(phase==='operator')return head+back+'<p>'+L('Ваш оператор','Ваш оператор','Your provider')+'</p><div class="regions">'+btn('operator:dp','ДТЕК')+btn('operator:cek','ЦЕК')+'</div>'
 return head+back+'<p class="hint">'+L('Выбери очередь по своему адресу. График общий для очереди оператора.','Обери чергу за своєю адресою. Графік спільний для черги оператора.','Choose the group for your address. Schedules are per operator and group.')+'</p>'+
 (choice.linked&&UA.ok(r,incoming)?btn('locQueue:'+incoming,L('По ссылке · ','За посиланням · ','Shared · ')+incoming,'action wide'):'')+
 '<div class="groups groupGrid">'+UA.groups(r).map(q=>btn('locQueue:'+q,q,'',choice.q===q)).join('')+'</div>'+lookup(r)
}
function chooseCity(name){
 if(!UA.cityOK(name,choice.r))return
 choice.city=name;choice.phase=['dp','cek'].includes(choice.r)?'operator':'queue'
 updatePicker()
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='cityForm')return
 e.preventDefault()
 const name=e.target.elements.city.value.trim()
 if(!UA.cityOK(name,choice.r)){e.target.elements.city.setCustomValidity(L('Введи название','Введи назву','Check name'));e.target.elements.city.reportValidity();return}
 chooseCity(name)
})
document.addEventListener('input',e=>{if(e.target.form?.id==='cityForm')e.target.setCustomValidity('')})
function updatePicker(){
 if(modal==='queues'){show('queues');$('modal').scrollTop=0}
 else render()
}
function switchContext(r,name,q){
 const changed=r!==region
 region=r;city=name;queue=q;queues=UA.groups(r)
 if(changed){
  partner='';prefs.places=[];prefs.more=[]
  for(const t of Object.keys(archive))delete archive[t]
  historyChecked=0
 }
 Object.assign(prefs,{region,city})
 which=0;held=null;loadCache()
 if(busy){reloadAfter=true;controller?.abort()}else refresh()
}
function pickerClick(key,v){
 if(key==='queues'){startChoice();show('queues');return true}
 if(key==='linkLocation'){startChoice(true);show('queues');return true}
 if(key==='locRegion'&&UA.ids.includes(v)){choice={r:v,phase:'city',q:'',city:''}}
 else if(key==='locCity'){chooseCity(UA.cities(choice.r)[+v]);return true}
 else if(key==='operator'&&['dp','cek'].includes(v)){choice.r=v;choice.phase='queue'}
 else if(key==='locBack'){choice.phase=choice.phase==='city'?'region':'city';choice.q=''}
 else if(key==='locQueue'&&UA.ok(choice.r,v)&&choice.city){
  if(region!==choice.r&&(prefs.places.length||partner||prefs.more.length)&&!confirm(L('При смене оператора будут удалены привязки адресов и общих очередей. Продолжить?','Зміна оператора скине адреси й спільні черги. Продовжити?','Switching providers clears places and shared groups. Continue?')))return true
  choice.q=v
  switchContext(choice.r,choice.city,v)
  incoming=null
  if(modal==='queues'){close();choice=null;sync();render();return true}
 }else return false
 updatePicker();return true
}
