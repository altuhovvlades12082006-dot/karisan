import {adminRequest} from './admin-request.js';
import {mountStatistics,clearStatistics} from './admin-statistics.js';
import {mountCRM,clearCRM} from './admin-crm.js';
import {mountReadiness,clearReadiness} from './admin-readiness.js';
const $=s=>document.querySelector(s), form=$('#product-form');
const categories={gold:'Бязь Голд люкс',stripe:'Страйп сатин',satin:'Сатин',washed:'Варена бавовна',flannel:'Байка','linen-new':'Інша постільна білизна',towels:'Рушники',duvets:'Ковдри',protectors:'Наматрацники',covers:'Покривала',pillows:'Подушки'};
let rows=[],current=null,dirty=false,uploading=false,saving=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n===null?'Ціну не вказано':new Intl.NumberFormat('uk-UA',{style:'currency',currency:'UAH',maximumFractionDigits:2}).format(n);
for(const [value,label]of Object.entries(categories)){for(const select of[$('#filter'),form.elements.category])select.add(new Option(label,value));}
async function api(path,options={}){const r=await adminRequest('/api/admin/'+path,{...options,headers:{...options.headers},cache:'no-store'});let data;try{data=await r.json();}catch{throw Error('Сервер тимчасово недоступний. Спробуйте ще раз.');}if(!r.ok)throw Error(data.error||'Не вдалося виконати дію');return data;}
let sessionCheck=0;
const retry=document.createElement('button');
retry.type='button';
retry.className='primary';
retry.textContent='Повторити підключення';
retry.hidden=true;
$('#gate-message').after(retry);
retry.onclick=()=>start();
function reconnect(){
  if(!$('#gate').hidden && !$('#login-submit').disabled && !document.hidden) start();
}
window.addEventListener('online',reconnect);
document.addEventListener('visibilitychange',reconnect);
async function start(){
  const check=++sessionCheck;
  retry.hidden=true;
  try{const s=await api('session');
  if(check!==sessionCheck)return;
  $('#login-error').textContent='';
  $('#signout').hidden=!s.admin;
  $('#gate').hidden=s.admin;$('#workspace').hidden=!s.admin;
  if(s.admin){$('#login-form').reset();mountCRM();mountReadiness();try{await refresh();}catch(e){$('#status').textContent=e.message;}await mountStatistics();}
  else{$('#login-form').hidden=!s.configured;$('#gate-message').textContent=s.configured?'Введіть пошту та пароль для керування магазином.':'Вхід ще налаштовується. Спробуйте пізніше.';}
}catch(e){if(check===sessionCheck){$('#gate-message').textContent=e.message;retry.hidden=false;}}}
$('#login-form').onsubmit=async e=>{e.preventDefault();const b=$('#login-submit');sessionCheck++;b.disabled=true;$('#login-error').textContent='';try{await api('session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e.target.elements.email.value,password:e.target.elements.password.value})});await start();}catch(e){$('#login-error').textContent=e.message;}finally{b.disabled=false;}};
$('#show-password').onclick=()=>{const input=$('#login-password'),visible=input.type==='password';input.type=visible?'text':'password';$('#show-password').textContent=visible?'Сховати':'Показати';$('#show-password').setAttribute('aria-pressed',String(visible));$('#show-password').setAttribute('aria-label',visible?'Сховати пароль':'Показати пароль');};
$('#signout').onclick=async()=>{if(uploading||saving)return;if(dirty&&!confirm('Вийти без збереження змін?'))return;try{await api('session',{method:'DELETE'});clearStatistics();clearCRM();clearReadiness();dirty=false;current=null;rows=[];$('#list').replaceChildren();$('#editor').close();$('#workspace').hidden=true;$('#gate').hidden=false;$('#signout').hidden=true;await start();}catch(e){$('#status').textContent=e.message;}};
async function refresh(){rows=await api('products');render();}
document.addEventListener('crm-changed',()=>refresh().catch(e=>$('#status').textContent=e.message));
document.addEventListener('refresh-products',()=>refresh().catch(e=>$('#status').textContent=e.message));
function render(){const q=$('#search').value.trim().toLowerCase(),cat=$('#filter').value,archive=$('#archived').checked;const filtered=rows.filter(r=>r.archived===archive&&(!cat||r.product.category===cat)&&(!q||[r.product.uk,...r.product.variants.map(v=>v.sku)].join(' ').toLowerCase().includes(q)));
$('#count').textContent=`${rows.filter(r=>!r.archived).length} активних · ${rows.filter(r=>r.archived).length} в архіві`;
$('#list').innerHTML=filtered.length?filtered.map(r=>{const p=r.product,stock=p.variants.reduce((n,v)=>n+v.stock,0);return `<button class="card" data-id="${esc(p.id)}"><img src="${esc(p.image)}" alt="" loading="lazy"><div class="card-body"><p>${esc(categories[p.category]||p.category)}${p.children?' · Дитяче':''}</p><h3>${esc(p.uk)}</h3><strong>${money(p.price)}</strong>${p.promotion?`<span class="badge">Акція −${Number(p.promotion.percent)}%</span>`:''}<span class="badge">${r.archived?'В архіві':stock?`У наявності: ${stock}`:'Немає в наявності'}</span></div></button>`;}).join(''):'<p class="empty">Товарів не знайдено.</p>';}
for(const id of['search','filter','archived'])$('#'+id).addEventListener('input',render);
$('#list').onclick=e=>{const b=e.target.closest('[data-id]');if(b)open(rows.find(r=>r.product.id===b.dataset.id));};
function newVariant(){return{id:'v-'+crypto.randomUUID(),uk:'',ru:'',en:'',sku:'',price:null,stock:0,pillowSizes:[]};}
$('#new').onclick=()=>open({version:0,archived:false,product:{id:crypto.randomUUID(),uk:'',ru:'',en:'',image:'',category:'gold',children:false,new:false,material:{uk:'',ru:'',en:''},variants:[newVariant()]}});
function open(row){current=structuredClone(row);dirty=false;form.reset();$('#save-status').textContent='';$('#upload-status').textContent='';$('#editor-title').textContent=row.version?'Редагувати товар':'Новий товар';const p=current.product;
for(const k of['uk','ru','en','category'])form.elements[k].value=p[k]||'';for(const k of['children','new'])form.elements[k].checked=!!p[k];form.elements.archived.checked=current.archived;form.elements.material.value=p.material?.uk||'';form.elements.materialRu.value=p.material?.ru||'';form.elements.materialEn.value=p.material?.en||'';setPhoto();renderVariants();renderPromotion();$('#editor').showModal();}
function setPhoto(){if(current.product.image){$('#photo').src=current.product.image;$('#photo').hidden=false;}else{$('#photo').removeAttribute('src');$('#photo').hidden=true;}}
function renderVariants(){$('#add-variant').disabled=!!current.product.promotion;$('#variants').innerHTML=current.product.variants.map((v,i)=>`<div class="variant-row" data-index="${i}"><label>Розмір / варіант<input data-field="uk" value="${esc(v.uk)}" maxlength="150" required></label><label>Артикул<input data-field="sku" value="${esc(v.sku)}" maxlength="80"></label><label>Ціна, ₴<input data-field="price" ${current.product.promotion?'disabled':''} type="number" min="0" max="1000000" step="0.01" value="${v.price??''}"></label><label>Залишок, шт.<input data-field="stock" type="number" min="0" max="100000" step="1" value="${v.stock}" required></label><button type="button" data-remove="${i}" ${current.product.promotion||current.product.variants.length===1?'disabled':''} aria-label="Прибрати варіант">✕</button><label class="pillows">Розміри наволочок через кому (необов’язково)<input data-field="pillowSizes" value="${esc(v.pillowSizes.join(', '))}" maxlength="400"></label></div>`).join('');}
$('#variants').addEventListener('input',e=>{const key=e.target.dataset.field;if(!key)return;const v=current.product.variants[Number(e.target.closest('[data-index]').dataset.index)];const raw=e.target.value;
if(key==='uk'&&raw!==v.uk){v.ru='';v.en='';}v[key]=key==='price'?(raw===''?null:Number(raw)):key==='stock'?Number(raw):key==='pillowSizes'?raw.split(',').map(s=>s.trim()).filter(Boolean):raw;});
$('#variants').onclick=e=>{const b=e.target.closest('[data-remove]');if(b&&!b.disabled){current.product.variants.splice(Number(b.dataset.remove),1);dirty=true;renderVariants();}};
$('#add-variant').onclick=()=>{if(current.product.variants.length>=50)return;current.product.variants.push(newVariant());dirty=true;renderVariants();};
form.addEventListener('input',e=>{if(!e.target.closest('#promotion-controls'))dirty=true;});
function close(){if(uploading||saving)return;if(!dirty||confirm('Закрити без збереження змін?')){$('#editor').close();current=null;dirty=false;}}
$('#close').onclick=close;$('#editor').addEventListener('cancel',e=>{e.preventDefault();close();});window.addEventListener('beforeunload',e=>{if(dirty||saving||uploading){e.preventDefault();e.returnValue='';}});
$('#upload').onchange=async e=>{const file=e.target.files[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){$('#upload-status').textContent='Оберіть JPG, PNG або WebP до 5 МБ.';return;}
uploading=true;$('#save').disabled=true;$('#upload').disabled=true;$('#upload-status').textContent='Завантажуємо…';try{const data=await api('upload',{method:'POST',headers:{'Content-Type':file.type},body:file});current.product.image=data.image;dirty=true;setPhoto();$('#upload-status').textContent='Фото завантажено. Збережіть товар.';}catch(e){$('#upload-status').textContent=e.message;}finally{uploading=false;$('#save').disabled=false;$('#upload').disabled=false;}};
form.onsubmit=async e=>{e.preventDefault();if(uploading||saving)return;const p=current.product;for(const k of['uk','ru','en','category'])p[k]=form.elements[k].value;for(const k of['children','new'])p[k]=form.elements[k].checked;p.material={uk:form.elements.material.value,ru:form.elements.materialRu.value,en:form.elements.materialEn.value};current.archived=form.elements.archived.checked;
saving=true;$('#save').disabled=true;$('#save-status').textContent='Зберігаємо…';try{const result=await api('products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(current)});const i=rows.findIndex(r=>r.product.id===result.product.id);if(i<0)rows.unshift(result);else rows[i]=result;dirty=false;$('#editor').close();current=null;render();$('#status').textContent='Збережено. Зміни доступні в магазині після оновлення сторінки.';}catch(e){$('#save-status').textContent=e.message;}finally{saving=false;$('#save').disabled=false;}};
$('#export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='karisan-catalog-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
start();

function renderPromotion(){
 let section=$('#promotion-controls');if(!section){section=document.createElement('section');section.id='promotion-controls';$('#variants').before(section);}
 const active=current.product.promotion;
 section.innerHTML='<h3>Акція на товар</h3>'+(active?'<p>Знижка '+Number(active.percent)+'%. Для зміни цін або розмірів спочатку завершіть акцію.</p><button type="button" id="promotion-change">Завершити акцію</button>':'<label>Знижка, % <input id="promotion-percent" type="number" min="1" max="90" step="1" value="10"></label><button type="button" id="promotion-change">Увімкнути акцію</button>')+'<p id="promotion-message" role="status"></p>';
 $('#promotion-change').disabled=!current.version;
 $('#promotion-change').onclick=async()=>{
  const msg=$('#promotion-message');if(saving||uploading)return;if(dirty){msg.textContent='Спочатку збережіть зміни товару.';return;}
  const percent=Number($('#promotion-percent')?.value);if(!active&&(!Number.isInteger(percent)||percent<1||percent>90)){msg.textContent='Оберіть від 1 до 90%';return;}
  if(!confirm(active?'Відновити початкові ціни?':'Застосувати знижку '+percent+'% до всіх розмірів цього товару?'))return;
  saving=true;$('#promotion-change').disabled=true;$('#save').disabled=true;
  try{const id=current.product.id;await api('promotions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,version:current.version,action:active?'stop':'start',percent})});await refresh();const updated=rows.find(r=>r.product.id===id);if(!updated)throw Error('Оновіть список товарів');current=structuredClone(updated);renderVariants();renderPromotion();$('#save-status').textContent='Акцію оновлено.';}
  catch(e){msg.textContent=e.message;}finally{saving=false;$('#save').disabled=false;if($('#promotion-change'))$('#promotion-change').disabled=false;}
 };
}
