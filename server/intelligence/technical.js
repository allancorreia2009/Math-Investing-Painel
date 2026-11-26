// Indicadores explicáveis, sem dependência de provedor e sem previsões determinísticas.
const round = x => Number.isFinite(x) ? Math.round(x*100)/100 : null;
export function sma(values,n){if(values.length<n)return null;return round(values.slice(-n).reduce((a,b)=>a+b,0)/n)}
export function ema(values,period){if(values.length<period)return [];const k=2/(period+1);let previous=values.slice(0,period).reduce((a,b)=>a+b,0)/period;const result=Array(period-1).fill(null).concat(previous);for(let i=period;i<values.length;i++){previous=(values[i]-previous)*k+previous;result.push(previous)}return result}
export function rsi(values,period=14){if(values.length<period+1)return null;let gains=0,losses=0;for(let i=1;i<=period;i++){const delta=values[i]-values[i-1];gains+=Math.max(0,delta);losses+=Math.max(0,-delta)}let gain=gains/period,loss=losses/period;for(let i=period+1;i<values.length;i++){const delta=values[i]-values[i-1];gain=(gain*(period-1)+Math.max(0,delta))/period;loss=(loss*(period-1)+Math.max(0,-delta))/period}if(loss===0)return gain===0?50:100;return round(100-100/(1+gain/loss))}
export function macd(values){if(values.length<35)return null;const a=ema(values,12),b=ema(values,26);const line=a.map((x,i)=>x===null||b[i]===null?null:x-b[i]);const valid=line.filter(x=>x!==null);const signal=ema(valid,9);const m=line.at(-1),s=signal.at(-1);return {line:round(m),signal:round(s),histogram:round(m-s)}}
export function bollinger(values,period=20,k=2){if(values.length<period)return null;const subset=values.slice(-period),avg=subset.reduce((a,b)=>a+b,0)/period;const deviation=Math.sqrt(subset.reduce((sum,x)=>sum+(x-avg)**2,0)/period);return {middle:round(avg),upper:round(avg+k*deviation),lower:round(avg-k*deviation)}}
export function volatility(values,period=30){if(values.length<period+1)return null;const changes=values.slice(-period-1).slice(1).map((v,i)=>Math.log(v/values[values.length-period-1+i]));const avg=changes.reduce((a,b)=>a+b,0)/changes.length;return round(Math.sqrt(changes.reduce((a,b)=>a+(b-avg)**2,0)/changes.length)*Math.sqrt(252)*100)}
export function analyzeSeries(series){
  const clean=(series||[]).filter(x=>Number.isFinite(x.close)&&x.close>0&&Number.isFinite(Date.parse(x.time))).sort((a,b)=>a.time.localeCompare(b.time));
  const prices=clean.map(x=>x.close);const volumes=clean.map(x=>x.volume).filter(Number.isFinite);
  const last=clean.at(-1);
  return {count:prices.length,asOf:last?.time||null,lastClose:last?.close??null,
    sma20:sma(prices,20),sma50:sma(prices,50),sma200:sma(prices,200),rsi14:rsi(prices),macd:macd(prices),bollinger20:bollinger(prices),volatility30:volatility(prices),
    support20:prices.length>=20?round(Math.min(...prices.slice(-20))):null,
    resistance20:prices.length>=20?round(Math.max(...prices.slice(-20))):null,
    volume20:volumes.length>=20?Math.round(volumes.slice(-20).reduce((a,b)=>a+b,0)/20):null,
    indicatorCoverage:[20,50,200].filter(n=>prices.length>=n).length/3
  };
}
export function classifyAnalysis({technical,quote,history,now=new Date()}){
  const reasons=[];const ageMs=technical.asOf?now.getTime()-new Date(technical.asOf).getTime():Infinity;
  const hasComplete=technical.count>=200 && ageMs>=0 && ageMs<=7*864e5 && Number.isFinite(quote.price);
  if(!hasComplete){
    if(technical.count<200)reasons.push(`Histórico insuficiente para MM200: ${technical.count}/200 observações`);
    if(ageMs>7*864e5 || ageMs<0)reasons.push('Histórico desatualizado ou com data inválida');
    if(!Number.isFinite(quote.price))reasons.push('Cotação atual indisponível');
  }
  // A pontuação composta exige seis dimensões verificadas: não inventar componentes ausentes.
  reasons.push('Valuation, fundamentos, notícias, macro e risco ainda não foram validados conjuntamente');
  if(Number.isFinite(technical.rsi14))reasons.push(`RSI(14): ${technical.rsi14} — apenas indicador de momentum`);
  if(Number.isFinite(technical.sma200))reasons.push(`Média móvel de 200 sessões: ${technical.sma200}`);
  return {score:null,confidence:hasComplete?30:Math.min(20,Math.round(20*technical.indicatorCoverage)),classification:'Análise inconclusiva',reasons,
    evidence:[{type:'histórico',source:history.source,asOf:technical.asOf,count:technical.count},{type:'cotação',source:quote.source,asOf:quote.asOf}],
    disclaimer:'Sem recomendação de compra ou venda. Confiança representa cobertura/qualidade dos dados, não chance de ganho.'};
}
