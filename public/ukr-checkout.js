import {deliveryRequestScope} from './delivery-request.js';
import {mountPointMap} from './point-map.js';
export function mountUkrCheckout(form,{enabled,lang,draft}){
 const c=({uk:{find:'Знайти місто',city:'Оберіть місто Укрпошти',choose:'Оберіть адресу відділення',error:'Не вдалося завантажити відділення. Спробуйте ще раз.',select:'Оберіть місто та адресу відділення зі списку або на карті.',empty:'Відділень не знайдено. Уточніть місто.',refine:'Уточніть назву міста, щоб побачити потрібне.'},ru:{find:'Найти город',city:'Выберите город Укрпочты',choose:'Выберите адрес отделения',error:'Не удалось загрузить отделения. Попробуйте ещё раз.',select:'Выберите город и адрес отделения из списка или на карте.',empty:'Отделения не найдены. Уточните город.',refine:'Уточните название города для точного поиска.'},en:{find:'Find city',city:'Choose Ukrposhta city',choose:'Choose branch address',error:'Could not load delivery points. Try again.',select:'Choose a city and branch address from the list or map.',empty:'No branches found. Refine the city search.',refine:'Refine the city name to find the required location.'}})[lang];
 const city=form.elements.city,branch=form.elements.branch,postcode=form.elements.postcode,select=form.querySelector('#branch-options'),status=form.querySelector('#delivery-status'),lookup=form.querySelector('#lookup-branch');
 postcode.type='hidden';postcode.required=false;postcode.closest('label').hidden=true;branch.readOnly=true;branch.closest('label').hidden=true;
 const office=document.createElement('input');office.type='hidden';office.name='ukrBranchId';office.value=draft.ukrBranchId||'';form.append(office);
 const box=document.createElement('div'),find=document.createElement('button'),cityLabel=document.createElement('label'),citySelect=document.createElement('select'),mapHost=document.createElement('div');
 find.type='button';find.className='checkout-secondary';find.textContent=c.find;cityLabel.textContent=c.city;cityLabel.append(citySelect);city.closest('label').after(box);box.append(find,cityLabel,mapHost);
 const contact=document.createElement('a');contact.hidden=true;select.closest('label').after(contact);
 const scope=deliveryRequestScope(),cityMap=new Map(),pointMap=new Map();let selectedCity=null,timer;
 const isUkr=()=>enabled&&form.elements.carrier.value==='ukr';
 const map=mountPointMap(mapHost,{lang,onSelect:point=>{select.value=point.id;select.dispatchEvent(new Event('change'));}});
 function clearPoints(){contact.hidden=true;contact.removeAttribute('href');office.value='';branch.value='';postcode.value='';pointMap.clear();map.setPoints([]);select.replaceChildren(new Option(c.choose,''));form.querySelector('#branch-options-label').hidden=true;}
 function reset(){scope.cancel();find.disabled=false;lookup.disabled=false;selectedCity=null;cityMap.clear();citySelect.replaceChildren(new Option('—',''));clearPoints();}
 async function get(params,request){const r=await fetch('/api/delivery?'+new URLSearchParams({carrier:'ukr',...params}),{cache:'no-store',signal:request.signal});if(!r.ok)throw Error();return r.json();}
 async function cities(){clearTimeout(timer);if(!isUkr()||city.value.trim().length<2)return;reset();const request=scope.start(),q=city.value.trim();find.disabled=true;
  try{const data=await get({action:'cities',q},request);if(!request.isCurrent()||!isUkr()||!form.isConnected)return;cityMap.clear();citySelect.replaceChildren(new Option('—',''));for(const row of data.cities){cityMap.set(row.id,row);citySelect.add(new Option(row.label,row.id));}if(data.cities.length===1&&data.cities[0].name.toLowerCase()===q.toLowerCase()){citySelect.value=data.cities[0].id;find.disabled=false;citySelect.onchange();return;}status.textContent=data.truncated?c.refine:data.cities.length?c.select:c.empty;}catch{if(request.isCurrent())status.textContent=c.error;}finally{if(request.isCurrent())find.disabled=false;}
 }
 async function branches(){if(!isUkr())return;if(!selectedCity)return cities();const request=scope.start(),chosen=selectedCity;clearPoints();lookup.disabled=true;
  try{const data=await get({action:'branches',cityId:chosen.id,regionId:chosen.regionId,districtId:chosen.districtId},request);if(!request.isCurrent()||!isUkr()||!form.isConnected)return;for(const point of data.branches){pointMap.set(point.id,point);select.add(new Option(point.address||point.label,point.id));}map.setPoints([...pointMap.values()]);form.querySelector('#branch-options-label').hidden=false;status.textContent=pointMap.size?c.select:c.empty;}catch{if(request.isCurrent())status.textContent=c.error;}finally{if(request.isCurrent())lookup.disabled=false;}
 }
 find.onclick=cities;lookup.addEventListener('click',()=>{if(isUkr())branches();});
 city.addEventListener('input',()=>{if(!isUkr())return;reset();clearTimeout(timer);find.disabled=false;if(city.value.trim().length>=2)timer=setTimeout(cities,450);});
 city.addEventListener('keydown',e=>{if(e.key==='Enter'&&isUkr()){e.preventDefault();clearTimeout(timer);cities();}});
 citySelect.onchange=()=>{clearTimeout(timer);scope.cancel();lookup.disabled=false;selectedCity=cityMap.get(citySelect.value);if(selectedCity){city.value=selectedCity.name;branches();}else clearPoints();};
 select.addEventListener('change',()=>{if(!isUkr())return;const point=pointMap.get(select.value);office.value=point?.id||'';branch.value=point?.address||point?.label||'';postcode.value=point?.postcode||'';map.select(point?.id);contact.hidden=!point?.phone;contact.textContent=point?.phone||'';if(point?.phone)contact.href='tel:'+point.phone;else contact.removeAttribute('href');});
 for(const radio of form.elements.carrier)radio.addEventListener('change',()=>{clearTimeout(timer);reset();box.hidden=!isUkr();find.disabled=false;if(isUkr())status.textContent=c.select;});
 form.addEventListener('submit',e=>{if(isUkr()&&(!office.value||!postcode.value)){e.preventDefault();e.stopImmediatePropagation();status.textContent=c.select;citySelect.focus();}},true);
 box.hidden=!isUkr();citySelect.replaceChildren(new Option('—',''));
 // Editing a review keeps the already selected server-verifiable office.
 if(isUkr()&&draft.ukrBranchId&&draft.postcode){const point={id:draft.ukrBranchId,postcode:draft.postcode,label:draft.branch,city:draft.city};pointMap.set(point.id,point);select.replaceChildren(new Option(point.label,point.id));office.value=point.id;branch.value=point.label;postcode.value=point.postcode;form.querySelector('#branch-options-label').hidden=false;}
}
