import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchMarketBatches} from '../src/lib/market-batches.js';

test('consulta o catálogo em lotes progressivos sem perder falhas ou resultados',async()=>{
  const requests=[],updates=[];
  await fetchMarketBatches(['A','B','C','D','E'],async url=>{
    requests.push(url);
    if(requests.length===2)throw new Error('falha');
    const symbols=new URL(url,'http://localhost').searchParams.get('symbols').split(',');
    return {items:symbols.map(symbol=>({symbol,price:10}))};
  },new AbortController().signal,items=>updates.push(items),2);
  assert.equal(requests.length,3);
  assert.deepEqual(updates.flat().map(item=>item.symbol),['A','B','C','D','E']);
  assert.equal(updates[1][0].price,null);
  assert.equal(updates[2][0].price,10);
});

test('cancelamento interrompe os lotes seguintes',async()=>{
  const controller=new AbortController();
  let calls=0;
  await assert.rejects(fetchMarketBatches(['A','B'],async()=>{calls++;controller.abort();return {items:[]}},controller.signal,()=>{},1),{name:'AbortError'});
  assert.equal(calls,1);
});
