import test from 'node:test';
import assert from 'node:assert/strict';
import {FORECAST_TOPIC_GROUPS,FORECAST_TOPIC_COUNT} from '../src/lib/forecast-topics.js';
import {parseForecastQuestion} from '../src/lib/forecast-question.js';
import {answerForecastQuestion} from '../src/lib/forecast-explainer.js';
const NOW=new Date('2026-11-18T12:00:00Z');
const parsed=text=>parseForecastQuestion(text,'^BVSP','2027-02-12',NOW);
const exampleForecast={status:'ready',symbol:'^BVSP',currency:'PTS',source:'brapi',sourceUrl:'https://brapi.dev/docs',asOf:'2026-11-17',effectiveTargetDate:'2027-02-16',forecast:{basePrice:100000,low:80000,central:105000,high:120000,changes:{low:-20,central:5,high:20}},model:{volatilityAnnualPct:19.2,maxHistoricalDrawdownPct:-14.5,last90ObservedChangePct:3.1,simulatedBelowStartPct:39.3,sampleSize:255,simulations:700}};
const macro={selic:{value:13.75,asOf:'18/11/2026'},ipca:{value:.3,acc12m:4.2,asOf:'10/2026'},source:'Banco Central SGS',fedFunds:{price:4,asOf:'2026-10-31',source:'FRED',sourceUrl:'https://fred.stlouisfed.org/series/FEDFUNDS'}};
test('catálogo possui 8 temas e 48 perguntas sem itens repetidos',()=>{
  assert.equal(FORECAST_TOPIC_GROUPS.length,8);
  assert.equal(FORECAST_TOPIC_COUNT,48);
  const qs=FORECAST_TOPIC_GROUPS.flatMap(g=>g.questions);
  assert.equal(qs.length,new Set(qs).size);
});
test('nenhuma pergunta oferecida no catálogo cai no tema desconhecido',()=>{
  for(const item of FORECAST_TOPIC_GROUPS.flatMap(g=>g.questions))assert.notEqual(parsed(item).topic,'unknown',item);
});
test('interpreta prazos em meses, semanas e dias sem datas fixas de forecast',()=>{
  assert.equal(parsed('Quanto pode valer PETR4 em 6 meses?').date,'2027-05-18');
  assert.equal(parsed('Quanto pode valer PETR4 daqui a 3 semanas?').date,'2026-12-09');
  assert.equal(parsed('Quanto pode valer PETR4 daqui a 10 dias?').date,'2026-11-28');
});
test('reconhece política monetária, commodities, notícias e dividendos',()=>{
  assert.equal(parsed('Como a Selic pode afetar o Ibovespa?').topic,'macro');
  assert.equal(parsed('Impacto do petróleo na PETR4?').topic,'commodity');
  assert.equal(parsed('As notícias recentes explicam a queda?').topic,'news');
  assert.equal(parsed('PETR4 pode manter os dividendos?').topic,'fundamentals');
});
test('pergunta completamente fora de assunto não recebe explicação inventada',()=>{
  assert.equal(parsed('Qual é a melhor receita de bolo?').topic,'unknown');
  const report=answerForecastQuestion({topic:'unknown',question:'Qual é a melhor receita de bolo?',data:exampleForecast});
  assert.match(report.summary,/Não consegui reconhecer/);
});
test('apresenta macro com origem e sem alegar ligação causal com bootstrap',()=>{
  const report=answerForecastQuestion({topic:'macro',data:exampleForecast,macro,sector:'Bancos'});
  assert.equal(report.evidence.find(x=>x.label==='Selic meta').value,'13,75% a.a.');
  assert.match(report.limitation,/não entram numericamente/);
  assert.match(report.interpretation,/Bancos/);
});
test('se macro está indisponível não inventa taxa',()=>{
  const report=answerForecastQuestion({topic:'macro',data:exampleForecast});
  assert.match(report.summary,/Dado não disponível/);
  assert.equal(report.evidence.length,0);
});
test('câmbio mostra cotações somente quando fornecidas',()=>{
  const forex={items:[{symbol:'USD/BRL',price:5.2,source:'AwesomeAPI',asOf:'2026-11-18T12:00:00Z'}]};
  const result=answerForecastQuestion({topic:'exchange',data:exampleForecast,forex,sector:'Mineração'});
  assert.equal(result.evidence.find(x=>x.label==='USD/BRL').value,'R$ 5,20');
  assert.match(result.limitation,/não há previsão causal/i);
});
test('notícia não prova causalidade, inclui manchetes apenas se fornecidas',()=>{
  const news={items:[{title:'Título de exemplo (teste)',url:'https://noticias.example/test',source:'Veículo de teste',publishedAt:'2026-11-18'}]};
  const result=answerForecastQuestion({topic:'news',question:'Por que o Ibovespa caiu hoje?',news,data:exampleForecast});
  assert.match(result.interpretation,/Não foi determinada a causa/);
  assert.equal(result.headlines.length,1);
  assert.equal(answerForecastQuestion({topic:'news',news:null,data:exampleForecast}).headlines.length,0);
});
test('fundamentos não se convertem em sinal de compra sem histórico',()=>{
  const fundamental={metrics:{roe:12.3},observations:{roe:{source:'CVM',asOf:'2026-09-30',publishedAt:'2026-10-10'}}};
  const r=answerForecastQuestion({topic:'fundamentals',data:exampleForecast,fundamental});
  assert.equal(r.evidence.find(x=>x.label==='roe').value,'12,30');
  assert.match(r.limitation,/não bastam para gerar recomendação/);
});
test('resposta de risco usa métricas descritivas e nunca as chama de chance garantida',()=>{
  const r=answerForecastQuestion({topic:'risk',data:exampleForecast});
  assert.match(r.summary,/19,20%/);
  assert.match(r.interpretation,/maiores podem ocorrer/);
});
test('pergunta sobre compra não gera ordem de investimento',()=>{
  const r=answerForecastQuestion({topic:'advice',data:exampleForecast});
  assert.match(r.summary,/não fornece sinal suficiente/);
});
test('dados inconclusivos não geram preço simulado',()=>{
  const r=answerForecastQuestion({topic:'price',data:{status:'inconclusive',reason:'Histórico curto'}});
  assert.equal(r.modelAvailable,false);
  assert.match(r.summary,/não está disponível/);
});
