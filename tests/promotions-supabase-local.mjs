// Explicit, real database check. Only a new archived QA product is modified.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {supabaseClient,saveSupabaseProduct,supabaseProducts} from '../lib/supabase-catalog.mjs';
import {crmRPC} from '../lib/supabase-crm.mjs';
if(!process.argv.includes('--run-supabase'))throw Error('Explicit --run-supabase required');
const env=Object.fromEntries(readFileSync(new URL('../.dev.vars',import.meta.url),'utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>{const i=l.indexOf('=');return[l.slice(0,i),l.slice(i+1).trim().replace(/^"|"$/g,'')];}));
const id='qa-promo-'+crypto.randomUUID(),vid='qa-v-'+crypto.randomUUID(),call=supabaseClient(env),read=async()=>{const r=await(await call('/rest/v1/products?id=eq.'+id+'&select=*,product_variants(*)')).json();return r[0];};let created=false;
try{
 const source=structuredClone((await supabaseProducts(env,true))[0].product);Object.assign(source,{id,uk:'QA promotion archive',ru:'QA promotion archive',en:'QA promotion archive',promotion:null,price:23.45,variants:[{id:vid,uk:'QA',ru:'QA',en:'QA',sku:'QA',price:23.45,stock:0,pillowSizes:[]}]});
 await saveSupabaseProduct(env,{product:source,version:0,archived:true});created=true;
 await call('/rest/v1/products?id=eq.'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"is_test":true}'});
 await crmRPC(env,'server_product_promotion',{payload:{id,version:1,action:'start',percent:10}});
 let row=await read();assert.equal(Number(row.product_variants[0].price),21.11);assert.equal(Number(row.base_price),21.11);assert.equal(row.promotion.percent,10);assert.equal(row.product_variants[0].stock,0);assert.equal(row.is_active,false);
 await assert.rejects(()=>crmRPC(env,'server_product_promotion',{payload:{id,version:1,action:'stop'}}));
 await assert.rejects(()=>crmRPC(env,'server_product_promotion',{payload:{id,version:2,action:'start',percent:10}}));
 await assert.rejects(()=>saveSupabaseProduct(env,{product:source,version:2,archived:true}),/Спочатку вимкніть/);
 source.variants[0].price=21.11;source.price=21.11;const saved=await saveSupabaseProduct(env,{product:source,version:2,archived:true});assert.equal(saved.product.promotion.percent,10);
 await crmRPC(env,'server_product_promotion',{payload:{id,version:3,action:'stop'}});row=await read();assert.equal(Number(row.product_variants[0].price),23.45);assert.equal(row.promotion,null);
 assert.equal((await fetch('http://127.0.0.1:5173/api/admin/promotions',{method:'POST',headers:{origin:'http://127.0.0.1:5173','Content-Type':'application/json'},body:'{}'})).status,401);
 console.log('PASS real Supabase: discount rounding, original price restoration, unchanged stock, stale/double actions rejected, promotional price edits blocked, non-price save preserves promotion, anonymous API denied.');
}finally{if(created){const row=await read();if(row.promotion)await crmRPC(env,'server_product_promotion',{payload:{id,version:row.version,action:'stop'}});await call('/rest/v1/products?id=eq.'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"is_test":true,"is_active":false}'});console.log('QA retained archived and excluded from shop.');}}
