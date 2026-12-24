import {cleanQuery,suggestions} from './delivery-search.js';
// Enhances existing checkout controls; no external widget or API key in the browser.
import {deliveryRequestScope} from './delivery-request.js';
import {mountPointMap} from './point-map.js';
export function mountNovaCheckout(form,{enabled,lang,draft}){
  const uk=lang==='uk',en=lang==='en';
  const labels={find:en?'Find city':uk?'Знайти місто':'Найти город',city:en?'Choose city':uk?'Оберіть місто':'Выберите город',more:en?'Load more':uk?'Завантажити ще':'Загрузить ещё',type:en?'Delivery point type':uk?'Тип точки доставки':'Тип точки доставки',branch:en?'Branch':'Відділення',locker:en?'Parcel locker':'Поштомат',number:en?'Branch number or address':uk?'Номер або адреса відділення':'Номер или адрес отделения',choose:en?'Choose delivery point':uk?'Оберіть точку доставки':'Выберите точку доставки',error:en?'Could not load delivery points. Try again.':uk?'Не вдалося завантажити дані доставки. Спробуйте ще раз.':'Не удалось загрузить данные доставки. Попробуйте ещё раз.',select:en?'Choose city and delivery point from the list.':uk?'Оберіть місто та відділення зі списку.':'Выберите город и отделение из списка.'};
  labels.branch=en?'Branch':uk?'Відділення':'Отделение';labels.locker=en?'Parcel locker':uk?'Поштомат':'Почтомат';
  labels.address=en?'Address':uk?'Адреса':'Адрес';labels.contact=en?'Carrier contact':uk?'Контакт перевізника':'Контакт перевозчика';
  labels.number=en?'Search by street or address':uk?'Пошук за вулицею або адресою':'Поиск по улице или адресу';
  labels.loading=en?'Loading delivery points…':uk?'Завантажуємо точки доставки…':'Загружаем точки доставки…';labels.empty=en?'No matching delivery points. Change the search or delivery type.':uk?'За цим запитом точок не знайдено. Змініть пошук або тип доставки.':'По этому запросу точек не найдено. Измените поиск или тип доставки.';
  const cityInput=form.elements.city,branchInput=form.elements.branch,status=form.querySelector('#delivery-status'),lookup=form.querySelector('#lookup-branch'),branchSelect=form.querySelector('#branch-options');
  const details=document.createElement('div');details.className='nova-point-details';details.hidden=true;details.setAttribute('aria-live','polite');branchSelect.closest('label').after(details);
  const mapHost=document.createElement('div');details.after(mapHost);const pointMap=mountPointMap(mapHost,{lang,onSelect:point=>{branchSelect.value=point.id;branchSelect.dispatchEvent(new Event('change'));}});
  function showPoint(point){details.replaceChildren();details.hidden=!point;if(!point)return;
    const title=document.createElement('strong');title.textContent=point.type==='postomat'?labels.locker:labels.branch;details.append(title);
    const address=document.createElement('p');address.textContent=labels.address+': '+(point.address||point.label);details.append(address);
    if(point.phone&&/^\+?\d{6,15}$/.test(point.phone)){const p=document.createElement('p'),a=document.createElement('a');p.append(labels.contact+': ');a.href='tel:'+point.phone;a.textContent=point.phone;p.append(a);details.append(p);}
  }
  const box=document.createElement('div');box.innerHTML='<button type="button" class="checkout-secondary" data-city-find></button><label><span data-city-label></span><select data-cities><option value="">—</option></select></label><button type="button" class="checkout-secondary" data-city-more hidden></button><label><span data-type-label></span><select name="novaType"><option value="branch"></option><option value="postomat"></option></select></label><label><span data-search-label></span><input data-branch-search maxlength="100"></label>';
  cityInput.closest('label').after(box);
  box.querySelector('[data-city-find]').textContent=labels.find;box.querySelector('[data-city-label]').textContent=labels.city;box.querySelector('[data-type-label]').textContent=labels.type;box.querySelector('[value="branch"]').textContent=labels.branch;box.querySelector('[value="postomat"]').textContent=labels.locker;box.querySelector('[data-search-label]').textContent=labels.number;
  const cities=box.querySelector('[data-cities]'),type=box.querySelector('[name="novaType"]'),search=box.querySelector('[data-branch-search]'),moreCities=box.querySelector('[data-city-more]');moreCities.textContent=labels.more;
  suggestions(cities,lang);
  search.type='search';search.autocomplete='off';search.disabled=!draft.cityRef;
  let streetTimer;
  search.addEventListener('input',()=>{
    if(!isNova())return;
    clearTimeout(streetTimer);generation++;requests.cancel();clearBranch();lookup.disabled=false;
    form.querySelector('#branch-options-label').hidden=true;
    streetTimer=setTimeout(()=>findBranches(),400);
  });
  // Keep the existing select as the form value, expose two explicit choices.
  type.closest('label').hidden=true;
  const choices=document.createElement('fieldset');choices.className='nova-type-choices';const legend=document.createElement('legend');legend.textContent=labels.type;choices.append(legend);
  for(const [value,title] of [['branch',labels.branch],['postomat',labels.locker]]){const label=document.createElement('label'),radio=document.createElement('input');radio.type='radio';radio.name='novaPointChoice';radio.value=value;radio.checked=value===(draft.deliveryType||'branch');label.append(radio,title);choices.append(label);radio.addEventListener('change',()=>{type.value=value;type.dispatchEvent(new Event('change'));});}
  box.querySelector('[data-branch-search]').closest('label').before(choices);
  const moreBranches=document.createElement('button');moreBranches.type='button';moreBranches.className='checkout-secondary';moreBranches.textContent=labels.more;moreBranches.hidden=true;branchSelect.closest('label').after(moreBranches);
  const refs={};for(const name of ['cityRef','branchRef','branchNumber','deliveryType']){const input=document.createElement('input');input.type='hidden';input.name=name;input.value=draft[name]||'';refs[name]=input;form.append(input);}
  let cityMap=new Map(),branchMap=new Map(),cityPage=0,branchPage=0,cityQuery='',branchQuery='',generation=0;
  const requests=deliveryRequestScope();
  const isNova=()=>form.elements.carrier.value==='nova'&&enabled;
  function clearBranch(){refs.branchRef.value='';refs.branchNumber.value='';refs.deliveryType.value='';branchInput.value='';branchMap.clear();branchSelect.replaceChildren(new Option(labels.choose,''));moreBranches.hidden=true;showPoint(null);pointMap.setPoints([]);}
  function reset(){clearTimeout(streetTimer);clearTimeout(cityTimer);search.value='';search.disabled=true;lookup.disabled=false;generation++;requests.cancel();refs.cityRef.value='';clearBranch();cityMap.clear();cities.replaceChildren(new Option('—',''));moreCities.hidden=true;form.querySelector('#branch-options-label').hidden=true;}
  function toggle(){reset();box.hidden=!isNova();mapHost.hidden=!isNova();branchInput.readOnly=true;branchInput.closest('label').hidden=true;moreBranches.hidden=true;if(isNova())status.textContent=labels.select;}
  async function get(params){
    const {signal}=requests.start();
    const url='/api/delivery?'+new URLSearchParams({carrier:'nova',...params});
    const read=()=>fetch(url,{cache:'no-store',signal});
    let response=await read();
    if([502,503,504].includes(response.status)){
      await new Promise(resolve=>setTimeout(resolve,500));
      signal.throwIfAborted();
      response=await read();
    }
    if(!response.ok)throw Error();
    return response.json();
  }
  async function findCities(next=false){clearTimeout(cityTimer);if(!isNova())return;const q=next?cityQuery:cityInput.value.trim();if(q.length<2)return;const token=++generation,page=next?cityPage+1:1;if(!next){clearTimeout(streetTimer);search.value='';search.disabled=true;lookup.disabled=false;refs.cityRef.value='';clearBranch();cityMap.clear();cities.replaceChildren(new Option('—',''));}moreCities.disabled=true;
    try{const data=await get({action:'cities',q,page});if(token!==generation||!isNova()||!form.isConnected)return;for(const c of data.cities){if(!cityMap.has(c.id))cities.add(new Option(c.label,c.id));cityMap.set(c.id,c);}cityPage=page;cityQuery=q;moreCities.hidden=!data.hasMore;status.textContent=data.cities.length?'':labels.error;
    if(!next&&data.cities.length===1&&cleanQuery(data.cities[0].name).toLowerCase()===cleanQuery(q).toLowerCase()){cities.value=data.cities[0].id;cities.dispatchEvent(new Event('change'));}}catch{if(token===generation&&form.isConnected)status.textContent=labels.error;}finally{moreCities.disabled=false;}
  }
  async function findBranches(next=false){clearTimeout(streetTimer);if(!isNova()||!refs.cityRef.value){if(isNova())status.textContent=labels.select;return;}const token=++generation,page=next?branchPage+1:1,q=next?branchQuery:cleanQuery(search.value);if(!next)clearBranch();lookup.disabled=true;moreBranches.disabled=true;status.textContent=labels.loading;
    try{const data=await get({action:'branches',cityRef:refs.cityRef.value,q,type:type.value,page});if(token!==generation||!isNova()||!form.isConnected)return;for(const b of data.branches){if(b.type!==type.value)continue;if(!branchMap.has(b.id))branchSelect.add(new Option(b.address||b.label,b.id));branchMap.set(b.id,b);}pointMap.setPoints([...branchMap.values()]);branchPage=page;branchQuery=q;form.querySelector('#branch-options-label').hidden=false;moreBranches.hidden=!data.hasMore;status.textContent=branchMap.size?'':labels.empty;}catch{if(token===generation&&form.isConnected)status.textContent=labels.error;}finally{if(token===generation){lookup.disabled=!isNova();moreBranches.disabled=false;}}
  }
  box.querySelector('[data-city-find]').onclick=()=>findCities();moreCities.onclick=()=>findCities(true);moreBranches.onclick=()=>findBranches(true);
  let cityTimer;cityInput.addEventListener('input',()=>{if(!isNova())return;reset();clearTimeout(cityTimer);if(isNova()&&cityInput.value.trim().length>=2)cityTimer=setTimeout(()=>findCities(),450);});branchInput.addEventListener('input',()=>{refs.branchRef.value='';refs.branchNumber.value='';refs.deliveryType.value='';});
  cities.onchange=()=>{clearTimeout(cityTimer);clearTimeout(streetTimer);requests.cancel();search.value='';search.disabled=!cities.value;lookup.disabled=false;generation++;const selected=cityMap.get(cities.value);refs.cityRef.value=selected?.id||'';clearBranch();if(selected){cityInput.value=selected.name;findBranches();}};
  type.onchange=()=>{clearTimeout(streetTimer);if(!refs.cityRef.value)return;generation++;requests.cancel();clearBranch();findBranches();};lookup.addEventListener('click',()=>{if(isNova())findBranches();});
  branchSelect.addEventListener('change',()=>{if(!isNova())return;const b=branchMap.get(branchSelect.value);refs.branchRef.value=b?.id||'';refs.branchNumber.value=b?.number||'';refs.deliveryType.value=b?.type||'';branchInput.value=b?.label||'';showPoint(b);pointMap.select(b?.id);});
  for(const input of [cityInput,search])input.addEventListener('keydown',e=>{if(e.key==='Enter'&&isNova()){e.preventDefault();input===cityInput?findCities():findBranches();}});
  for(const radio of form.elements.carrier)radio.addEventListener('change',toggle);
  form.addEventListener('submit',e=>{if(isNova()&&(!refs.cityRef.value||!refs.branchRef.value)){e.preventDefault();e.stopImmediatePropagation();status.textContent=labels.select;cities.focus();}},true);
  box.hidden=!isNova();mapHost.hidden=!isNova();type.value=draft.deliveryType||'branch';branchInput.readOnly=true;branchInput.closest('label').hidden=true;
  if(isNova()&&refs.cityRef.value){const c={id:refs.cityRef.value,name:cityInput.value,label:cityInput.value};cityMap.set(c.id,c);cities.add(new Option(c.label,c.id));cities.value=c.id;
    if(refs.branchRef.value){const b={id:refs.branchRef.value,number:refs.branchNumber.value,type:refs.deliveryType.value,label:branchInput.value};branchMap.set(b.id,b);branchSelect.replaceChildren(new Option(b.label,b.id));form.querySelector('#branch-options-label').hidden=false;showPoint(b);}}
}
