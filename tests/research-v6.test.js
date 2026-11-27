import test from 'node:test';
import assert from 'node:assert/strict';
import {RADAR_RULES,scoreRadar} from '../server/intelligence/radar-score.js';
import {compareFixedIncome} from '../server/intelligence/fixed-comparison.js';
import {symbolsForCvmRow,CVM_ISSUERS} from '../server/providers/cvm-issuers.js';
import {BRAZIL_STOCKS} from '../src/lib/market-catalog.js';
import {createYahooProvider} from '../server/providers/yahoo.js';

const good=Object.fromEntries(Object.values(RADAR_RULES).flatMap(p=>p.rules.map(r=>[r.key,r.good])));
good.payout=50;
const rate=(values,sector='Indústria')=>scoreRadar({sector,values,accountingUsable:true,quoteUsable:true});
test('notas dos 5 pilares e bloqueios independentes',()=>{
  assert.equal(rate(good).score,100);
  assert.equal(rate(good).verdict,'COMPRA');
  assert.equal(rate({...good,netDebtEbitda:4}).verdict,'NEUTRO');
  assert.equal(rate({...good,lossYears:3}).verdict,'EVITAR');
  assert.equal(rate({}).verdict,'SEM DADOS');
  assert.equal(rate(good,'Energia').pillars.find(p=>p.key==='dividends').percent,20);
});
test('bancos, seguradoras e commodities exigem dados próprios',()=>{
  assert.equal(rate(good,'Bancos').verdict,'SEM DADOS');
  assert.equal(rate({...good,basel:17,npl:2,efficiency:40,netDebtEbitda:9},'Bancos').verdict,'COMPRA');
  assert.equal(rate({...good,solvency:2,combinedRatio:92},'Seguros').verdict,'COMPRA');
  assert.equal(rate(good,'Mineração').verdict,'SEM DADOS');
  assert.match(rate({...good,cyclePe:7},'Mineração').risk,/pico do ciclo/);
});
test('CVM identifica BBAS3 por CNPJ e código e cobre o universo',()=>{
  assert.deepEqual(symbolsForCvmRow({CNPJ_CIA:'00.000.000/0001-91',CD_CVM:1023}),['BBAS3']);
  assert.deepEqual(symbolsForCvmRow({CNPJ_CIA:'00.000.000/0001-91',CD_CVM:44}),[]);
  assert.ok(BRAZIL_STOCKS.every(row=>CVM_ISSUERS[row.symbol]));
});
test('fallback Yahoo valida a moeda, o ticker e o fechamento',async()=>{
  const quote=await createYahooProvider(async()=>({chart:{result:[{meta:{
    symbol:'BBAS3.SA',currency:'BRL',regularMarketPrice:30,chartPreviousClose:29,regularMarketTime:1784000000
  }}]}})).quote('BBAS3');
  assert.equal(quote.price,30);
  await assert.rejects(createYahooProvider(async()=>({chart:{result:[{meta:{symbol:'VALE3.SA',currency:'USD'}}]}})).quote('VALE3'),/moeda/);
});
test('renda fixa ordena pelo líquido, respeita carência e projeta 20 anos',()=>{
  const input={product:'deb_incentivada',principal:1000,days:60,
    manualReferences:{cdiAnnual:12,selicAnnual:13,ipcaAnnual:4}};
  const short=compareFixedIncome(input,null);
  assert.equal(short.selected.totals.ir,0);
  assert.ok(short.selected.summary.realGain>0);
  assert.ok(short.ranking.every(row=>!['lci_cdi','lca_cdi'].includes(row.product)));
  assert.ok(short.ranking.every((row,i,rows)=>i===0||rows[i-1].netTotal>=row.netTotal));
  const long=compareFixedIncome({...input,product:'tesouro_ipca',longTerm:true},null);
  assert.deepEqual(long.evolution.map(row=>row.year),[1,5,10,20]);
  assert.ok(long.ranking.every(row=>['tesouro_ipca','tesouro_selic'].includes(row.product)));
  assert.deepEqual(compareFixedIncome({...input,liquidOnly:true},null).ranking.map(row=>row.product),['tesouro_selic']);
});


test('Yahoo calcula yield com eventos observados e deixa exercícios vazios sem valor',async()=>{
  const epoch=value=>Date.parse(value+'T15:00:00Z')/1000;
  const event=(date,amount)=>({date:epoch(date),amount});
  const provider=createYahooProvider(async url=>{
    assert.equal(new URL(url).searchParams.get('events'),'div');
    return {chart:{result:[{meta:{symbol:'BBAS3.SA',currency:'BRL',regularMarketPrice:20,regularMarketTime:epoch('2026-11-20')},
      timestamp:[epoch('2020-12-01'),epoch('2026-11-20')],
      events:{dividends:{a:event('2026-07-02',1),b:event('2024-07-02',0.5),c:event('2027-01-01',100)}}}]}};
  });
  const result=await provider.dividends('BBAS3');
  assert.equal(result.yield,5);
  assert.deepEqual(result.annual,[{year:2024,total:0.5,events:1}]);
  assert.equal(result.events.length,2);
});

test('Radar informa os campos setoriais obrigatórios e cobertura por pilar',()=>{
  const result=rate(good,'Bancos');
  assert.equal(result.verdict,'SEM DADOS');
  assert.deepEqual(result.requirements.sectorIndicators,['basel','npl','efficiency']);
  assert.equal(result.requirements.pillars.find(p=>p.key==='health').minimum,2);
});

test('ranking informa lucro e saldo bruto e líquido para o valor e prazo simulados',()=>{
  const principal=8400;
  const days=365;
  const input={product:'cdb_pre',principal,days,manualReferences:{cdiAnnual:12,selicAnnual:13,ipcaAnnual:4}};
  const result=compareFixedIncome(input,null);
  assert.equal(result.principal,principal);
  assert.equal(result.days,days);
  for(const row of result.ranking){
    assert.equal(Math.round((row.grossTotal-principal)*100)/100,row.grossGain);
    assert.equal(Math.round((row.netTotal-principal)*100)/100,row.netGain);
    assert.ok(row.grossGain>=row.netGain);
  }
  assert.ok(result.ranking.every((row,i,rows)=>i===0||rows[i-1].netGain>=row.netGain));
});

test('comparação sem produto selecionado detalha o cenário vencedor',()=>{
  const input={principal:1000,days:365,manualReferences:{cdiAnnual:13,selicAnnual:13,ipcaAnnual:4}};
  const result=compareFixedIncome(input,null);
  assert.ok(result.ranking.length>0);
  assert.equal(result.selected.product,result.ranking[0].product);
  assert.throws(()=>compareFixedIncome({...input,product:'invalido'},null),/Produto inválido/);
});
