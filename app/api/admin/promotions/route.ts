import {env} from 'cloudflare:workers';
import {guard,json,boundedBody} from '../../../../lib/store';
import {crmRPC} from '../../../../lib/supabase-crm.mjs';
import {usesSupabase,CatalogConflict,CommerceError} from '../../../../lib/supabase-catalog.mjs';
export async function POST(request:Request){
 const denied=await guard(request,true);if(denied)return denied;
 if(!usesSupabase(env))return json({error:'Акції потребують Supabase'},503);
 try{const p=JSON.parse(new TextDecoder().decode(await boundedBody(request,2000)));
  if(!/^[A-Za-z0-9_-]{1,60}$/.test(p.id)||!Number.isInteger(p.version)||p.version<1||!['start','stop'].includes(p.action)||p.action==='start'&&(!Number.isInteger(p.percent)||p.percent<1||p.percent>90))return json({error:'Перевірте товар та відсоток знижки'},400);
  return json(await crmRPC(env,'server_product_promotion',{payload:{id:p.id,version:p.version,action:p.action,percent:p.percent}}));
 }catch(e){return json({error:e instanceof CatalogConflict||e instanceof CommerceError?e.message:'Не вдалося змінити акцію. Перевірте міграцію 014.'},e instanceof CatalogConflict?409:e instanceof CommerceError?e.status:503);}
}
