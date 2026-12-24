// Server-only address classifier. No token or raw provider errors in responses.
import {deliveryCoordinates} from '../lib/delivery-coordinates.mjs';
const id=value=>/^\d{1,12}$/.test(String(value||''));
const text=value=>String(value||'').trim().slice(0,300);
async function ukrCall(env,method,params,fetcher){
 if(!env.UKRPOSHTA_BEARER)throw Error('not_configured');
 let body;try{const r=await fetcher('https://www.ukrposhta.ua/address-classifier-ws/'+method+'?'+new URLSearchParams(params),{headers:{Authorization:'Bearer '+env.UKRPOSHTA_BEARER,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();body=await r.json();}catch{throw Error('carrier_unavailable');}
 if(!body?.Entries||!Object.hasOwn(body.Entries,'Entry'))throw Error('carrier_unavailable');
 const rows=body.Entries.Entry;return Array.isArray(rows)?rows:rows?[rows]:[];
}
const available=b=>String(b.LOCK_CODE)==='0'&&String(b.IS_NODISTRICT??'0')==='0'&&String(b.RESTRICTED_ACCESS??'0')==='0'&&String(b.IS_SECURITY??'0')==='0'&&!!text(b.ADDRESS||b.PO_SHORT)&&!!text(b.CITY_UA||b.PDCITY_UA)&&id(b.ID)&&/^\d{5}$/.test(String(b.POSTINDEX||''));
// POSTTERMINAL describes card acceptance, not a locker.
const kind=b=>[b.POSTOFFICE_TYPE,b.TYPE_ACRONYM,b.TYPE_LONG,b.TYPE_SHORT,b.PO_SHORT].some(v=>/^(?:п[-‑]т|поштомат)(?:$|[ .№])/iu.test(text(v)))?'postomat':'branch';
const point=b=>({type:kind(b),id:String(b.ID),postcode:String(b.POSTINDEX),city:text(b.CITY_UA||b.PDCITY_UA),cityId:String(b.POCITY_ID||b.CITY_ID||''),label:[b.CITY_UA||b.PDCITY_UA,b.ADDRESS||b.PO_SHORT].filter(Boolean).map(text).join(' · '),address:text(b.ADDRESS),coordinates:deliveryCoordinates(b.LATTITUDE??b.LATITUDE,b.LONGITUDE),phone:/^\+?[\d\s()-]{6,30}$/.test(b.PHONE||'')?String(b.PHONE).replace(/[^\d+]/g,''):''});
export async function ukrCities(env,q,fetcher=fetch){
 if(typeof q!=='string'||q.trim().length<2||q.length>100)throw Error('invalid_query');
 const rows=await ukrCall(env,'get_city_by_region_id_and_district_id_and_city_ua',{city_ua:q.trim()},fetcher);
 return {cities:rows.filter(b=>id(b.CITY_ID)&&id(b.REGION_ID)).slice(0,100).map(b=>({id:String(b.CITY_ID),regionId:String(b.REGION_ID),districtId:id(b.DISTRICT_ID)?String(b.DISTRICT_ID):'',name:text(b.CITY_UA),label:[b.CITY_UA,b.REGION_UA,b.DISTRICT_UA].filter(Boolean).map(text).join(' · ')})),truncated:rows.length>100};
}
export async function ukrCityBranches(env,{cityId,regionId,districtId=''},fetcher=fetch){
 if(!id(cityId)||!id(regionId)||(districtId&&!id(districtId)))throw Error('invalid_selection');
 const params={city_id:String(cityId),region_id:String(regionId),...(districtId?{district_id:String(districtId)}:{})};
 const rows=await ukrCall(env,'get_postoffices_by_city_id',params,fetcher);
 return rows.filter(b=>available(b)&&String(b.CITY_ID)===String(cityId)).map(point);
}
export async function ukrBranches(env,postcode,fetcher=fetch){
  if(!/^\d{5}$/.test(postcode||''))throw Error('invalid_postcode');
  return (await ukrCall(env,'get_postoffices_by_postindex',{pi:postcode},fetcher)).filter(b=>available(b)&&String(b.POSTINDEX)===postcode).map(point);
}
export async function verifyUkrSelection(env,delivery,fetcher=fetch){
  if(!/^\d{1,12}$/.test(delivery.branchId||''))throw Error('Оберіть відділення Укрпошти зі списку');
  const match=(await ukrBranches(env,delivery.postcode,fetcher)).find(x=>x.id===delivery.branchId);
  if(!match||delivery.type&&delivery.type!==match.type)throw Error('Відділення Укрпошти змінилося. Оберіть його повторно');
  return {...delivery,type:match.type,cityRef:id(match.cityId)?match.cityId:null,city:match.city,branch:match.address||match.label,branchId:match.id,postcode:match.postcode,verified:true};
}
