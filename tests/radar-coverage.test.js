import test from 'node:test';
import assert from 'node:assert/strict';
import {createFundamentalService} from '../server/providers/analysis-data.js';

test('Radar separa indicadores disponíveis da brapi de demonstrativos CVM verificados',async()=>{
  const service=createFundamentalService({
    loadSnapshots:()=>[],
    getStock:async()=>({symbol:'PETR4',price:30,sector:'Petróleo'}),
    getFinancial:async()=>({metrics:{pe:5.2,ebitda:150_000_000,freeCashflow:70_000_000,roe:null},
      available:['pe','ebitda','freeCashflow'],source:'brapi · dados financeiros',sourceUrl:'https://brapi.dev/docs/acoes'}),
    remember:async(_key,_ttl,fn)=>fn()
  });
  const result=await service.get('PETR4');
  assert.equal(Object.keys(result.observations).length,3);
  assert.equal(result.confidenceQuality.availableCount,3);
  assert.equal(result.confidenceQuality.verifiedCount,0);
  assert.equal(result.confidenceQuality.informativeCount,3);
  assert.equal(result.confidenceQuality.coveragePercent,0);
  assert.equal(result.fundamental.sinal,'INCONCLUSIVO');
});
