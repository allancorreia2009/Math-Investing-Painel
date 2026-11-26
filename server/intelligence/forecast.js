/**
 * Math Investing: simulação ilustrativa com bootstrap em blocos sobre retornos observados.
 * Sem rede, IA ou previsões causais. Usa apenas dados de entrada e não gera sinal de compra.
 * Intervalos são quantis da simulação, NÃO intervalos de confiança calibrados.
 */
export const FORECAST_VERSION = 'bootstrap-blocks-1.0';
const MIN_OBSERVATIONS = 80;
const MAX_DAYS = 365;
const MS_DAY = 86_400_000;
const finitePositive = v => Number.isFinite(Number(v)) && Number(v) > 0;
const round = (v, places=4) => Number(v.toFixed(places));
const isoDay = date => date.toISOString().slice(0, 10);

export function parseDay(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return null;
  const date=new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && isoDay(date)===value?date:null;
}
function dayOf(value){
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date:null;
}
export function cleanDailySeries(series, now=new Date()){
  const byDate=new Map();
  const cutoff=now.getTime()+2*MS_DAY;
  for(const point of Array.isArray(series)?series:[]){
    const d=dayOf(point?.time);
    const value=Number(point?.close);
    if(!d||d.getTime()>cutoff||!finitePositive(value))continue;
    const day=isoDay(d);
    const adjusted=finitePositive(point.adjustedClose)?Number(point.adjustedClose):null;
    // Uma série pode vir fora de ordem. Duplicatas são consolidadas por pregão.
    byDate.set(day,{date:day,close:value,adjustedClose:adjusted});
  }
  return [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function businessDates(afterDay,untilDay,continuous=false){
  const dates=[];
  const start=parseDay(afterDay),end=parseDay(untilDay);
  if(!start||!end)return dates;
  for(let t=start.getTime()+MS_DAY;t<=end.getTime();t+=MS_DAY){
    const date=new Date(t);
    if(continuous||(date.getUTCDay()!==0&&date.getUTCDay()!==6))dates.push(isoDay(date));
  }
  return dates;
}
function quantile(sorted,q){
  if(!sorted.length)return null;
  const pos=(sorted.length-1)*q;
  const i=Math.floor(pos),fraction=pos-i;
  return sorted[i]*(1-fraction)+(sorted[Math.min(i+1,sorted.length-1)]*fraction);
}
function seedHash(s){
  let h=2166136261;
  for(const code of s){h^=code.charCodeAt(0);h=Math.imul(h,16777619)}
  return h>>>0 || 1;
}
function seededRng(seed){
  let x=seed>>>0||1;
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296};
}
function logReturns(points){
  const adjustedComplete=points.every(p=>finitePositive(p.adjustedClose));
  const values=points.map(p=>adjustedComplete?p.adjustedClose:p.close);
  return {values,adjustedComplete,returns:values.slice(1).map((v,i)=>Math.log(v/values[i]))};
}
function mean(xs){return xs.reduce((sum,x)=>sum+x,0)/xs.length}
function stdev(xs){
  const avg=mean(xs);
  return Math.sqrt(xs.reduce((acc,x)=>acc+(x-avg)**2,0)/Math.max(1,xs.length-1));
}
function simulatePaths(returns,start,dates,count,seed){
  const rand=seededRng(seed),avg=mean(returns);
  // Apenas 25% da média histórica é mantida. Isto é uma premissa, não previsão econômica.
  const conservativeMean=Math.max(-0.0015,Math.min(0.0015,avg))*0.25;
  const buckets=dates.map(()=>[]);
  const endingPrices=[];
  const length=returns.length;
  for(let sim=0;sim<count;sim++){
    let logPrice=Math.log(start),block=0,pos=0;
    for(let t=0;t<dates.length;t++){
      if(pos===0)block=Math.floor(rand()*length);
      const historical=returns[(block+pos)%length];
      logPrice+=historical-avg+conservativeMean;
      buckets[t].push(Math.exp(logPrice));
      pos=(pos+1)%5;
    }
    endingPrices.push(Math.exp(logPrice));
  }
  return {
    points:buckets.map((values,i)=>{
      values.sort((a,b)=>a-b);
      return {date:dates[i],low:round(quantile(values,.1)),central:round(quantile(values,.5)),high:round(quantile(values,.9))};
    }),
    // Frequência condicional DENTRO da amostra simulada, não probabilidade calibrada.
    belowStartFrequencyPct:round(100*endingPrices.filter(v=>v<start).length/count,1)
  };
}
function outcome(status, params, reason, details={}){
  return {status,symbol:params.symbol,targetDate:params.targetDate,reason,asOf:details.asOf??null,
    source:params.source||'indisponível',sourceUrl:params.sourceUrl||null,
    generatedAt:params.now.toISOString(),method:FORECAST_VERSION,forecast:null};
}
/** @returns {object} output auditable with historical points, scenario bands and disclaimers */
export function buildForecast({symbol,series,targetDate,source,sourceUrl,now=new Date(),currency='BRL',simulations=700}={}){
  const base={symbol,targetDate,source,sourceUrl,now};
  const target=parseDay(targetDate);
  if(!target)return outcome('invalid',base,'Informe uma data válida no formato AAAA-MM-DD.');
  const nowDay=parseDay(isoDay(now));
  const daysUntil=(target-nowDay)/MS_DAY;
  if(daysUntil<=0)return outcome('invalid',base,'Escolha uma data futura.');
  if(daysUntil>MAX_DAYS)return outcome('invalid',base,'O limite é de 365 dias a partir de hoje. Projeções mais distantes seriam especialmente frágeis.');
  const observations=cleanDailySeries(series,now);
  if(observations.length<MIN_OBSERVATIONS)return outcome('inconclusive',base,
    `Histórico insuficiente: ${observations.length} pregões disponíveis; são necessários pelo menos ${MIN_OBSERVATIONS}.`,
    {asOf:observations.at(-1)?.date});
  const latest=observations.at(-1);
  const ageDays=(nowDay-parseDay(latest.date))/MS_DAY;
  if(ageDays>10)return outcome('inconclusive',base,
    `Histórico desatualizado: a última observação é de ${latest.date}. Atualize a fonte antes de simular.`,{asOf:latest.date});
  if(ageDays< -2)return outcome('inconclusive',base,'A série contém observações futuras inválidas.',{asOf:latest.date});
  const spanDays=(parseDay(latest.date)-parseDay(observations[0].date))/MS_DAY;
  if(spanDays<110)return outcome('inconclusive',base,'A janela histórica cobre menos de 110 dias corridos.',{asOf:latest.date});
  const continuous=symbol==='BTC-BRL';
  const dates=businessDates(latest.date,targetDate,continuous);
  if(!dates.length)return outcome('inconclusive',base,'Não há dias úteis estimados entre o último fechamento e a data escolhida.',{asOf:latest.date});
  // Dados podem ser de segunda a sexta; sem calendário de feriados da bolsa.
  const {returns,adjustedComplete}=logReturns(observations);
  if(returns.some(v=>!Number.isFinite(v)))return outcome('inconclusive',base,'Série contém retornos inválidos.',{asOf:latest.date});
  if(!adjustedComplete&&returns.some(v=>Math.abs(v)>.35))return outcome('inconclusive',base,
    'A série possui variação diária extrema sem ajustes completos para eventos corporativos. Não é seguro projetar.',{asOf:latest.date});
  const volatility=stdev(returns);
  if(volatility<0.00001)return outcome('inconclusive',base,'A série apresenta volatilidade praticamente nula; não é adequada a esta simulação.',{asOf:latest.date});
  const count=Math.max(200,Math.min(1000,Math.round(simulations)));
  const seed=seedHash(`${symbol}:${latest.date}:${targetDate}:${observations.length}:${latest.close}`);
  const simulated=simulatePaths(returns,latest.close,dates,count,seed);
  const projected=simulated.points;
  const maxPoints=32,step=Math.max(1,Math.ceil(dates.length/maxPoints));
  const path=projected.filter((_,i)=>i===projected.length-1 || i%step===0);
  const final=projected.at(-1),price=latest.close;
  const comparison=value=>round(100*(value/price-1),2);
  const historical=observations.slice(-90).map(p=>({date:p.date,actual:round(p.close)}));
  const endDay=dates.at(-1),endPoint=path.at(-1);
  const annualizedVol=round(volatility*Math.sqrt(252)*100,2);
  // Estatísticas descritivas da amostra; não possuem interpretação de previsão.
  const peakDrawdown=observations.reduce((state,point)=>{
    const peak=Math.max(state.peak,point.close);
    return {peak,low:Math.min(state.low,100*(point.close/peak-1))};
  },{peak:observations[0].close,low:0}).low;
  const last90=observations.slice(-90);
  const last90Change=100*(last90.at(-1).close/last90[0].close-1);
  const positiveDailyPct=100*returns.filter(x=>x>0).length/returns.length;
  const warnings=[
    'Cenários simulados com retornos passados; não são previsões garantidas nem preços-alvo.',
    'As faixas P10–P90 são quantis do modelo, não probabilidades comprovadas ou intervalos calibrados.',
    'Feriados da bolsa, mudanças de regime, política, juros e notícias futuras não são modelados.',
    adjustedComplete?'Retornos calculados com fechamento ajustado informado pela fonte; projeção parte do último fechamento não ajustado.':'Retornos calculados com fechamento bruto; dividendos e eventos corporativos podem distorcer a simulação.'
  ];
  if(targetDate!==endDay)warnings.push(`Data escolhida sem pregão estimado: a projeção termina no dia útil ${endDay}.`);
  return {status:'ready',symbol,targetDate,effectiveTargetDate:endDay,currency,asOf:latest.date,
    generatedAt:now.toISOString(),source:source||'fonte não identificada',sourceUrl:sourceUrl||null,
    method:FORECAST_VERSION,forecast:{basePrice:round(price),low:endPoint.low,central:endPoint.central,high:endPoint.high,
      changes:{low:comparison(final.low),central:comparison(final.central),high:comparison(final.high)}},
    model:{name:'Bootstrap histórico em blocos de 5 pregões',sampleSize:observations.length,spanDays,
      adjustedReturns:adjustedComplete,simulations:count,volatilityAnnualPct:annualizedVol,
      simulatedBelowStartPct:simulated.belowStartFrequencyPct,
      maxHistoricalDrawdownPct:round(peakDrawdown,2),last90ObservedChangePct:round(last90Change,2),
      positiveHistoricalDaysPct:round(positiveDailyPct,1),
      historicalStart:observations[0].date,historicalEnd:latest.date,estimatedTradingDays:dates.length,continuousCalendar:continuous,
      shrinkage:'Média diária histórica reduzida a 25%, limitada a ±0,15% antes da redução.'},
    historical,projection:[{date:latest.date,low:round(price),central:round(price),high:round(price)},...path],warnings};
}
