import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preferPrimaryWithHedge} from '../server/providers/hedged-request.js';

test('fonte principal rápida evita a consulta alternativa',async()=>{
  let calls=0;
  const value=await preferPrimaryWithHedge(()=>Promise.resolve('brapi'),()=>{calls++;return 'yahoo'}, {delayMs:20});
  assert.equal(value,'brapi');
  await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(calls,0);
});
test('alternativa rápida libera a resposta sem esperar a fonte principal',async()=>{
  let check;
  const value=await preferPrimaryWithHedge(isSettled=>{check=isSettled;return new Promise(()=>{})},()=>Promise.resolve('yahoo'),{delayMs:5});
  assert.equal(value,'yahoo');
  assert.equal(check(),true);
});
test('falha da alternativa mantém a fonte principal e falha dupla é informada',async()=>{
  assert.equal(await preferPrimaryWithHedge(()=>new Promise(resolve=>setTimeout(()=>resolve('brapi'),15)),()=>Promise.reject(new Error('alternativa')),{delayMs:1}),'brapi');
  await assert.rejects(preferPrimaryWithHedge(()=>Promise.reject(new Error('principal')),()=>Promise.reject(new Error('alternativa'))),AggregateError);
});
