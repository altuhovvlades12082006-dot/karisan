// Only reads may be replayed. A lost write response can mean the change already committed.
export async function adminRequest(url, options={}, send=fetch, pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
  const read=(options.method || 'GET').toUpperCase()==='GET';
  for(let attempt=0;;attempt++){
    options.signal?.throwIfAborted();
    try {
      const response=await send(url,{...options,signal:options.signal || AbortSignal.timeout(read?12000:60000)});
      if(!read || ![502,503,504].includes(response.status)) return response;
    } catch(error) {
      if(options.signal?.aborted || error.name==='AbortError') throw error;
      if(!read) throw Error('Зв’язок перервано. Перевірте результат перед повторною дією.');
    }
    if(attempt===2) throw Error('Не вдалося з’єднатися з сервером. Перевірте підключення та спробуйте ще раз.');
    await pause(attempt===0?500:1500);
  }
}
