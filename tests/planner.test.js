import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePlannerInput,nextPayday,assessBudget,summarizeMarketRisk,evaluateAssetForPlan,createPlannerReport} from '../server/intelligence/planner.js';

const NOW=new Date('2026-11-18T14:30:00Z');
const p={payDay:31,monthlyIncome:3000,essentialExpenses:1000,monthlyContribution:350,
  emergencySavings:6500,highInterestDebt:false,horizonMonths:60,lossTolerance:40,
  knowledge:'iniciante',objective:'crescimento'};
function rows(n=240){
  const date=new Date('2026-11-17T12:00:00Z');const output=[];
  let price=28;
  while(output.length<n){
    if(date.getUTCDay()!==0&&date.getUTCDay()!==6){
      const r=.004*Math.sin(output.length*.25)+.002*Math.cos(output.length*.47);
      price*=Math.exp(r);
      output.push({time:date.toISOString(),close:price,adjustedClose:price});
    }
    date.setUTCDate(date.getUTCDate()-1);
  }
  return output.reverse();
}
function auditFundamental(signal='COMPRAR'){
  return {sinal:signal,veredito_preco:'Barata',confianca:'média',pendencias:[],
    fontes:[{provider:'CVM',url:'https://dados.cvm.gov.br/',publishedAt:'2026-09-30',verified:true}]};
}
const quote={symbol:'BBAS3',name:'Banco do Brasil',price:25,asOf:'2026-11-17T20:00:00Z',source:'brapi',delayed:true};

test('validação rejeita salário negativo, valores não numéricos e datas inválidas',()=>{
  assert.equal(validatePlannerInput({...p,payDay:32}).ok,false);
  assert.equal(validatePlannerInput({...p,monthlyIncome:'3000'}).ok,false);
  assert.equal(validatePlannerInput({...p,monthlyContribution:-50}).ok,false);
});
test('validação permite campos corretos sem inventar dados ausentes',()=>{
  const r=validatePlannerInput(p);assert.equal(r.ok,true);assert.deepEqual(r.value,p);
});
test('próximo dia 31 é reduzido ao último dia de fevereiro, inclusive ano bissexto',()=>{
  assert.equal(nextPayday(31,new Date('2027-02-15T12:00:00Z')),'2027-02-28');
  assert.equal(nextPayday(31,new Date('2028-02-15T12:00:00Z')),'2028-02-29');
  assert.equal(nextPayday(5,new Date('2026-11-18T12:00:00Z')),'2026-12-05');
});
test('planejamento limita aporte à sobra e não atribui rentabilidade fictícia',()=>{
  const result=assessBudget({...p,monthlyContribution:3000},NOW);
  assert.equal(result.monthlyPlan,2000);assert.equal(result.planned12Months,24000);
  assert.equal(result.readyForEquities,false);
});
test('dívidas e ausência de reserva bloqueiam destaque de ações',()=>{
  const a=assessBudget({...p,highInterestDebt:true},NOW);
  assert.equal(a.readyForEquities,false);
  const b=assessBudget({...p,emergencySavings:100},NOW);
  assert.equal(b.category,'formar-reserva');assert.equal(b.readyForEquities,false);
});
test('perfil de curto prazo não é tratado como adequado a ações individuais',()=>{
  const b=assessBudget({...p,horizonMonths:12},NOW);
  assert.equal(b.readyForEquities,false);
  assert.ok(b.reasons.some(x=>x.includes('prazo')));
});
test('calendário mensal respeita último dia e aportes acumulados sem juros',()=>{
  const b=assessBudget(p,new Date('2027-01-20T12:00:00Z'));
  assert.deepEqual(b.monthPlan.slice(0,3).map(x=>x.date),['2027-01-31','2027-02-28','2027-03-31']);
  assert.deepEqual(b.monthPlan.slice(0,3).map(x=>x.accumulated),[350,700,1050]);
});
test('risco histórico usa série observada e não interpreta frequência como previsão',()=>{
  const r=summarizeMarketRisk(rows(),NOW);
  assert.equal(r.status,'ready');assert.ok(r.volatilityAnnualPct>0);
  assert.ok(r.maxDrawdownPct<=0);assert.match(r.notice,/não é probabilidade/);
});
test('histórico curto ou antigo impede cenário',()=>{
  assert.equal(summarizeMarketRisk(rows().slice(-20),NOW).status,'insufficient');
  const old=rows().map(x=>({...x,time:new Date(new Date(x.time).getTime()-30*86400000).toISOString()}));
  assert.equal(summarizeMarketRisk(old,NOW).status,'stale');
});
test('sem fundamentos auditáveis não se cria indicação de compra, mesmo com dados técnicos',()=>{
  const profile=p,budget=assessBudget(p,NOW);
  const r=evaluateAssetForPlan({symbol:'BBAS3',quote,history:{series:rows(),source:'brapi'},fundamental:{sinal:'INCONCLUSIVO',pendencias:['P/VP histórico']},profile,budget,now:NOW});
  assert.equal(r.status,'Análise pendente');assert.equal(r.price,25);
  assert.ok(r.dataGaps.some(x=>x.includes('Fundamentos')));
  assert.ok(r.scenario===null||r.scenario.low<r.scenario.high);
  if(r.scenario)assert.ok(r.scenario.simulatedDownsideFrequencyPct>=0&&r.scenario.simulatedDownsideFrequencyPct<=100);
});
test('sinal auditado, perfil e risco compatível resultam em prioridade de pesquisa, não ordem',()=>{
  const budget=assessBudget(p,NOW);
  const r=evaluateAssetForPlan({symbol:'BBAS3',quote,history:{series:rows(),source:'brapi'},fundamental:auditFundamental(),profile:p,budget,now:NOW});
  assert.equal(r.status,'Priorizar pesquisa');assert.equal(r.illustrationOnly,true);
  assert.equal(r.affordability.wholeShares,14);
  assert.equal(r.buyOrder,undefined);
});
test('falta de preço impede cálculo de quantidade de ações',()=>{
  const r=evaluateAssetForPlan({symbol:'BBAS3',quote:null,history:null,fundamental:null,profile:p,budget:assessBudget(p,NOW),now:NOW});
  assert.equal(r.price,null);assert.equal(r.affordability,null);assert.equal(r.status,'Análise pendente');
});
test('relatório não retorna salário ou despesas detalhadas e não promete chance de lucro',()=>{
  const r=createPlannerReport(p,[{symbol:'BBAS3',quote,history:{series:rows(),source:'brapi'},fundamental:null}],NOW);
  assert.equal(r.profile.monthlyIncome,undefined);assert.equal(r.profile.essentialExpenses,undefined);
  assert.deepEqual(r.summary.researchCandidates,[]);
  assert.ok(r.disclaimers.some(x=>x.includes('probabilidades')));
});
