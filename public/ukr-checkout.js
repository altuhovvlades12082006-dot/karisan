import {matchesAddress,suggestions} from './delivery-search.js';
import {deliveryRequestScope} from './delivery-request.js';
import {mountPointMap} from './point-map.js';
export function mountUkrCheckout(form,{enabled,lang,draft}){
 const c=({uk:{find:'Знайти місто',city:'Оберіть місто Укрпошти',choose:'Оберіть адресу',error:'Не вдалося завантажити відділення. Спробуйте ще раз.',select:'Оберіть місто та адресу зі списку або на карті.',empty:'Відділень не знайдено. Уточніть місто.',refine:'Уточніть назву міста, щоб побачити потрібне.'},ru:{find:'Найти город',city:'Выберите город Укрпочты',choose:'Выберите адрес',error:'Не удалось загрузить отделения. Попробуйте ещё раз.',select:'Выберите город и адрес из списка или на карте.',empty:'Отделения не найдены. Уточните город.',refine:'Уточните название города для точного поиска.'},en:{find:'Find city',city:'Choose Ukrposhta city',choose:'Choose address',error:'Could not load delivery points. Try again.',select:'Choose a city and address from the list or map.',empty:'No branches found. Refine the city search.',refine:'Refine the city name to find the required location.'}})[lang];
 const city=form.elements.city,branch=form.elements.branch,postcode=form.elements.postcode,select=form.querySelector('#branch-options'),status=form.querySelector('#delivery-status'),lookup=form.querySelector('#lookup-branch');
 postcode.type='hidden';postcode.required=false;postcode.closest('label').hidden=true;branch.readOnly=true;branch.closest('label').hidden=true;
 const office=document.createElement('input');office.type='hidden';office.name='ukrBranchId';office.value=draft.ukrBranchId||'';form.append(office);
 const box=document.createElement('div'),find=document.createElement('button'),cityLabel=document.createElement('label'),citySelect=document.createElement('select'),mapHost=document.createElement('div');
 find.type='button';find.className='checkout-secondary';find.textContent=c.find;cityLabel.textContent=c.city;cityLabel.append(citySelect);city.closest('label').after(box);box.append(find,cityLabel,mapHost);
 suggestions(citySelect,lang);
 const filter=document.createElement('label'),street=document.createElement('input'),types=document.createElement('fieldset');
 const [streetTitle,branchTitle,lockerTitle,none]={
  uk:['Вулиця або адреса','Відділення','Поштомат','Нічого не знайдено. Змініть адресу.'],
  ru:['Улица или адрес','Отделение','Почтомат','Ничего не найдено. Измените адрес.'],
  en:['Street or address','Branch','Parcel locker','No matches. Try another address.']
 }[lang];
 filter.textContent=streetTitle;street.type='search';street.maxLength=100;filter.append(street);
 types.className='nova-type-choices';mapHost.before(types,filter);filter.hidden=types.hidden=true;
 const kind=document.createElement('input');kind.type='hidden';kind.name='ukrType';kind.value=draft.ukrType||'branch';form.append(kind);
 let all=[];
 function display(){
  clearPoints();
  const matches=all.filter(p=>p.type===kind.value&&matchesAddress(p,street.value));
  for(const point of matches){pointMap.set(point.id,point);select.add(new Option(point.address||point.label,point.id));}
  map.setPoints(matches);form.querySelector('#branch-options-label').hidden=!matches.length;
  status.textContent=matches.length?c.select:all.length?none:c.empty;
 }
 function load(points){
  all=points;street.value='';filter.hidden=!all.length;types.replaceChildren();
  const available=['branch','postomat'].filter(t=>all.some(p=>p.type===t));
  kind.value=available[0]||'branch';types.hidden=!available.length;
  for(const type of available){
   const label=document.createElement('label'),radio=document.createElement('input');
   radio.type='radio';radio.name='ukrChoice';radio.value=type;radio.checked=type===kind.value;
   radio.onchange=()=>{kind.value=type;display();};
   label.append(radio,type==='branch'?branchTitle:lockerTitle);types.append(label);
  }
  display();
 }
 street.oninput=display;
 street.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(pointMap.size===1){select.value=pointMap.keys().next().value;select.dispatchEvent(new Event('change'));}}};
 const contact=document.createElement('a');contact.hidden=true;select.closest('label').after(contact);
 const scope=deliveryRequestScope(),cityMap=new Map(),pointMap=new Map();let selectedCity=null,timer;
 const isUkr=()=>enabled&&form.elements.carrier.value==='ukr';
 const map=mountPointMap(mapHost,{lang,onSelect:point=>{select.value=point.id;select.dispatchEvent(new Event('change'));}});
 function clearPoints(){contact.hidden=true;contact.removeAttribute('href');office.value='';branch.value='';postcode.value='';pointMap.clear();map.setPoints([]);select.replaceChildren(new Option(c.choose,''));form.querySelector('#branch-options-label').hidden=true;}
 function reset(){all=[];types.hidden=filter.hidden=true;scope.cancel();find.disabled=false;lookup.disabled=false;selectedCity=null;cityMap.clear();citySelect.replaceChildren(new Option('—',''));clearPoints();}
 async function get(params,request){const r=await fetch('/api/delivery?'+new URLSearchParams({carrier:'ukr',...params}),{cache:'no-store',signal:request.signal});if(!r.ok)throw Error();return r.json();}
 async function cities(){clearTimeout(timer);if(!isUkr()||city.value.trim().length<2)return;reset();const request=scope.start(),q=city.value.trim();find.disabled=true;
  try{const data=await get({action:'cities',q},request);if(!request.isCurrent()||!isUkr()||!form.isConnected)return;cityMap.clear();citySelect.replaceChildren(new Option('—',''));for(const row of data.cities){cityMap.set(row.id,row);citySelect.add(new Option(row.label,row.id));}if(data.cities.length===1&&data.cities[0].name.toLowerCase()===q.toLowerCase()){citySelect.value=data.cities[0].id;find.disabled=false;citySelect.onchange();return;}status.textContent=data.truncated?c.refine:data.cities.length?c.select:c.empty;}catch{if(request.isCurrent())status.textContent=c.error;}finally{if(request.isCurrent())find.disabled=false;}
 }
 async function branches(){if(!isUkr())return;if(!selectedCity)return cities();const request=scope.start(),chosen=selectedCity;load([]);lookup.disabled=true;
  try{const data=await get({action:'branches',cityId:chosen.id,regionId:chosen.regionId,districtId:chosen.districtId},request);if(!request.isCurrent()||!isUkr()||!form.isConnected)return;load(data.branches);}catch{if(request.isCurrent())status.textContent=c.error;}finally{if(request.isCurrent())lookup.disabled=false;}
 }
 find.onclick=cities;lookup.addEventListener('click',()=>{if(isUkr()){if(all.length)display();else branches();}});
 city.addEventListener('input',()=>{if(!isUkr())return;reset();clearTimeout(timer);find.disabled=false;if(city.value.trim().length>=2)timer=setTimeout(cities,450);});
 city.addEventListener('keydown',e=>{if(e.key==='Enter'&&isUkr()){e.preventDefault();clearTimeout(timer);cities();}});
 citySelect.onchange=()=>{clearTimeout(timer);scope.cancel();lookup.disabled=false;selectedCity=cityMap.get(citySelect.value);if(selectedCity){city.value=selectedCity.name;branches();}else load([]);};
 select.addEventListener('change',()=>{if(!isUkr())return;const point=pointMap.get(select.value);office.value=point?.id||'';branch.value=point?.address||point?.label||'';postcode.value=point?.postcode||'';map.select(point?.id);contact.hidden=!point?.phone;contact.textContent=point?.phone||'';if(point?.phone)contact.href='tel:'+point.phone;else contact.removeAttribute('href');});
 for(const radio of form.elements.carrier)radio.addEventListener('change',()=>{clearTimeout(timer);reset();box.hidden=!isUkr();find.disabled=false;if(isUkr())status.textContent=c.select;});
 form.addEventListener('submit',e=>{if(isUkr()&&(!office.value||!postcode.value)){e.preventDefault();e.stopImmediatePropagation();status.textContent=c.select;citySelect.focus();}},true);
 box.hidden=!isUkr();citySelect.replaceChildren(new Option('—',''));
 // Editing a review keeps the already selected server-verifiable office.
 if(isUkr()&&draft.ukrBranchId&&draft.postcode){const point={id:draft.ukrBranchId,postcode:draft.postcode,label:draft.branch,city:draft.city};pointMap.set(point.id,point);select.replaceChildren(new Option(point.label,point.id));office.value=point.id;branch.value=point.label;postcode.value=point.postcode;form.querySelector('#branch-options-label').hidden=false;}
}
