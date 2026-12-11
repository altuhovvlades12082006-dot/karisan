// Local Leaflet assets; map tiles are requested only after an explicit map click.
let leafletPromise;
function leaflet(){
 if(window.L)return Promise.resolve(window.L);
 if(!leafletPromise){leafletPromise=new Promise((resolve,reject)=>{
  if(!document.querySelector('[data-leaflet-css]')){const css=document.createElement('link');css.rel='stylesheet';css.href='/vendor/leaflet/leaflet.css';css.dataset.leafletCss='';document.head.append(css);}
  const script=document.createElement('script');script.src='/vendor/leaflet/leaflet.js';script.onload=()=>window.L?resolve(window.L):reject(Error());script.onerror=reject;document.head.append(script);
 }).catch(error=>{leafletPromise=null;throw error;});}
 return leafletPromise;
}
const copy={uk:{map:'Вибрати на карті',close:'Закрити карту',choose:'Вибрати це відділення',help:'Натисніть точку на карті або виберіть адресу зі списку. Показані завантажені точки; для інших скористайтеся пошуком або «Завантажити ще».',none:'Координати цих точок недоступні. Скористайтеся списком адрес.',error:'Карту не вдалося завантажити. Ви можете вибрати адресу зі списку.'},ru:{map:'Выбрать на карте',close:'Закрыть карту',choose:'Выбрать эту точку',help:'Нажмите точку на карте или выберите адрес из списка. Показаны загруженные точки; для других используйте поиск или «Загрузить ещё».',none:'Координаты этих точек недоступны. Используйте список адресов.',error:'Карта не загрузилась. Вы можете выбрать адрес из списка.'},en:{map:'Choose on map',close:'Close map',choose:'Choose this location',help:'Select a map marker or an address from the list. Only loaded points are shown; search or load more for other locations.',none:'Coordinates are unavailable. Use the address list.',error:'The map could not load. Use the address list instead.'}};
export function mountPointMap(parent,{lang,onSelect}){
 const c=copy[lang]||copy.uk,wrapper=document.createElement('div'),button=document.createElement('button'),panel=document.createElement('div'),canvas=document.createElement('div'),note=document.createElement('p');
 wrapper.className='delivery-map';button.type='button';button.className='checkout-secondary';button.textContent=c.map;button.disabled=true;button.setAttribute('aria-expanded','false');
 panel.hidden=true;canvas.className='delivery-map-canvas';canvas.setAttribute('aria-label',c.map);note.className='checkout-help';panel.append(canvas,note);wrapper.append(button,panel);parent.append(wrapper);
 let points=[],map,layer,markers=new Map(),generation=0;
 function render(L){
  layer.clearLayers();markers.clear();const visible=points.filter(p=>p.coordinates);
  for(const point of visible){const popup=document.createElement('div'),address=document.createElement('p'),select=document.createElement('button');address.textContent=point.label;select.type='button';select.textContent=c.choose;select.className='checkout-secondary';select.onclick=()=>{onSelect(point);map.closePopup();};popup.append(address,select);
   const marker=L.circleMarker([point.coordinates.lat,point.coordinates.lng],{radius:9,color:'#5b4667',fillColor:'#a58ab5',fillOpacity:0.9,weight:2}).bindPopup(popup);marker.on('add',()=>{const element=marker.getElement();if(element){element.setAttribute('role','button');element.setAttribute('tabindex','0');element.setAttribute('aria-label',point.address||point.label);element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();marker.openPopup();}});}});layer.addLayer(marker);markers.set(point.id,marker);
  }
  if(visible.length)map.fitBounds(visible.map(p=>[p.coordinates.lat,p.coordinates.lng]),{padding:[24,24],maxZoom:15});
  note.textContent=visible.length?c.help:c.none;
 }
 button.onclick=async()=>{
  if(!panel.hidden){panel.hidden=true;button.textContent=c.map;button.setAttribute('aria-expanded','false');return;}
  const token=++generation;panel.hidden=false;button.textContent=c.close;button.setAttribute('aria-expanded','true');note.textContent=c.help;
  try{const L=await leaflet();if(token!==generation||!wrapper.isConnected)return;if(!map){map=L.map(canvas,{scrollWheelZoom:false}).setView([49,31],6);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);layer=L.layerGroup().addTo(map);}map.invalidateSize();render(L);}catch{if(token===generation)note.textContent=c.error;}
 };
 return {
  setPoints(next){points=next.filter(p=>p&&p.id);button.disabled=!points.length;if(!points.length){generation++;panel.hidden=true;button.textContent=c.map;button.setAttribute('aria-expanded','false');if(layer)layer.clearLayers();}else if(map&&!panel.hidden)render(window.L);},
  select(id){for(const [key,marker]of markers)marker.setStyle({color:key===id?'#35233e':'#5b4667',radius:key===id?12:9});}
 };
}
