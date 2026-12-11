// A response belongs to one checkout selection only; edits invalidate it.
export function deliveryRequestScope(){
 let generation=0,controller;
 return {
  cancel(){generation++;controller?.abort();},
  start(){this.cancel();controller=new AbortController();const current=generation;
   return {signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]),isCurrent:()=>current===generation};
  }
 };
}
