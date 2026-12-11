import {normalizePhone,phoneCountries,countryCodes} from './phone.js';
import {mountNovaCheckout} from './nova-checkout.js';
import {deliveryAvailability,checkoutMessages,loadCheckoutData} from './checkout-state.js';
import {deliveryRequestScope} from './delivery-request.js';
const $=s=>document.querySelector(s);
const copy={
uk:{title:'Доставка й оплата',contact:'Одержувач',name:'Ім’я та прізвище',phone:'Телефон',delivery:'Доставка',city:'Місто / населений пункт',branch:'Відділення або поштомат',postcode:'Поштовий індекс відділення',payment:'Оплата',cod:'Післяплата',card:'Онлайн карткою',soon:'Готується до запуску',note:'Комісія за післяплату та доставка оплачуються окремо за тарифами перевізника.',comment:'Коментар до замовлення',review:'Перевірити замовлення',back:'Редагувати',total:'Товари',shipping:'Доставка',tariff:'За тарифами перевізника',pending:'Це перевірка даних, не підтверджене замовлення. Прийом замовлень ще готується до запуску.',contactShop:'Зателефонувати магазину',empty:'Спочатку додайте товар до кошика.',lookup:'Знайти відділення',unavailable:'Автоматичний пошук ще не підключено. Вкажіть відділення вручну.',error:'Не вдалося завантажити відділення. Спробуйте ще раз.',choose:'Оберіть відділення',invalid:'Перевірте український номер телефону.',stock:'Кількість або товар змінилися. Поверніться до кошика.',privacy:'Дані поки залишаються на цій сторінці й не надсилаються магазину.'},
ru:{title:'Доставка и оплата',contact:'Получатель',name:'Имя и фамилия',phone:'Телефон',delivery:'Доставка',city:'Город / населённый пункт',branch:'Отделение или почтомат',postcode:'Почтовый индекс отделения',payment:'Оплата',cod:'Наложенный платёж',card:'Онлайн картой',soon:'Готовится к запуску',note:'Комиссия за наложенный платёж и доставка оплачиваются отдельно по тарифам перевозчика.',comment:'Комментарий к заказу',review:'Проверить заказ',back:'Редактировать',total:'Товары',shipping:'Доставка',tariff:'По тарифам перевозчика',pending:'Это проверка данных, не подтверждённый заказ. Приём заказов ещё готовится к запуску.',contactShop:'Позвонить в магазин',empty:'Сначала добавьте товар в корзину.',lookup:'Найти отделение',unavailable:'Автоматический поиск ещё не подключён. Укажите отделение вручную.',error:'Не удалось загрузить отделения. Попробуйте ещё раз.',choose:'Выберите отделение',invalid:'Проверьте украинский номер телефона.',stock:'Количество или товар изменились. Вернитесь в корзину.',privacy:'Данные пока остаются на этой странице и не отправляются магазину.'},
en:{title:'Delivery & payment',contact:'Recipient',name:'Full name',phone:'Phone',delivery:'Delivery',city:'City / town',branch:'Branch or parcel locker',postcode:'Branch postal code',payment:'Payment',cod:'Cash on delivery',card:'Online by card',soon:'Coming soon',note:'Shipping and cash-on-delivery fees are charged separately at the carrier’s rates.',comment:'Order notes',review:'Review order',back:'Edit',total:'Products',shipping:'Shipping',tariff:'Carrier’s rates',pending:'This is a review, not a confirmed order. Order acceptance is being prepared.',contactShop:'Call the shop',empty:'Add a product to your cart first.',lookup:'Find branch',unavailable:'Automatic lookup is not connected yet. Enter the branch manually.',error:'Could not load branches. Try again.',choose:'Choose a branch',invalid:'Check your Ukrainian phone number.',stock:'A product or quantity has changed. Return to your cart.',privacy:'Your details remain on this page and are not sent to the shop.'}};
let lang='uk',rows=[],catalog=[],draft={},config={nova:false,ukr:false};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>new Intl.NumberFormat(lang==='uk'?'uk-UA':lang==='ru'?'ru-RU':'en-GB').format(x)+' ₴';
const readCart=()=>{try{return JSON.parse(localStorage.getItem('kari-cart')||'[]')}catch{return []}};
const c=()=>copy[lang];
function items(){return rows.map(r=>{const p=catalog.find(p=>p.id===r.product),v=p?.variants.find(v=>v.id===r.variant);return p&&v?{...r,p,v}:null}).filter(Boolean)}
function summary(){return '<div class="order-items">'+items().map(x=>'<div><img src="'+esc(x.p.image)+'" alt=""><span>'+esc(x.p[lang])+'<small>'+esc(x.v[lang])+(x.pillow?' · '+esc(x.pillow):'')+' × '+x.qty+'</small></span><strong>'+money(x.v.price*x.qty)+'</strong></div>').join('')+'</div><div class="order-total"><span>'+c().total+'</span><strong>'+money(items().reduce((n,x)=>n+x.qty*x.v.price,0))+'</strong></div><div class="order-shipping"><span>'+c().shipping+'</span><span>'+c().tariff+'</span></div>'}
function field(name,label,extra=''){return '<label>'+label+'<input name="'+name+'" '+extra+' value="'+esc(draft[name]||'')+'"></label>'}
function render(){
 const t=c();
 $('#checkout-content').innerHTML='<p class="eyebrow">KARI-SAN</p><h2 id="checkout-title">'+t.title+'</h2><form id="checkout-form"><div class="checkout-grid"><div><fieldset><legend>01 · '+t.contact+'</legend>'+field('name',t.name,'required minlength="3" maxlength="100" autocomplete="name"')+field('phone',t.phone,'type="tel" required maxlength="25" autocomplete="tel" placeholder="+380"')+'</fieldset><fieldset><legend>02 · '+t.delivery+'</legend><div class="checkout-options"><label><input type="radio" name="carrier" value="nova" checked>Нова пошта</label><label><input type="radio" name="carrier" value="ukr">Укрпошта</label></div>'+field('city',t.city,'required maxlength="100" autocomplete="address-level2"')+field('postcode',t.postcode,'inputmode="numeric" pattern="[0-9]{5}" maxlength="5"')+'<button type="button" id="lookup-branch" class="checkout-secondary">'+t.lookup+'</button><p id="delivery-status" role="status"></p><label id="branch-options-label" hidden>'+t.choose+'<select id="branch-options"><option value="">—</option></select></label>'+field('branch',t.branch,'required maxlength="200"')+'</fieldset><fieldset><legend>03 · '+t.payment+'</legend><div class="checkout-options"><label><input type="radio" name="payment" value="cod" checked>'+t.cod+'</label><label class="payment-pending"><input type="radio" name="payment" value="card" disabled>'+t.card+'<small>'+t.soon+'</small></label></div><p class="checkout-help">'+t.note+'</p></fieldset><label>'+t.comment+'<textarea name="comment" rows="3" maxlength="500">'+esc(draft.comment||'')+'</textarea></label></div><aside class="checkout-summary">'+summary()+'<p class="checkout-help">'+t.privacy+'</p><button class="checkout-start" type="submit">'+t.review+'</button></aside></div></form>';
 const form=$('#checkout-form'),deliveryState=deliveryAvailability(config,draft.carrier);
 for(const radio of form.elements.carrier){radio.disabled=!deliveryState.available[radio.value];radio.checked=radio.value===deliveryState.selected;radio.closest('label').classList.toggle('payment-pending',radio.disabled);}
 if(!deliveryState.selected){form.querySelector('[type="submit"]').disabled=true;$('#delivery-status').textContent=checkoutMessages[lang].none;}
 const countryLabel={uk:'Країна телефонного номера',ru:'Страна телефонного номера',en:'Phone number country'}[lang];
 const phoneError={uk:'Перевірте номер телефону з кодом країни.',ru:'Проверьте номер телефона с кодом страны.',en:'Check the phone number and country calling code.'}[lang];
 const phoneInput=form.elements.phone;phoneInput.maxLength=40;phoneInput.placeholder='+380';
 phoneInput.closest('label').insertAdjacentHTML('beforebegin','<label class="phone-country-label">'+countryLabel+'<select name="phoneCountry" autocomplete="off">'+phoneCountries(lang).map(x=>'<option value="'+x.id+'">'+esc(x.name)+' (+'+x.code+')</option>').join('')+'</select></label>');
 const countrySelect=form.elements.phoneCountry;countrySelect.value=draft.phoneCountry||'UA';
 phoneInput.value=draft.phone||'+380';let previousCode=countryCodes[countrySelect.value];
 countrySelect.addEventListener('change',()=>{let national=phoneInput.value.replace(/[\s().-]/g,'');if(national.startsWith('+'+previousCode))national=national.slice(previousCode.length+1);else if(national.startsWith('+'))national='';previousCode=countryCodes[countrySelect.value];phoneInput.value='+'+previousCode+national;phoneInput.setCustomValidity('');phoneInput.focus();});
 phoneInput.addEventListener('blur',()=>{try{const normalized=normalizePhone(phoneInput.value);const countries=phoneCountries(lang).filter(x=>normalized.startsWith('+'+x.code));const longest=Math.max(...countries.map(x=>x.code.length));const selected=countries.find(x=>x.id===countrySelect.value&&x.code.length===longest)||countries.find(x=>x.code.length===longest);if(selected){countrySelect.value=selected.id;previousCode=selected.code;}phoneInput.value=normalized;}catch{}});
 function change(){const selected=form.elements.carrier.value,ukr=selected==='ukr';form.elements.postcode.closest('label').hidden=!ukr;form.elements.postcode.required=ukr;$('#delivery-status').textContent=deliveryState.selected?(config[selected]?'':checkoutMessages[lang].unavailable):checkoutMessages[lang].none;$('#lookup-branch').disabled=!config[selected];$('#branch-options-label').hidden=true}
 change();form.elements.carrier.forEach(r=>r.addEventListener('change',()=>{form.elements.branch.value='';change()}));
 const ukrRequests=deliveryRequestScope();
 const cancelUkrLookup=()=>{ukrRequests.cancel();const selected=form.elements.carrier.value;form.querySelector('#lookup-branch').disabled=!config[selected];};
 form.elements.postcode.addEventListener('input',cancelUkrLookup);
 for(const radio of form.elements.carrier)radio.addEventListener('change',cancelUkrLookup);
 $('#lookup-branch').addEventListener('click',async()=>{
  const carrier=form.elements.carrier.value,q=form.elements.postcode.value;if(carrier!=='ukr'||!config.ukr||!/^\d{5}$/.test(q))return;
  const ticket=ukrRequests.start(),button=form.querySelector('#lookup-branch'),status=form.querySelector('#delivery-status');button.disabled=true;
  const relevant=()=>ticket.isCurrent()&&form.isConnected&&form.elements.carrier.value===carrier&&form.elements.postcode.value===q;
  try{
   const res=await fetch('/api/delivery?carrier=ukr&q='+encodeURIComponent(q),{cache:'no-store',signal:ticket.signal});if(!res.ok)throw Error();const data=await res.json();if(!Array.isArray(data.branches))throw Error();if(!relevant())return;
   form.querySelector('#branch-options').innerHTML='<option value="">'+t.choose+'</option>'+data.branches.map(b=>'<option data-office-id="'+esc(b.id)+'" value="'+esc(b.label)+'">'+esc(b.label)+'</option>').join('');form.querySelector('#branch-options-label').hidden=false;status.textContent=data.branches.length?'':t.error;
  }catch{if(relevant())status.textContent=t.error;}
  finally{if(relevant())button.disabled=false;}
 });
 $('#branch-options').addEventListener('change',e=>form.elements.branch.value=e.target.value);
 mountNovaCheckout(form,{enabled:config.nova,lang,draft});
 const ukrId=document.createElement('input');ukrId.type='hidden';ukrId.name='ukrBranchId';ukrId.value=draft.ukrBranchId||'';form.append(ukrId);
 $('#branch-options').addEventListener('change',e=>{if(form.elements.carrier.value==='ukr')ukrId.value=e.target.selectedOptions[0]?.dataset.officeId||'';});
 form.elements.postcode.addEventListener('input',()=>{ukrId.value='';if(form.elements.carrier.value==='ukr'){form.elements.branch.value='';$('#branch-options-label').hidden=true;}});
 form.elements.branch.addEventListener('input',()=>{if(form.elements.carrier.value==='ukr')ukrId.value='';});
 for(const radio of form.elements.carrier)radio.addEventListener('change',()=>{ukrId.value='';});
 form.addEventListener('submit',e=>{e.preventDefault();const phone=form.elements.phone;try{phone.value=normalizePhone(phone.value);phone.setCustomValidity('');}catch{phone.setCustomValidity(phoneError);}if(!form.reportValidity())return;draft=Object.fromEntries(new FormData(form));preparedBody=null;if(items().length!==rows.length||items().some(x=>!Number.isInteger(x.qty)||x.qty<1||rows.filter(r=>r.product===x.product&&r.variant===x.variant).reduce((n,r)=>n+r.qty,0)>x.v.stock)){alert(t.stock);return}review()});form.elements.phone.addEventListener('input',()=>form.elements.phone.setCustomValidity(''));
}
const orderCopy={
uk:{send:'Підтвердити замовлення',ready:'Оплата при отриманні. Після підтвердження замовлення та контакти передаються магазину, товари резервуються.',consent:'Погоджуюсь на обробку контактних даних для виконання цього замовлення.',sending:'Створюємо замовлення…',done:'Замовлення створено',wait:'Магазин має перевірити замовлення. Онлайн-оплата не списувалася. Очікуйте підтвердження від продавця.',close:'Продовжити покупки',error:'Не отримано відповідь. Спробуйте ще раз: той самий запит не створить дублікат.'},
ru:{send:'Подтвердить заказ',ready:'Оплата при получении. После подтверждения заказ и контакты передаются магазину, товары резервируются.',consent:'Согласен на обработку контактных данных для выполнения этого заказа.',sending:'Создаём заказ…',done:'Заказ создан',wait:'Магазин должен проверить заказ. Онлайн-оплата не списывалась. Ожидайте подтверждения продавца.',close:'Продолжить покупки',error:'Не получен ответ. Повторите попытку: тот же запрос не создаст дубликат.'},
en:{send:'Place order',ready:'Cash on delivery. Confirmation sends your order and contact details to the shop and reserves the items.',consent:'I agree to processing my contact details to fulfill this order.',sending:'Creating order…',done:'Order created',wait:'The shop needs to confirm your order. No online payment was charged. Wait for the seller’s confirmation.',close:'Continue shopping',error:'No response received. Retry: the same request will not create a duplicate.'}
};
let orderAllowed=false,preparedBody=null,submitting=false;
function review(){
 const t=c(),o=orderCopy[lang];
 $('#checkout-content').innerHTML='<h2 id="checkout-title">'+t.review+'</h2>'+summary()+'<dl class="checkout-review"><dt>'+t.contact+'</dt><dd>'+esc(draft.name)+'<br>'+esc(draft.phone)+'</dd><dt>'+t.delivery+'</dt><dd>'+(draft.carrier==='nova'?'Нова пошта':'Укрпошта')+'<br>'+esc(draft.city)+', '+esc(draft.branch)+(draft.carrier==='ukr'?' · '+esc(draft.postcode):'')+'</dd><dt>'+t.payment+'</dt><dd>'+t.cod+'</dd>'+(draft.comment?'<dt>'+t.comment+'</dt><dd>'+esc(draft.comment)+'</dd>':'')+'</dl><p class="checkout-notice" role="status">'+(orderAllowed?o.ready:t.pending)+'</p><form id="submit-order">'+(orderAllowed?'<label class="checkout-consent"><input name="consent" type="checkbox" required> '+o.consent+'</label>':'')+'<p id="order-error" role="alert"></p><div class="checkout-review-actions"><button type="button" id="edit-order" class="checkout-secondary">'+t.back+'</button>'+(orderAllowed?'<button id="place-order" class="checkout-start">'+o.send+'</button>':'<a class="checkout-start" href="tel:+380672504939">'+t.contactShop+'</a>')+'</div></form>';
 $('#edit-order').onclick=()=>{if(!submitting)render();};$('#submit-order').onsubmit=submitOrder;
}
async function submitOrder(e){
 e.preventDefault();if(submitting||!orderAllowed)return;submitting=true;const o=orderCopy[lang],button=$('#place-order');button.disabled=true;$('#edit-order').disabled=true;$('#order-error').textContent=o.sending;
 try{
  if(!preparedBody){const key=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
   preparedBody={key,consent:true,customer:{name:draft.name,phone:draft.phone,email:''},delivery:{carrier:draft.carrier,city:draft.city,branch:draft.branch,postcode:draft.postcode||'',...(draft.carrier==='nova'?{cityRef:draft.cityRef,branchRef:draft.branchRef,branchNumber:draft.branchNumber,type:draft.deliveryType}:{branchId:draft.ukrBranchId})},payment:'cod',comment:draft.comment||'',attribution:attribution(),items:items().map(x=>({product:x.product,variant:x.variant,pillow:x.pillow||'',qty:x.qty,expectedAmount:Math.round(x.v.price*100)}))};
  }
  const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(preparedBody)});
  let result;try{result=await response.json();}catch{throw Error(o.error);}
  if(!response.ok){if([400,409].includes(response.status))preparedBody=null;throw Error(result.error||o.error);}
  $('#checkout-content').innerHTML='<p class="eyebrow">KARI-SAN</p><h2 id="checkout-title">'+o.done+'</h2><p class="order-confirm-number">'+esc(result.number)+'</p><div class="order-total"><span>'+c().total+'</span><strong>'+money(result.amount/100)+'</strong></div><p class="checkout-notice">'+o.wait+'</p><button class="checkout-start" id="order-done">'+o.close+'</button>';
  try{localStorage.setItem('kari-cart','[]');}catch{}document.dispatchEvent(new Event('order-created'));preparedBody=null;draft={};rows=[];
  $('#order-done').onclick=()=>$('#checkout-dialog').close();
 }catch(error){$('#order-error').textContent=error.message||o.error;if(button)button.disabled=false;if($('#edit-order'))$('#edit-order').disabled=false;}
 finally{submitting=false;}
}
let loadingCheckout=false;
async function openCheckout(){
 if(loadingCheckout||submitting)return;
 lang=document.documentElement.lang in copy?document.documentElement.lang:'uk';rows=readCart();if(!Array.isArray(rows)||!rows.length)return;
 loadingCheckout=true;const dialog=$('#checkout-dialog');$('#shop-dialog').close();
 $('#checkout-content').innerHTML='<h2 id="checkout-title">'+c().title+'</h2><p role="status">'+checkoutMessages[lang].loading+'</p>';
 if(!dialog.open)dialog.showModal();
 try{
  const data=await loadCheckoutData();catalog=data.catalog;config=data.config;orderAllowed=data.orderAllowed;render();track('checkout_start');
 }catch{
  orderAllowed=false;config={nova:false,ukr:false};
  $('#checkout-content').innerHTML='<h2 id="checkout-title">'+c().title+'</h2><p role="alert">'+checkoutMessages[lang].failed+'</p><button type="button" id="retry-checkout" class="checkout-start">'+checkoutMessages[lang].retry+'</button>';
  $('#retry-checkout').onclick=openCheckout;
 }finally{loadingCheckout=false;}
}
document.addEventListener('click',e=>{if(e.target.closest('[data-checkout]'))openCheckout();});
$('#close-checkout').addEventListener('click',()=>$('#checkout-dialog').close());
fetch('/api/commerce').then(r=>r.ok?r.json():null).then(x=>{if(x){config=x.delivery;orderAllowed=!!x.orders;}}).catch(()=>{});
import {track,attribution} from "./analytics.js";
