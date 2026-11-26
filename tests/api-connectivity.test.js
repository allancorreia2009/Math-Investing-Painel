import test from 'node:test';
import assert from 'node:assert/strict';
import {createHttpClient,providerFromUrl,parseRetryAfter} from '../server/providers/http-client.js';
import {normalizeBrapiHistory,normalizeAwesomeQuotes,normalizeAwesomeHistory} from '../server/providers/market-normalizers.js';
import {normalizeBrapiFinancials} from '../server/providers/brapi-financials.js';

const response=(status,data,headers={})=>({ok:status>=200&&status<300,status,headers:{get:key=>headers[key.toLowerCase()]||null},json:async()=>data,text:async()=>String(data)});

test('brapi histórico funciona com resultados v1 e v2 (data aninhado)',()=>{
  const points=[{date:1781233200,open:41.06,close:41.18,volume:34081000,adjustedClose:41.12}];
  for(const r of [{historicalDataPrice:points},{requestedSymbol:'PETR4',data:{historicalDataPrice:points}}]){
    const data=normalizeBrapiHistory({results:[r]},'PETR4');
    assert.equal(data.series.length,1);
    assert.equal(data.series[0].close,41.18);
    assert.equal(data.series[0].adjustedClose,41.12);
    assert.equal(data.sourceUrl,'https://brapi.dev/docs/acoes/historico');
  }
});
test('histórico brapi incompleto falha em vez de inventar preço',()=>{
  assert.throws(()=>normalizeBrapiHistory({results:[{data:{}}]},'BBAS3'),/indisponível/);
  assert.throws(()=>normalizeBrapiHistory({results:[{data:{historicalDataPrice:[{date:1781233200,close:null}]}}]},'BBAS3'),/sem datas/);
});
test('brapi fundamentos também normaliza resposta v2 aninhada',()=>{
  const p={results:[{data:{defaultKeyStatistics:{trailingPE:5.1},financialData:{returnOnEquity:0.18}}}]};
  const result=normalizeBrapiFinancials('PETR4',p);
  assert.equal(result.metrics.pe,5.1);assert.equal(result.metrics.roe,18);
});
test('AwesomeAPI representa cada par ausente como indisponível',()=>{
  const r=normalizeAwesomeQuotes({USDBRL:{bid:'5.12',pctChange:'-0.2',timestamp:'1795000000'}});
  assert.equal(r.length,3);assert.equal(r[0].price,5.12);
  assert.equal(r[1].price,null);assert.equal(r[1].source,'indisponível');
  assert.equal(r[2].price,null);
});
test('AwesomeAPI histórico ordena observações e ignora dados inválidos',()=>{
  const r=normalizeAwesomeHistory([{timestamp:'1795000100',bid:'5.2'},{timestamp:'1794990000',bid:'5.1'},{timestamp:'1794995000',bid:''}],'USD-BRL');
  assert.equal(r.series.length,2);assert.equal(r.series[0].close,5.1);
});
test('cliente HTTP retorna corpo da fonte válida e registra telemetria sem segredos',async()=>{
  const events=[];
  const client=createHttpClient({fetchImpl:async()=>response(200,{results:[]}),onEvent:e=>events.push(e)});
  assert.deepEqual(await client.request('https://brapi.dev/api/quote/PETR4',{headers:{Authorization:'Bearer segredo'}}),{results:[]});
  assert.equal(events[0].provider,'brapi');
  assert.equal(JSON.stringify(events).includes('segredo'),false);
});
test('HTTP 403 não é repetido e não vaza token na mensagem',async()=>{
  let calls=0;
  const client=createHttpClient({fetchImpl:async()=>{calls++;return response(403,{message:'token secreto'})}});
  await assert.rejects(client.request('https://economia.awesomeapi.com.br/json/last/USD-BRL?token=segredo'),err=>err.status===403&&!err.message.includes('segredo'));
  assert.equal(calls,1);
});
test('HTTP 429 bloqueia novas tentativas no cooldown informado',async()=>{
  let calls=0;
  const client=createHttpClient({fetchImpl:async()=>{calls++;return response(429,{}, {'retry-after':'40'})}});
  await assert.rejects(client.request('https://brapi.dev/api/quote/PETR4'),err=>err.status===429);
  await assert.rejects(client.request('https://brapi.dev/api/quote/VALE3'),err=>err.status===429);
  assert.equal(calls,1);
});
test('erro HTTP 503 transitório é repetido uma vez e recupera',async()=>{
  let calls=0;let sleeps=0;
  const client=createHttpClient({fetchImpl:async()=>{calls++;return calls===1?response(503,{}):response(200,{ok:true})},sleep:async()=>sleeps++});
  assert.equal((await client.request('https://api.bcb.gov.br/dados/serie/teste')).ok,true);
  assert.equal(calls,2);assert.equal(sleeps,1);
});
test('Retry-After e classificação por host válidos',()=>{
  assert.equal(parseRetryAfter('5'),5);
  assert.equal(parseRetryAfter('unknown'),null);
  assert.equal(providerFromUrl('https://api.stlouisfed.org/fred/series/observations'),'fred');
});
