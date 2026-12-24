export const cleanQuery=value=>value.trim().replace(/[’‘ʼ`]/g,"'").replace(/\s+/g,' ');
const tokens=s=>cleanQuery(s).toLowerCase().replace(/'/g,'').split(/[^\p{L}\d]+/u).filter(Boolean);
export function matchesAddress(point,query){
 const words=tokens([point.address,point.label,point.postcode].filter(Boolean).join(' '));
 return tokens(query).every(t=>words.some(w=>/^\d+$/.test(t)?w.match(/^\d+/)?.[0]===t:w.includes(t)));
}
// Keep the native complete list and route taps through the same change handler as map selections.
export function suggestions(select,lang){
 const list=document.createElement('div');list.className='pickup-hints';
 select.closest('label').before(list);
 function draw(){
  list.replaceChildren();
  if(select.value||select.closest('label').hidden)return;
  for(const option of Array.from(select.options).filter(o=>o.value).slice(0,4)){
   const button=document.createElement('button');button.type='button';
   button.textContent=option.text;button.lang='uk';
   button.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change'));select.focus({preventScroll:true});};
   list.append(button);
  }
 }
 select.addEventListener('change',draw);
 new MutationObserver(draw).observe(select,{childList:true});
 draw();
}
