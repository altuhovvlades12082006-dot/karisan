const $=s=>document.querySelector(s),status=$('#account-status'),form=$('#account-form'),logout=$('#account-logout'),orders=$('#account-orders');
const requested=new URLSearchParams(location.search).get('lang');
const lang=['ru','en'].includes(requested)?requested:'uk';
const words={
 uk:['До магазину','Особистий кабінет','Увійти','Реєстрація','Забули пароль?','Надіслати лист','Зберегти пароль','Пароль','Новий пароль','Вийти','Мої замовлення','Увійдіть, щоб переглянути свої замовлення.','Реєстрація та відновлення пароля тимчасово недоступні.','Замовлень після входу ще немає.','Перевірте пошту та перейдіть за посиланням у листі.','Пароль змінено. Увійдіть з новим паролем.','Перевірте дані або спробуйте пізніше.','Кабінет тимчасово недоступний.','Щонайменше 8 символів','Нове','Готується','Відправлено','Виконано','Скасовано','Повернено','Оплачено','Очікує оплати','Повернення','ТТН'],
 ru:['В магазин','Личный кабинет','Войти','Регистрация','Забыли пароль?','Отправить письмо','Сохранить пароль','Пароль','Новый пароль','Выйти','Мои заказы','Войдите, чтобы посмотреть свои заказы.','Регистрация и восстановление пароля временно недоступны.','Заказов после входа пока нет.','Проверьте почту и перейдите по ссылке из письма.','Пароль изменён. Войдите с новым паролем.','Проверьте данные или попробуйте позже.','Кабинет временно недоступен.','Не менее 8 символов','Новый','Готовится','Отправлен','Выполнен','Отменён','Возвращён','Оплачено','Ожидает оплаты','Возврат','ТТН'],
 en:['Back to shop','My account','Sign in','Register','Forgot password?','Send email','Save password','Password','New password','Sign out','My orders','Sign in to see your orders.','Registration and password recovery are temporarily unavailable.','No orders placed while signed in yet.','Check your inbox and follow the link in the email.','Password changed. Sign in with your new password.','Check your details or try again later.','Accounts are temporarily unavailable.','At least 8 characters','New','Processing','Shipped','Completed','Cancelled','Returned','Paid','Payment pending','Refund','Tracking']
}[lang];
const [shop,title,login,register,recover,send,save,pass,newPass,exit,historyTitle,intro,mailOff,empty,sent,changed,error,offline,hint,...states]=words;
document.documentElement.lang=lang;document.title=title+' — Kari-San';
$('#home').href=lang==='uk'?'/':'/'+lang+'/';$('#home span').textContent=shop;$('h1').textContent=title;logout.textContent=exit;
let hash=new URLSearchParams(location.hash.slice(1)).get('recovery'),mode='login',mail=false;
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const email=form.elements.email,password=form.elements.password;
function show(action){
 mode=action;password.value='';form.hidden=false;
 email.disabled=email.parentElement.hidden=mode==='reset';
 password.disabled=password.parentElement.hidden=mode==='recover';
 password.autocomplete=mode==='login'?'current-password':'new-password';
 password.placeholder=mode==='login'?'':hint;
 $('#password-label').textContent=mode==='reset'?newPass:pass;
 $('#submit-account').textContent=({login,register,recover:send,reset:save})[mode];
 status.textContent=mode==='login'?intro:({register,recover,reset:newPass})[mode];
 $('#mail-note').textContent=mail||mode==='reset'?'':mailOff;
 for(const b of form.querySelectorAll('[data-mode]')){
  const key=b.dataset.mode;b.textContent=({login,register,recover})[key];
  b.hidden=key===mode||key!=='login'&&(!mail||mode!=='login');
  b.onclick=()=>{hash=null;show(key)};
 }
}
async function api(path,options={}){
 const r=await fetch('/api/account/'+path,{...options,cache:'no-store'});
 if(!r.ok)throw Error();return r.json();
}
function line(parent,tag,value){
 const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;
}
function render(list){
 orders.replaceChildren();line(orders,'h2',historyTitle);
 if(!list.length)line(orders,'p',empty);
 const labels=['new','processing','shipped','completed','cancelled','returned','paid','pending','refunded'];
 const label=v=>states[labels.indexOf(v)]||v;
 for(const o of list){
  const card=line(orders,'article','');
  line(card,'small',new Date(o.created_at).toLocaleDateString(lang)+' · '+o.order_number);
  line(card,'strong',[label(o.status),label(o.payment_status),new Intl.NumberFormat(lang,{style:'currency',currency:'UAH'}).format(o.total)].join(' · '));
  for(const i of o.order_items||[])line(card,'p',[i.product_name,i.variant_name,'× '+i.quantity].filter(Boolean).join(' · '));
  line(card,'p',[o.carrier==='nova'?'Нова пошта':'Укрпошта',o.city,o.branch].join(' · '));
  if(o.tracking)line(card,'strong',states[9]+' '+o.tracking);
 }
}
async function start(){
 orders.replaceChildren();form.hidden=logout.hidden=true;status.textContent='…';
 try{
  const s=await api('session');mail=s.mail;
  if(!s.configured){status.textContent=offline;return}
  if(hash||!s.user){show(hash?'reset':'login');return}
  logout.hidden=false;status.textContent=s.user.email;render(await api('orders'));
 }catch{status.textContent=error}
}
form.onsubmit=async e=>{
 e.preventDefault();if(form.inert)return;form.inert=true;
 try{
  const result=await api('session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:mode,email:email.value,password:password.value,hash})});
  password.value='';
  if(mode==='reset'||result.confirmation){const message=mode==='reset'?changed:sent;hash=null;show('login');status.textContent=message;}
  else await start();
 }catch{status.textContent=error}finally{form.inert=false}
};
logout.onclick=async()=>{try{await api('session',{method:'DELETE'});form.reset();await start()}catch{status.textContent=error}};
window.addEventListener('pageshow',e=>{if(e.persisted)start()});
window.addEventListener('pagehide',()=>{orders.replaceChildren();status.textContent='';password.value=''});
start();
