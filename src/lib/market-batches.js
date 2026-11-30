// Process batches sequentially to avoid sending the entire catalogue at once.
export async function fetchMarketBatches(symbols, get, signal, onBatch, batchSize=8) {
  const unique=[...new Set(symbols)];
  for(let start=0;start<unique.length;start+=batchSize){
    if(signal?.aborted)throw new DOMException('Consulta cancelada','AbortError');
    const batch=unique.slice(start,start+batchSize);
    try{
      const response=await get(`/api/quotes?symbols=${encodeURIComponent(batch.join(','))}`,signal);
      if(signal?.aborted)throw new DOMException('Consulta cancelada','AbortError');
      const received=new Map((response.items||[]).map(item=>[item.symbol,item]));
      onBatch(batch.map(symbol=>received.get(symbol)||{symbol,price:null,error:'Cotação não retornada pela fonte.'}));
    }catch(error){
      if(signal?.aborted||error.name==='AbortError')throw error;
      onBatch(batch.map(symbol=>({symbol,price:null,error:'Não foi possível consultar a cotação.'})));
    }
  }
}
