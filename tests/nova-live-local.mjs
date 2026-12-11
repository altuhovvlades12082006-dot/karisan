// Read-only real carrier directory smoke check; no orders or shipments created.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:5173';
async function get(params){const r=await fetch(base+'/api/delivery?'+new URLSearchParams({carrier:'nova',...params}),{signal:AbortSignal.timeout(15000)});assert.equal(r.status,200,'Carrier directory unavailable');return r.json();}
const city=(await get({action:'cities',q:'Хмельницький'})).cities.find(c=>c.name==='Хмельницький');assert.ok(city);
for(const type of ['branch','postomat']){
 const result=await get({action:'branches',cityRef:city.id,type,q:type==='branch'?'1':''});assert.ok(result.branches.length>0,'Expected actual carrier points');
 assert.ok(result.branches.every(p=>p.type===type&&p.cityRef===city.id&&p.id&&p.label));
 assert.ok(result.branches.every(p=>!p.phone||/^\+?\d{6,15}$/.test(p.phone)));
 console.log(JSON.stringify({type,city:city.name,points:result.branches.length,firstAddress:result.branches[0].address||result.branches[0].label}));
}
console.log('PASS: real Nova city, distinct working branches/lockers and safe public contact fields. No order or shipment created.');
