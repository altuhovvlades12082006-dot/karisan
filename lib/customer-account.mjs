import {supabaseClient,CommerceError} from './supabase-catalog.mjs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const accountReady=env=>env.CUSTOMER_ACCOUNTS_ENABLED==='true'&&!!env.SUPABASE_PUBLISHABLE_KEY&&env.CATALOG_BACKEND==='supabase';
export function customerCookie(url,token='',seconds=0){return 'ks_customer='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+Math.min(3600,Math.max(0,seconds))+(new URL(url).protocol==='https:'?'; Secure':'');}
function tokenFrom(request){const value=request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('ks_customer='))?.slice(12)||'';return /^[A-Za-z0-9_.-]{20,8192}$/.test(value)?value:'';}
export async function authCall(env,path,options={},fetcher=fetch){
 if(!accountReady(env))throw new CommerceError('Особистий кабінет ще налаштовується',503);
 const url=new URL(env.SUPABASE_URL||'');if(url.protocol!=='https:'||! /^[a-z0-9]+\.supabase\.co$/.test(url.hostname)||url.pathname!=='/'||url.username||url.password)throw Error('Auth configuration');
 const r=await fetcher(url.origin+'/auth/v1/'+path,{...options,redirect:'manual',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new CommerceError(r.status===429?'Забагато спроб. Спробуйте пізніше.':'Не вдалося виконати вхід. Перевірте пошту, пароль і підтвердження пошти.',r.status===429?429:401);
 return r.status===204?{}:r.json();
}
export async function customerIdentity(env,request,fetcher=fetch){
 const token=tokenFrom(request);if(!token)return null;
 // Provider errors fail closed: do not silently turn an authenticated order into a guest order.
 const user=await authCall(env,'user',{headers:{Authorization:'Bearer '+token}},fetcher);
 if(!uuid.test(user.id||'')||!user.email_confirmed_at||!user.email)throw new CommerceError('Підтвердіть електронну пошту',401);
 return {id:user.id,email:user.email};
}
export async function customerOrders(env,identity,fetcher=fetch){
 if(!identity||!uuid.test(identity.id))throw new CommerceError('Потрібен вхід',401);
 const q=new URLSearchParams({select:'id,order_number,total,status,payment_status,delivery_status,tracking,carrier,city,branch,created_at,order_items(product_name,variant_name,quantity,unit_price)', 'delivery_reference->>account_user_id':'eq.'+identity.id,is_test:'eq.false',order:'created_at.desc',limit:'100'});
 return (await supabaseClient(env,fetcher)('/rest/v1/orders?'+q)).json();
}

export async function resetCustomerPassword(env,hash,password,fetcher=fetch){
 if(typeof hash!=='string'||!/^([a-zA-Z0-9_-]{32,160})$/.test(hash)||typeof password!=='string'||password.length<8||password.length>128)
  throw new CommerceError('Перевірте посилання та пароль',400);
 const verified=await authCall(env,'verify',{method:'POST',body:JSON.stringify({type:'recovery',token_hash:hash})},fetcher);
 if(!verified.access_token||!verified.user?.email_confirmed_at)throw new CommerceError('Посилання недійсне',401);
 const headers={Authorization:'Bearer '+verified.access_token};
 try{await authCall(env,'user',{method:'PUT',headers,body:JSON.stringify({password})},fetcher);}
 finally{await authCall(env,'logout?scope=global',{method:'POST',headers},fetcher).catch(()=>{});}
}
export async function endCustomerSession(env,r){
 const token=tokenFrom(r);
 if(token)await authCall(env,'logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+token}}).catch(()=>{});
}
