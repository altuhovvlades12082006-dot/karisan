import test from 'node:test';import assert from 'node:assert/strict';
import {ukrBranches,verifyUkrSelection,ukrCities,ukrCityBranches} from '../integrations/ukrposhta.mjs';
const env={UKRPOSHTA_BEARER:'fixture-only'},row={ID:2700,POSTINDEX:'01001',CITY_UA:'Київ',PO_SHORT:'Київ 1',ADDRESS:'Тестова адреса',LOCK_CODE:'0',IS_NODISTRICT:'0',RESTRICTED_ACCESS:'0'};
const mock=entry=>async(url,options)=>{assert.equal(url,'https://www.ukrposhta.ua/address-classifier-ws/get_postoffices_by_postindex?pi=01001');assert.equal(options.headers.Authorization,'Bearer fixture-only');return Response.json({Entries:{Entry:entry}});};
test('Ukrposhta city search and branch-by-city work without buyer-entered postcode',async()=>{
 const cities=await ukrCities(env,'Київ',async(url)=>{assert.ok(url.includes('city_ua='));return Response.json({Entries:{Entry:{CITY_ID:'29713',REGION_ID:'286',DISTRICT_ID:'412',CITY_UA:'Київ',REGION_UA:'Київ'}}});});
 assert.equal(cities.cities[0].id,'29713');
 const branches=await ukrCityBranches(env,{cityId:'29713',regionId:'286'},async(url)=>{assert.ok(url.includes('city_id=29713'));return Response.json({Entries:{Entry:[{...row,CITY_ID:'29713',LATTITUDE:'50.45',LONGITUDE:'30.52'}, {...row,CITY_ID:'29713',IS_SECURITY:'1'}, {...row,CITY_ID:'999'}]}});});
 assert.equal(branches.length,1);assert.equal(branches[0].postcode,'01001');assert.deepEqual(branches[0].coordinates,{lat:50.45,lng:30.52});
});
test('invalid Ukrposhta city IDs and absent token fail closed',async()=>{
 const no=()=>{throw Error('must not fetch')};await assert.rejects(()=>ukrCityBranches(env,{cityId:'bad',regionId:'286'},no),/invalid_selection/);await assert.rejects(()=>ukrCities({},'Київ',no),/not_configured/);
});
test('Ukrposhta handles single-object and array replies, preserving ID and leading-zero postcode',async()=>{for(const entry of[row,[row]]){const list=await ukrBranches(env,'01001',mock(entry));assert.equal(list[0].id,'2700');assert.equal(list[0].postcode,'01001');assert.ok(!JSON.stringify(list).includes('fixture-only'));}});
test('closed, restricted, nondelivery and wrong-postcode offices are excluded',async()=>{const list=await ukrBranches(env,'01001',mock([{...row,LOCK_CODE:'65535'},{...row,IS_NODISTRICT:1},{...row,RESTRICTED_ACCESS:1},{...row,POSTINDEX:'02000'},row]));assert.equal(list.length,1);});
test('invalid postcode and absent credentials do not call upstream',async()=>{const no=()=>{throw Error('must not fetch');};await assert.rejects(()=>ukrBranches(env,'1001',no),/invalid_postcode/);await assert.rejects(()=>ukrBranches({},'01001',no),/not_configured/);});
test('server verifies office ID and saves canonical delivery data',async()=>{const d=await verifyUkrSelection(env,{branchId:'2700',postcode:'01001',city:'forged',branch:'forged'},mock(row));assert.equal(d.city,'Київ');assert.equal(d.branchId,'2700');assert.equal(d.verified,true);await assert.rejects(()=>verifyUkrSelection(env,{branchId:'999',postcode:'01001'},mock(row)));});
test('malformed and failed provider responses are sanitized',async()=>{await assert.rejects(()=>ukrBranches(env,'01001',async()=>Response.json({private:'fixture-only'})),e=>e.message==='carrier_unavailable');await assert.rejects(()=>ukrBranches(env,'01001',async()=>{throw Error('fixture-only');}),e=>e.message==='carrier_unavailable');});
test('Ukrposhta canonical city and office survive checkout and CRM without duplicate city',async()=>{
 const {prepareSupabaseOrder}=await import('../lib/supabase-checkout.mjs');
 const {mapOrder}=await import('../lib/supabase-crm.mjs');
 const payload=await prepareSupabaseOrder(env,{key:'a'.repeat(64),consent:true,customer:{name:'QA test',phone:'+380501234567'},delivery:{carrier:'ukr',city:'wrong',branch:'wrong',postcode:'01001',branchId:'2700'},payment:'cod',items:[{product:'p',variant:'v',qty:1,expectedAmount:100}]},mock({...row,POCITY_ID:'29713'}));
 const order=mapOrder({...payload,delivery_reference:{city_id:payload.city_id,branch_id:payload.branch_id}});
 const d=order.data.delivery;
 assert.deepEqual([d.city,d.cityRef,d.branch,d.branchId,d.postcode],['Київ','29713',row.ADDRESS,'2700','01001']);
});
test('incomplete office rows cannot be selected',async()=>{
 assert.deepEqual(await ukrBranches(env,'01001',mock([{...row,CITY_UA:null},{...row,ADDRESS:null,PO_SHORT:null}])),[]);
});
test('locker type is verified, a payment terminal is not a locker',async()=>{
 const locker={...row,TYPE_ACRONYM:'П-т'};
 const d={branchId:'2700',postcode:'01001',type:'postomat'};
 assert.equal((await verifyUkrSelection(env,d,mock(locker))).type,'postomat');
 await assert.rejects(verifyUkrSelection(env,d,mock({...row,POSTTERMINAL:'1'})),/змінилося/);
});
test('address search normalizes apostrophes, house numbers and whitespace',async()=>{
 const {cleanQuery,matchesAddress}=await import('../public/delivery-search.js');
 const point={address:"вул. Кам'янецька, 19а"};
 assert.equal(cleanQuery('  Кам’янецька   19 '),"Кам'янецька 19");
 assert.ok(matchesAddress(point,'19 камянецька'));
 assert.ok(!matchesAddress(point,'9'));
});
