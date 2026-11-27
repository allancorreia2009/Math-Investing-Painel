import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchPortfolioQuotes} from '../src/lib/portfolio-quotes.js';

test('consulta toda a carteira em lotes de até 12 ativos, sem duplicatas',async()=>{
  const symbols=Array.from({length:25},(_,i)=>`TEST${i}`);
  const calls=[];
  const result=await fetchPortfolioQuotes([...symbols,symbols[0]],async url=>{
    const batch=new URL(url,'http://localhost').searchParams.get('symbols').split(',');
    calls.push(batch);
    return {items:batch.map(symbol=>({symbol,price:10}))};
  });
  assert.deepEqual(calls.map(batch=>batch.length),[12,12,1]);
  assert.deepEqual(result.items.map(item=>item.symbol),symbols);
  assert.equal(result.failedBatches,0);
});

test('preserva os lotes disponíveis e informa falha parcial',async()=>{
  const symbols=Array.from({length:13},(_,i)=>`TEST${i}`);
  const result=await fetchPortfolioQuotes(symbols,async url=>{
    const batch=new URL(url,'http://localhost').searchParams.get('symbols').split(',');
    if(batch.length===1)throw new Error('indisponível');
    return {items:batch.map(symbol=>({symbol}))};
  });
  assert.equal(result.items.length,12);
  assert.equal(result.failedBatches,1);
});
