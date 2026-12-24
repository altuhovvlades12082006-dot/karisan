import {env} from 'cloudflare:workers';
import {json,sameOrigin,boundedBody,db} from '../../../../lib/store';
import {digest} from '../../../../lib/password-auth.mjs';
import {resetCustomerPassword,endCustomerSession,accountReady,authCall,customerCookie,customerIdentity} from '../../../../lib/customer-account.mjs';
import {CommerceError} from '../../../../lib/supabase-catalog.mjs';
export async function GET(r:Request){try{return json({configured:accountReady(env),mail:env.CUSTOMER_MAIL_ENABLED==='true',user:await customerIdentity(env,r)});}catch{return json({configured:accountReady(env),mail:env.CUSTOMER_MAIL_ENABLED==='true',user:null});}}
export async function POST(r:Request){
 if(!sameOrigin(r))return json({error:'Неприпустиме джерело запиту'},403);
 if(!accountReady(env))return json({error:'Особистий кабінет ще налаштовується'},503);
 try{
 const window=Math.floor(Date.now()/900000),key='customer:'+await digest((r.headers.get('cf-connecting-ip')||'local')+':'+window);
 const attempt=await db().prepare('INSERT INTO login_attempts (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(key,(window+1)*900000).first<{count:number}>();
 if(!attempt||attempt.count>10)return json({error:'Забагато спроб. Спробуйте через 15 хвилин.'},429);
 const body=JSON.parse(new TextDecoder().decode(await boundedBody(r,3000))),email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 if(body.action==='reset'){
  await resetCustomerPassword(env,body.hash,body.password);
  return Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':customerCookie(r.url)}});
 }
 if(body.action==='recover'||body.action==='register'){
  if(env.CUSTOMER_MAIL_ENABLED!=='true')return json({error:'Надсилання листів ще не підключено'},503);
  if(body.action==='recover'){
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return json({error:'Перевірте пошту'},400);
   await authCall(env,'recover',{method:'POST',body:JSON.stringify({email})});
   return json({confirmation:true});
  }
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof body.password!=='string'||body.password.length<8||body.password.length>128||!['login','register'].includes(body.action))return json({error:'Перевірте пошту та пароль (8–128 символів)'},400);
 if(body.action==='register'){await authCall(env,'signup',{method:'POST',body:JSON.stringify({email,password:body.password})});return json({confirmation:true});}
 const data=await authCall(env,'token?grant_type=password',{method:'POST',body:JSON.stringify({email,password:body.password})});
 if(!data.user?.email_confirmed_at||!data.access_token||!Number.isFinite(data.expires_in))return json({error:'Підтвердіть електронну пошту'},401);
 return Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':customerCookie(r.url,data.access_token,data.expires_in)}});
 }catch(e){return json({error:e instanceof CommerceError?e.message:'Сервіс тимчасово недоступний'},e instanceof CommerceError?e.status:503);}
}
export async function DELETE(r:Request){
 if(!sameOrigin(r))return json({error:'Неприпустиме джерело запиту'},403);
 await endCustomerSession(env,r);
 return Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':customerCookie(r.url)}});
}
