import test from 'node:test';
import assert from 'node:assert/strict';
import {adminRequest} from '../public/admin-request.js';
const skip=async()=>{};
test('admin reads recover after network and gateway errors',async()=>{
 let n=0;
 const r=await adminRequest('/session',{},async()=>{if(++n===1)throw TypeError();return {status:n===2?502:200}},skip);
 assert.equal(r.status,200);assert.equal(n,3);
});
test('failed writes and authentication errors are never replayed',async()=>{
 for(const method of ['POST','PATCH','DELETE','PUT']){
  let n=0;
  await assert.rejects(adminRequest('/',{method},async()=>{n++;throw TypeError()},skip),/Перевірте результат/);
  assert.equal(n,1);
 }
 let n=0;
 assert.equal((await adminRequest('/',{},async()=>{n++;return {status:401}},skip)).status,401);
 assert.equal(n,1);
});
test('admin reads stop after three attempts',async()=>{
 let n=0;
 await assert.rejects(adminRequest('/',{},async()=>{n++;return {status:503}},skip),/сервером/);
 assert.equal(n,3);
});
