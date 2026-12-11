// Repeatable read-only HTTP smoke check. No cookies, secrets or customer data.
const base=new URL(process.argv[2]||'http://127.0.0.1:5173');
if(base.username||base.password||base.search||base.hash||base.pathname!=='/'||!(base.protocol==='https:'||base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname)))throw Error('Use an HTTPS origin or local preview origin only');
const checks=[['Storefront','/',200],['Catalog','/api/catalog',200],['Robots','/robots.txt',200],['Sitemap','/sitemap.xml',200],['Protected catalog','/api/admin/products',401],['Protected CRM','/api/admin/crm',401],['Commerce configuration','/api/commerce',200]];
const results=await Promise.all(checks.map(async([name,path,expected])=>{
 try{
  const response=await fetch(new URL(path,base),{redirect:'manual',signal:AbortSignal.timeout(15000)});let ok=response.status===expected;
  if(ok&&path==='/api/catalog'){const products=await response.json();ok=Array.isArray(products)&&products.length>0;}
  if(ok&&path==='/api/commerce'){const config=await response.json();ok=typeof config.orders==='boolean'&&typeof config.delivery?.nova==='boolean'&&typeof config.delivery?.ukr==='boolean';}
  return {name,status:ok?'PASS':'FAIL',http:response.status,expected};
 }catch{return {name,status:'FAIL',reason:'unreachable_or_invalid_response'};}
}));
console.log(JSON.stringify({checkedAt:new Date().toISOString(),origin:base.origin,readOnly:true,results},null,2));
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
