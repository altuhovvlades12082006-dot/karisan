import test from 'node:test';import assert from 'node:assert/strict';
import {deliveryRequestScope} from '../public/delivery-request.js';
test('changing delivery selection invalidates and aborts its pending lookup',()=>{
 const scope=deliveryRequestScope(),request=scope.start();assert.equal(request.isCurrent(),true);scope.cancel();assert.equal(request.signal.aborted,true);assert.equal(request.isCurrent(),false);
});
test('only latest lookup can update UI even when an older response arrives later',async()=>{
 const scope=deliveryRequestScope(),old=scope.start(),latest=scope.start();await Promise.resolve();
 assert.equal(old.isCurrent(),false);assert.equal(old.signal.aborted,true);assert.equal(latest.isCurrent(),true);assert.equal(latest.signal.aborted,false);scope.cancel();
});
test('independent checkout forms cannot cancel each others delivery requests',()=>{
 const a=deliveryRequestScope(),b=deliveryRequestScope(),first=a.start(),second=b.start();a.cancel();assert.equal(first.isCurrent(),false);assert.equal(second.isCurrent(),true);b.cancel();
});
