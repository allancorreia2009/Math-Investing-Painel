/**
 * Math Investing · Plano de aportes e radar de adequação (educativo).
 * Cálculos determinísticos, sem dados financeiros fabricados, sem execução de ordens.
 * Dados pessoais processados transitoriamente: este módulo não grava perfis.
 */
import {cleanDailySeries,buildForecast} from './forecast.js';

const finite=(v)=>typeof v==='number' && Number.isFinite(v);
const money=(v)=>Math.round(v*100)/100;
const round=(v,d=2)=>Number(v.toFixed(d));
const MS_DAY=86400000;
const TICKERS=['BBAS3','PETR4','VALE3','ITUB4','TAEE11'];

export const PLAN_ASSETS=TICKERS;
export const DEFAULT_PLAN={
  payDay:5,monthlyIncome:0,essentialExpenses:0,monthlyContribution:0,
  emergencySavings:0,highInterestDebt:false,horizonMonths:60,
  lossTolerance:10,knowledge:'iniciante',objective:'crescimento'
};

function validateNumber(value,min,max,key,errors){
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max){
    errors.push(`${key}: informe um número entre ${min} e ${max}`);return null;
  }
  return value;
}
export function validatePlannerInput(raw){
  const errors=[];
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {ok:false,errors:['Informe os dados do planejamento.']};
  const payDay=validateNumber(raw.payDay,1,31,'Dia do salário',errors);
  const monthlyIncome=validateNumber(raw.monthlyIncome,0,1e8,'Renda mensal',errors);
  const essentialExpenses=validateNumber(raw.essentialExpenses,0,1e8,'Despesas mensais',errors);
  const monthlyContribution=validateNumber(raw.monthlyContribution,0,1e8,'Aporte pretendido',errors);
  const emergencySavings=validateNumber(raw.emergencySavings,0,1e9,'Reserva atual',errors);
  const horizonMonths=validateNumber(raw.horizonMonths,1,600,'Horizonte',errors);
  const lossTolerance=validateNumber(raw.lossTolerance,0,100,'Tolerância a perdas',errors);
  const knowledge=['iniciante','intermediario','experiente'].includes(raw.knowledge)?raw.knowledge:null;
  const objective=['seguranca','renda','crescimento'].includes(raw.objective)?raw.objective:null;
  if(!Number.isInteger(payDay))errors.push('Dia do salário deve ser inteiro.');
  if(!Number.isInteger(horizonMonths))errors.push('Horizonte deve ser em meses inteiros.');
  if(!knowledge)errors.push('Nível de experiência inválido.');
  if(!objective)errors.push('Objetivo inválido.');
  if(typeof raw.highInterestDebt!=='boolean')errors.push('Informe se há dívidas de juros elevados.');
  if(errors.length)return {ok:false,errors};
  return {ok:true,value:{payDay,monthlyIncome,essentialExpenses,monthlyContribution,
    emergencySavings,highInterestDebt:raw.highInterestDebt,horizonMonths,lossTolerance,knowledge,objective}};
}

function localBrazilDay(now){
  const values=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(now).reduce((o,x)=>(o[x.type]=x.value,o),{});
  return {year:Number(values.year),month:Number(values.month),day:Number(values.day)};
}
function daysInMonth(year,month){return new Date(Date.UTC(year,month,0)).getUTCDate()}
function dateAtDay(year,month,day){return `${year}-${String(month).padStart(2,'0')}-${String(Math.min(day,daysInMonth(year,month))).padStart(2,'0')}`}
export function nextPayday(payDay,now=new Date()){
  const {year,month,day}=localBrazilDay(now);
  let y=year,m=month;
  const currentDay=dateAtDay(y,m,payDay);
  if(Number(currentDay.slice(-2))<day){m++;if(m>12){m=1;y++}}
  return dateAtDay(y,m,payDay);
}

export function assessBudget(profile,now=new Date()){
  const disposable=profile.monthlyIncome-profile.essentialExpenses;
  const target=6*profile.essentialExpenses; // parâmetro didático ajustável no futuro
  const gap=Math.max(0,target-profile.emergencySavings);
  const reasons=[];
  if(profile.monthlyIncome===0)reasons.push('Informe sua renda para avaliar a capacidade mensal de aporte.');
  if(profile.essentialExpenses===0)reasons.push('Informe as despesas essenciais, mesmo que pequenas.');
  if(disposable<=0)reasons.push('As despesas comprometem toda a renda informada.');
  if(profile.monthlyContribution>disposable)reasons.push('O aporte desejado supera a sobra mensal declarada.');
  if(profile.highInterestDebt)reasons.push('Dívidas de juros elevados devem ser avaliadas antes de assumir riscos na bolsa.');
  if(gap>0)reasons.push('A reserva de emergência está abaixo da referência educativa de seis meses das despesas essenciais.');
  if(profile.horizonMonths<36)reasons.push('O prazo é curto para o risco de oscilações de ações.');
  if(profile.lossTolerance<15)reasons.push('A tolerância a perdas informada é baixa para ações individuais.');
  const basicOk=profile.monthlyIncome>0 && profile.essentialExpenses>0 && disposable>0;
  const capacity=basicOk?Math.max(0,Math.min(disposable,profile.monthlyContribution)):0;
  const readyForEquities=basicOk&&!profile.highInterestDebt&&gap===0&&profile.horizonMonths>=36&&profile.lossTolerance>=15&&profile.monthlyContribution<=disposable&&profile.monthlyContribution>0;
  // Não é regra normativa; evitar tratar a renda excedente como recomendação de alocação.
  const category=!basicOk||profile.highInterestDebt?'priorizar-financas':gap>0?'formar-reserva':!readyForEquities?'reavaliar-risco':'avaliar-acoes';
  const riskProfile=profile.lossTolerance<15||profile.horizonMonths<36?'conservador':profile.lossTolerance<30?'moderado':'arrojado';
  const reserveMonths=profile.essentialExpenses>0?profile.emergencySavings/profile.essentialExpenses:null;
  const reservePlan=gap>0&&capacity>0?Math.ceil(gap/capacity):gap===0?0:null;
  const firstPayday=nextPayday(profile.payDay,now);
  const [fy,fm]=firstPayday.split('-').map(Number);
  const monthPlan=Array.from({length:12},(_,index)=>{
    const count=fm+index-1;
    const year=fy+Math.floor(count/12),month=count%12+1;
    return {month:index+1,date:dateAtDay(year,month,profile.payDay),contribution:money(capacity),accumulated:money(capacity*(index+1))};
  });
  return {nextSalaryDate:firstPayday,disposableIncome:money(disposable),
    monthlyPlan:money(capacity),planned12Months:money(capacity*12),reserveTarget:money(target),
    reserveGap:money(gap),reserveMonths:reserveMonths===null?null:round(reserveMonths,1),
    estimatedMonthsForReserve:reservePlan,category,riskProfile,readyForEquities,
    reasons,monthPlan,rule:'Reserva de 6 meses e prazo mínimo de 36 meses são premissas educativas configuradas no modelo; não constituem suitability regulatório.'};
}

export function summarizeMarketRisk(series,now=new Date()){
  const observations=cleanDailySeries(series,now);
  if(observations.length<80)return {status:'insufficient',reason:`Apenas ${observations.length} observações válidas; exigidas 80.`,observations:observations.length};
  const latest=observations.at(-1);
  const fresh=(now.getTime()-new Date(`${latest.date}T12:00:00Z`).getTime())/MS_DAY<=10;
  if(!fresh)return {status:'stale',reason:`Série desatualizada: ${latest.date}.`,observations:observations.length,asOf:latest.date};
  const complete=observations.every(p=>finite(p.adjustedClose)&&p.adjustedClose>0);
  const prices=observations.map(p=>complete?p.adjustedClose:p.close);
  const daily=prices.slice(1).map((price,i)=>Math.log(price/prices[i]));
  if(daily.some(x=>!finite(x))||(!complete&&daily.some(x=>Math.abs(x)>.35)))
    return {status:'insufficient',reason:'Histórico com eventos corporativos potencialmente não ajustados.'};
  const mean=daily.reduce((sum,x)=>sum+x,0)/daily.length;
  const variance=daily.reduce((sum,x)=>sum+(x-mean)**2,0)/Math.max(1,daily.length-1);
  const volatility=Math.sqrt(variance)*Math.sqrt(252)*100;
  let high=prices[0],maxDrawdown=0;
  prices.forEach(price=>{high=Math.max(high,price);maxDrawdown=Math.min(maxDrawdown,100*(price/high-1))});
  const empiricalNegativeDays=100*daily.filter(x=>x<0).length/daily.length;
  const changeWindow=100*(prices.at(-1)/prices[0]-1);
  return {status:'ready',asOf:latest.date,observations:prices.length,volatilityAnnualPct:round(volatility),
    maxDrawdownPct:round(maxDrawdown),observedChangePct:round(changeWindow),
    negativeDaysHistoricalPct:round(empiricalNegativeDays,1),
    adjusted:complete,notice:'Frequência histórica de dias negativos; não é probabilidade de queda futura.'};
}

function diffDays(date,now){return (now-new Date(date))/MS_DAY}
function sourceGood(fundamental){
  return fundamental?.sinal && fundamental.sinal!=='INCONCLUSIVO' &&
    Array.isArray(fundamental.fontes) && fundamental.fontes.length>0 &&
    fundamental.fontes.every(s=>s.verified===true&&s.url&&s.publishedAt) &&
    (!fundamental.pendencias||fundamental.pendencias.length===0);
}
function sourceDoc(item){return item?.quote?.source==='brapi'?'https://brapi.dev/docs/acoes':'https://brapi.dev/docs'}
export function evaluateAssetForPlan({symbol,quote,history,fundamental,profile,budget,now=new Date()}={}){
  const price=finite(quote?.price)&&quote.price>0?quote.price:null;
  const asOf=quote?.asOf||null;
  const age=asOf?diffDays(asOf,now):null;
  const quoteFresh=age!==null && age>=-2 && age<=10;
  const risk=history?summarizeMarketRisk(history.series||[],now):{status:'insufficient',reason:'Histórico de preços indisponível.'};
  const forecastDate=new Date(now.getTime()+90*MS_DAY).toISOString().slice(0,10);
  const forecast=risk.status==='ready'&&history?buildForecast({symbol,series:history.series,targetDate:forecastDate,
    source:history.source,sourceUrl:sourceDoc({quote}),now,currency:'BRL',simulations:300}):null;
  const scenario=forecast?.status==='ready'?{
    targetDate:forecast.effectiveTargetDate,asOf:forecast.asOf,
    low:forecast.forecast.low,central:forecast.forecast.central,high:forecast.forecast.high,
    method:forecast.method,source:forecast.source,sourceUrl:forecast.sourceUrl,
    simulatedDownsideFrequencyPct:forecast.model.simulatedBelowStartPct,
    label:'Quantis simulados P10/P50/P90. Não são probabilidades calibradas.'}:null;
  const dataGaps=[];
  if(!price)dataGaps.push('Cotação indisponível.');
  if(price&&!quoteFresh)dataGaps.push('Cotação sem data recente verificável.');
  if(risk.status!=='ready')dataGaps.push(risk.reason);
  if(!sourceGood(fundamental))dataGaps.push('Fundamentos auditáveis e múltiplos históricos/setoriais insuficientes.');
  const maxVol=profile.lossTolerance>=35?75:profile.lossTolerance>=25?50:30; // filtro ilustrativo, não garantia
  const compatible=budget.readyForEquities && risk.status==='ready' && risk.volatilityAnnualPct<=maxVol && risk.maxDrawdownPct>=-profile.lossTolerance*2;
  let status='Dados insuficientes',reason='Não há evidência suficiente para classificar este ativo como oportunidade de compra.';
  if(!budget.readyForEquities){status='Acompanhar';reason='Antes de ações individuais, o plano financeiro indica prioridades de orçamento, prazo ou reserva.';}
  else if(dataGaps.length){status='Análise pendente';reason='Faltam elementos verificáveis para avaliar valuation e adequação.';}
  else if(!compatible){status='Risco incompatível';reason='A volatilidade/drawdown observados superam filtros educativos para a tolerância informada.';}
  else if(fundamental.sinal==='COMPRAR'){status='Priorizar pesquisa';reason='O modelo fundamentalista, com fontes verificadas, sinalizou condições atrativas, sujeitas aos riscos apresentados.';}
  else if(fundamental.sinal==='EVITAR'){status='Revisar riscos';reason='O radar fundamentalista apontou riscos ou precificação desfavorável.';}
  else{status='Acompanhar';reason='Não há sinal fundamentalista suficiente para destacar oportunidade.';}
  const cash=budget.readyForEquities?budget.monthlyPlan:0;
  return {symbol,name:quote?.name||symbol,sector:quote?.sector||null,logoUrl:quote?.logoUrl||null,
    price,quoteAsOf:asOf,quoteSource:quote?.source||'indisponível',quoteSourceUrl:sourceDoc({quote}),
    quoteDelayed:quote?.delayed??true,risk,scenario,
    fundamental:{signal:fundamental?.sinal||'INCONCLUSIVO',verdict:fundamental?.veredito_preco||'Dado não disponível',
      confidence:fundamental?.confianca||'baixa',sources:fundamental?.fontes||[],
      pending:fundamental?.pendencias?.slice(0,4)||[]},
    status,reason,dataGaps,affordability:price?{wholeShares:Math.floor(cash/price),leftover:money(cash%price),amount:cash}:null,
    illustrationOnly:true};
}

export function createPlannerReport(profile,market=[],now=new Date()){
  const budget=assessBudget(profile,now);
  const assets=market.map(item=>evaluateAssetForPlan({...item,profile,budget,now}));
  const priority=assets.filter(a=>a.status==='Priorizar pesquisa');
  const state=!budget.readyForEquities?'planejamento-prioritario':priority.length?'pesquisa-com-evidencias':'sem-sinal-validado';
  return {generatedAt:now.toISOString(),profile:{objective:profile.objective,knowledge:profile.knowledge,
    horizonMonths:profile.horizonMonths,lossTolerance:profile.lossTolerance},budget,assets,
    summary:{state,researchCandidates:priority.map(a=>a.symbol),evaluated:assets.length,
      conclusive:assets.filter(a=>a.dataGaps.length===0).length,
      message:state==='planejamento-prioritario'?'Priorize a saúde do orçamento antes de assumir risco de ações individuais.':
        state==='pesquisa-com-evidencias'?'Há ativos com evidência para pesquisa adicional, sem ordem automática de compra.':
        'Nenhuma compra pode ser sustentada com os dados disponíveis. Acompanhe as empresas e as lacunas nas fontes.'},
    disclaimers:['Ferramenta educativa; não é recomendação personalizada ou consultoria de investimentos.',
      'Nenhuma ordem de compra é enviada. O custo de uma ação não indica sua atratividade.',
      'Simulações estatísticas e frequências passadas não são probabilidades comprovadas de retornos futuros.',
      'Questionário simplificado, não equivale à análise de perfil exigida de instituições reguladas.']};
}
