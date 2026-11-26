import test from 'node:test';
import assert from 'node:assert/strict';
import {buildForecast,businessDates,parseDay,cleanDailySeries} from '../server/intelligence/forecast.js';
import {parseForecastQuestion} from '../src/lib/forecast-question.js';
const NOW=new Date('2026-11-18T12:00:00Z');
function makeHistory(n=250){
  const days=[];let value=100;
  let day=new Date('2025-11-18T12:00:00Z');
  while(days.length<n){
    const weekday=day.getUTCDay();
    if(weekday>0&&weekday<6){
      const change=0.007*Math.sin(days.length*.37)+0.003*Math.cos(days.length*.19);
      value*=Math.exp(change);
      days.push({time:day.toISOString(),close:value,adjustedClose:value});
    }
    day.setUTCDate(day.getUTCDate()+1);
  }
  return days;
}
function recentHistory(){
  const hist=makeHistory(260);
  // align last observation with yesterday, preserving price evolution.
  const offset=new Date('2026-11-17T12:00:00Z').getTime()-new Date(hist.at(-1).time).getTime();
  return hist.map(v=>({...v,time:new Date(new Date(v.time).getTime()+offset).toISOString()}));
}
const params={symbol:'^BVSP',source:'brapi',targetDate:'2027-02-16',now:NOW};
test('data valida reconhece calendario; rejeita 31 de fevereiro',()=>{
  assert.equal(parseDay('2027-02-31'),null);
  assert.ok(parseDay('2027-02-28'));
  assert.equal(parseDay('02/28/2027'),null);
});
test('calendário futuro ignora fins de semana',()=>{
  assert.deepEqual(businessDates('2026-11-20','2026-11-24'),['2026-11-23','2026-11-24']);
});
test('serie diária remove duplicados, preços não positivos e entradas futuras',()=>{
  const input=[{time:'2026-11-17',close:10},{time:'2026-11-17T13:00Z',close:11},{time:'2026-11-19',close:-2},{time:'2028-01-01',close:12}];
  assert.deepEqual(cleanDailySeries(input,NOW).map(x=>x.close),[11]);
});
test('histórico real suficiente gera cenário ordenado, não recomendação',()=>{
  const result=buildForecast({...params,series:recentHistory()});
  assert.equal(result.status,'ready');
  assert.ok(result.forecast.low<result.forecast.central);
  assert.ok(result.forecast.central<result.forecast.high);
  assert.equal(result.projection[0].date,result.asOf);
  assert.equal(result.projection.at(-1).date,result.effectiveTargetDate);
  assert.equal(result.forecast.recommendation,undefined);
  assert.equal(result.model.sampleSize,260);
  assert.equal(result.model.simulations,700);
  assert.ok(result.warnings.some(x=>x.includes('não são previsões garantidas')));
});
test('mesmos dados e datas geram a mesma simulacao para auditoria',()=>{
  const p={...params,series:recentHistory()};
  assert.deepEqual(buildForecast(p).forecast,buildForecast(p).forecast);
  assert.deepEqual(buildForecast(p).projection,buildForecast(p).projection);
});
test('nao retorna projecao se nao tem amostra historica minima',()=>{
  const r=buildForecast({...params,series:recentHistory().slice(-20)});
  assert.equal(r.status,'inconclusive');assert.equal(r.forecast,null);
});
test('serie desatualizada nao pode virar previsao',()=>{
  const data=recentHistory().map(x=>({...x,time:new Date(new Date(x.time).getTime()-45*86400000).toISOString()}));
  const r=buildForecast({...params,series:data});
  assert.equal(r.status,'inconclusive');assert.match(r.reason,/desatualizado/);
});
test('data acima de um ano e data passada sao rejeitadas',()=>{
  assert.equal(buildForecast({...params,series:recentHistory(),targetDate:'2028-11-18'}).status,'invalid');
  assert.equal(buildForecast({...params,series:recentHistory(),targetDate:'2026-11-18'}).status,'invalid');
});
test('saltos extremos sem ajuste produzem inconclusivo',()=>{
  const data=recentHistory().map(x=>({time:x.time,close:x.close,adjustedClose:null}));
  data[100].close*=2;
  const r=buildForecast({...params,series:data});
  assert.equal(r.status,'inconclusive');assert.match(r.reason,/eventos corporativos/);
});
test('mudanca no passado altera a previsao (nao ha precos hardcoded)',()=>{
  const base=recentHistory();const changed=base.map(x=>({...x}));
  for(let i=changed.length-50;i<changed.length;i++)changed[i].close*=1.15,changed[i].adjustedClose*=1.15;
  const a=buildForecast({...params,series:base});
  const b=buildForecast({...params,series:changed});
  assert.notEqual(a.forecast.central,b.forecast.central);
});
test('interpreta ticker e mes escritos em portugues',()=>{
  const r=parseForecastQuestion('Quanto pode valer BBAS3 em março de 2027?','^BVSP','2027-01-01',NOW);
  assert.equal(r.symbol,'BBAS3');assert.equal(r.date,'2027-03-31');
  assert.equal(r.topic,'price');assert.ok(r.assumption);
});
test('interpreta ibovespa e data exata e pergunta de risco',()=>{
  const r=parseForecastQuestion('Qual o risco do Ibovespa até 30/04/2027?','PETR4','2027-01-01',NOW);
  assert.equal(r.symbol,'^BVSP');assert.equal(r.date,'2027-04-30');assert.equal(r.topic,'risk');
});
test('pergunta sobre compra eh marcada como tema nao preditivo',()=>{
  const r=parseForecastQuestion('Devo comprar PETR4 em 60 dias?','^BVSP','2027-01-01',NOW);
  assert.equal(r.symbol,'PETR4');assert.equal(r.topic,'advice');assert.equal(r.date,'2027-01-17');
});
test('data impossivel nao se transforma em informacao inventada',()=>{
  const r=parseForecastQuestion('S&P 500 em 31/02/2027','^BVSP','2027-02-01',NOW);
  assert.equal(r.date,'2027-02-01');assert.match(r.assumption,/inválida/);
});
