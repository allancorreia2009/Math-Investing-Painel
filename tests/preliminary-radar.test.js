import test from 'node:test';
import assert from 'node:assert/strict';
import {assessPreliminary} from '../server/intelligence/preliminary.js';
import {createFundamentalService} from '../server/providers/analysis-data.js';
const obs=metrics=>Object.fromEntries(Object.keys(metrics).map(key=>[key,{source:'brapi · dados financeiros',value:metrics[key]}]));
const q={symbol:'PETR4',price:30,asOf:'2026-11-19',sector:'Petróleo'};

test('sem cotação nem dados não inventa recomendação',()=>{
  const result=assessPreliminary({symbol:'PETR4'});
  assert.equal(result.status,'INSUFICIENTE');
  assert.equal(result.sufficient,false);
  assert.ok(result.missing.includes('P/L atual'));
});
test('PE isolado nunca libera triagem de compra',()=>{
  const metrics={pe:3.96};
  assert.equal(assessPreliminary({symbol:'PETR4',sector:'Petróleo',quote:q,metrics,observations:obs(metrics)}).status,'INSUFICIENTE');
});
test('três dimensões de evidência podem indicar potencial para estudo, mas não compra auditada',()=>{
  const metrics={pe:5,roe:20,operatingMargin:25,freeCashflow:10000000};
  const result=assessPreliminary({symbol:'PETR4',sector:'Petróleo',quote:q,metrics,observations:obs(metrics)});
  assert.equal(result.status,'POTENCIAL');
  assert.equal(result.sufficient,true);
  assert.equal(result.confidence,'baixa');
  assert.match(result.limitations.join(' '),/não é cálculo de preço justo/i);
});
test('cotação datada de muito tempo não libera oportunidade preliminar',()=>{
  const metrics={pe:5,roe:24,operatingMargin:30,freeCashflow:200000};
  const result=assessPreliminary({symbol:'PETR4',sector:'Petróleo',quote:{price:30,asOf:'2025-01-01'},metrics,observations:obs(metrics)});
  assert.equal(result.status,'INSUFICIENTE');
  assert.ok(result.missing.some(x=>x.includes('cotação com data')));
});
test('preço de compra não favorecido quando há prejuízo e caixa negativo',()=>{
  const metrics={pe:-4,roe:-12,operatingMargin:-15,freeCashflow:-5000000};
  assert.equal(assessPreliminary({symbol:'VALE3',sector:'Mineração',quote:{...q,symbol:'VALE3'},metrics,observations:obs(metrics)}).status,'CAUTELA');
});
test('banco sem Basileia e NPL não recebe indicação de compra mesmo com P/L e ROE bons',()=>{
  const metrics={pe:4,pb:.8,roe:20};
  const result=assessPreliminary({symbol:'BBAS3',sector:'Bancos',quote:{...q,symbol:'BBAS3'},metrics,observations:obs(metrics)});
  assert.equal(result.status,'INSUFICIENTE');
  assert.ok(result.missing.includes('Índice de Basileia'));
});
test('métricas numéricas sem fonte identificada não entram na triagem',()=>{
  const metrics={pe:4,roe:25,operatingMargin:30,freeCashflow:10000000};
  assert.equal(assessPreliminary({symbol:'PETR4',sector:'Petróleo',quote:q,metrics}).status,'INSUFICIENTE');
});
test('serviço inclui triagem com métricas brapi, mantendo sinal verificado inconclusivo',async()=>{
  const metrics={pe:5,roe:25,operatingMargin:28,freeCashflow:10000000};
  const service=createFundamentalService({
    loadSnapshots:()=>[],
    getStock:async()=>q,
    getFinancial:async()=>({metrics,available:Object.keys(metrics),source:'brapi · dados financeiros',sourceUrl:'https://brapi.dev/docs/acoes'}),
    remember:async(_key,_ttl,fn)=>fn()
  });
  const result=await service.get('PETR4');
  assert.equal(result.preliminary.status,'POTENCIAL');
  assert.equal(result.fundamental.sinal,'INCONCLUSIVO');
  assert.equal(result.confidenceQuality.verifiedCount,0);
});
