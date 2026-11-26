import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeBrapiFinancials} from '../server/providers/brapi-financials.js';
import {normalizeFred,createFredProvider} from '../server/providers/fred.js';
import {createCvmAccumulator,symbolsForIssuer,pickLatestCvm} from '../server/providers/cvm-model.js';
import {createFundamentalService} from '../server/providers/analysis-data.js';
test('brapi não inventa índices bancários nem datas de publicação',()=>{
 const r=normalizeBrapiFinancials('BBAS3',{results:[{defaultKeyStatistics:{trailingPE:6.5,priceToBook:1.1},financialData:{returnOnEquity:0.18}}]});
 assert.equal(r.metrics.pe,6.5);assert.equal(r.metrics.roe,18);assert.equal(r.metrics.basel,null);assert.equal(r.asOf,null);
});
test('brapi sem módulos permanece incompleta',()=>{
 const r=normalizeBrapiFinancials('PETR4',{results:[{}]});assert.equal(r.available.length,0);
});
test('FRED diferencia referência histórica e variação da série',()=>{
 const r=normalizeFred('^GSPC','SP500',{observations:[{date:'2026-11-17',value:'6900'},{date:'2026-11-16',value:'6800'}]});
 assert.equal(r.price,6900);assert.equal(r.changePercent,100*(6900/6800-1));assert.equal(r.delayed,true);
});
test('FRED não consulta sem API key',async()=>{
 const f=createFredProvider({key:'',request:()=>{throw new Error('não deveria chamar')}});
 await assert.rejects(f.get('^GSPC'),/FRED_API_KEY/);
});
test('CVM usa razão social exata, não nome parecido',()=>{
 assert.deepEqual(symbolsForIssuer('BANCO DO BRASIL S.A.'),['BBAS3']);
 assert.deepEqual(symbolsForIssuer('BANCO DO BRASIL SEGURIDADE S.A.'),[]);
});
test('CVM respeita a última versão, escala e data de recebimento',()=>{
 const a=createCvmAccumulator({documentType:'DFP'});
 const base={CNPJ_CIA:'00.000.000/0001-91',DENOM_CIA:'BANCO DO BRASIL S.A.',DT_REFER:'2025-12-31',
    VERSAO:'1',ORDEM_EXERC:'ÚLTIMO',ESCALA_MOEDA:'MIL'};
 a.ingestMeta({...base,DT_RECEB:'2026-02-20'});
 a.ingest({...base,CD_CONTA:'3.11.01',VL_CONTA:'1200'},'DRE_con');
 a.ingest({...base,CD_CONTA:'3.11.01',VL_CONTA:'1500',VERSAO:'2'},'DRE_con');
 a.ingest({...base,CD_CONTA:'2.03',VL_CONTA:'30000'},'BPP_con');
 const snap=a.summarize();const r=pickLatestCvm(snap,'BBAS3');
 assert.equal(r.netIncome,1500000);assert.equal(r.equity,30000000);assert.equal(r.roe,5);assert.equal(r.publicationDate,'2026-02-20');
});
test('serviço agregado não recomenda compra com apenas CVM e cotação',async()=>{
 const service=createFundamentalService({
    loadSnapshots:()=>[],
   getStock:async()=>({symbol:'PETR4',price:25,sector:'Petróleo'}),
   getFinancial:async()=>({metrics:{pe:4,roe:22},available:['pe','roe'],source:'brapi',sourceUrl:'https://brapi.dev/docs/acoes'}),
   remember:async(_key,_ttl,fn)=>fn()
 });
 const r=await service.get('PETR4');assert.equal(r.fundamental.sinal,'INCONCLUSIVO');assert.equal(r.metrics.pe,4);
});
test('FRED histórico usa endpoint documentado e descarta observações sem valor',async()=>{
  const requests=[];
  const fred=createFredProvider({key:'fake-for-tests',request:async url=>{
    requests.push(url);return {observations:[{date:'2026-11-17',value:'6900'},{date:'2026-11-16',value:'.'},{date:'2026-11-13',value:'6800'}]};
  }});
  const history=await fred.history('^GSPC','1mo');
  assert.equal(history.series.length,2);assert.equal(history.series[0].close,6800);
  assert.match(requests[0],/series_id=SP500/);assert.match(requests[0],/file_type=json/);
});


test('CVM também respeita a escala de bilhão em demonstrativos',()=>{
  const accumulator=createCvmAccumulator({documentType:'DFP'});
  const base={CNPJ_CIA:'00.000.000/0001-91',DENOM_CIA:'BANCO DO BRASIL S.A.',DT_REFER:'2025-12-31',
    VERSAO:'1',ORDEM_EXERC:'ÚLTIMO',ESCALA_MOEDA:'BILHÃO'};
  accumulator.ingestMeta({...base,DT_RECEB:'2026-02-20'});
  accumulator.ingest({...base,CD_CONTA:'2.03',VL_CONTA:'25'},'BPP_con');
  const record=pickLatestCvm(accumulator.summarize(),'BBAS3');
  assert.equal(record.equity,25_000_000_000);
});

test('Radar avisa quando módulos brapi vieram vazios',async()=>{
  const service=createFundamentalService({
    loadSnapshots:()=>[],
    getStock:async()=>({symbol:'BBAS3',price:20,sector:'Bancos'}),
    getFinancial:async()=>({metrics:{pe:null,pb:null,basel:null},available:[],source:'brapi'}),
    remember:async(_key,_ttl,fn)=>fn()
  });
  const r=await service.get('BBAS3');
  assert.equal(r.financialApi.status,'sem cobertura');
  assert.match(r.financialApi.reason,/módulos fundamentalistas/);
  assert.equal(r.fundamental.sinal,'INCONCLUSIVO');
});

test('bancos usam a descrição do patrimônio e do lucro mesmo quando o código contábil muda',()=>{
  const accumulator=createCvmAccumulator();
  const base={CNPJ_CIA:'00.000.000/0001-91',DT_REFER:'2025-12-31',ESCALA_MOEDA:'MIL',ORDEM_EXERC:'ÚLTIMO'};
  accumulator.ingest({...base,CD_CONTA:'2.08',DS_CONTA:'Patrimônio Líquido Consolidado',VL_CONTA:'1000'},'BPP_con');
  accumulator.ingest({...base,CD_CONTA:'2.03',DS_CONTA:'Provisões',VL_CONTA:'10'},'BPP_con');
  accumulator.ingest({...base,CD_CONTA:'3.09',DS_CONTA:'Lucro/Prejuízo Consolidado do Período',VL_CONTA:'120'},'DRE_con');
  const r=pickLatestCvm(accumulator.summarize(),'BBAS3');
  assert.equal(r.equity,1e6);assert.equal(r.netIncome,120000);assert.equal(r.roe,12);
});
