import test from 'node:test';import assert from 'node:assert/strict';
import {deliveryCoordinates} from '../lib/delivery-coordinates.mjs';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
test('carrier coordinates preserve real numeric values, never invent a location',()=>{
 assert.deepEqual(deliveryCoordinates('49.42','26.98'),{lat:49.42,lng:26.98});
 for(const pair of [[null,12],['',12],[0,0],[91,30],[50,181],['bad',30]])assert.equal(deliveryCoordinates(...pair),null);
});
test('map library bytes match the pinned official Leaflet distribution',()=>{
 const hashes={'leaflet.js':'20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=','leaflet.css':'p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='};
 for(const [name,hash]of Object.entries(hashes))assert.equal(createHash('sha256').update(readFileSync(new URL('../public/vendor/leaflet/'+name,import.meta.url))).digest('base64'),hash);
});
test('map uses explicit lazy opening, carrier-only markers and visible attribution',()=>{
 const source=readFileSync(new URL('../public/point-map.js',import.meta.url),'utf8');
 assert.ok(source.includes('button.onclick=async'));assert.ok(source.includes('await leaflet()'));assert.ok(source.includes('OpenStreetMap'));
 assert.ok(!source.includes('navigator.geolocation'));assert.ok(source.includes('if(!wrapper.isConnected')||source.includes('!wrapper.isConnected'));
});
