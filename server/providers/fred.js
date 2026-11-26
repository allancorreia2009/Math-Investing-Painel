// FRED é uma fonte de séries históricas/fechamentos, NÃO um feed intradiário.
const SERIES = Object.freeze({
  '^GSPC': 'SP500', '^IXIC': 'NASDAQCOM', '^DJI': 'DJIA',
  'BZ=F': 'DCOILBRENTEU', '^VIX': 'VIXCLS',
  FEDFUNDS: 'FEDFUNDS', DGS10: 'DGS10', DCOILWTICO: 'DCOILWTICO'
});
const number = v => v === '.' || v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
export function normalizeFred(symbol, seriesId, payload){
  const observations = (payload?.observations || []).filter(x=>number(x.value)!==null);
  const latest=observations[0], previous=observations[1];
  if(!latest) throw new Error(`FRED: série ${seriesId} sem observações`);
  const price=number(latest.value), prior=number(previous?.value);
  return {symbol,price,change:prior===null?null:price-prior,changePercent:prior>0?100*(price/prior-1):null,
    asOf:`${latest.date}T00:00:00Z`,source:`FRED · ${seriesId}`,sourceUrl:`https://fred.stlouisfed.org/series/${seriesId}`,
    delayed:true,frequency: seriesId==='FEDFUNDS'?'mensal':'fechamento da série',updatedAt:new Date().toISOString()};
}
export function createFredProvider({key,request}){
  async function observations(symbol,limit=10){
    const seriesId=SERIES[symbol];
    if(!seriesId)throw new Error(`Série FRED não configurada: ${symbol}`);
    if(!key)throw new Error('FRED_API_KEY não configurada. Índice internacional indisponível.');
    const url=new URL('https://api.stlouisfed.org/fred/series/observations');
    url.searchParams.set('series_id',seriesId);
    url.searchParams.set('api_key',key);
    url.searchParams.set('file_type','json');
    url.searchParams.set('sort_order','desc');
    url.searchParams.set('limit',String(limit));
    return {data:await request(url.toString()),seriesId};
  }
  async function get(symbol){const {data,seriesId}=await observations(symbol,10);return normalizeFred(symbol,seriesId,data)}
  async function history(symbol,range='1mo'){
    const count={'1d':5,'5d':10,'1mo':42,'3mo':105,'6mo':220,'1y':410}[range]||42;
    const {data,seriesId}=await observations(symbol,count);
    const series=(data?.observations||[]).filter(o=>number(o.value)!==null)
      .map(o=>({time:`${o.date}T00:00:00Z`,close:number(o.value)})).sort((a,b)=>a.time.localeCompare(b.time));
    if(!series.length)throw new Error(`FRED: sem histórico da série ${seriesId}`);
    return {symbol,series,source:`FRED · ${seriesId} (observações de fechamento)`,asOf:series.at(-1).time,
      sourceUrl:`https://fred.stlouisfed.org/series/${seriesId}`,delayed:true};
  }
  return {get,history,supported:Object.keys(SERIES)};
}
