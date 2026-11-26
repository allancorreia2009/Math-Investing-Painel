// Módulos documentados pela brapi: podem exigir assinatura paga.
// NUNCA completa indicadores ausentes com zeros, estimativas ou dados de cotação.
const n=v=>{
  if(v&&typeof v==='object'&&'raw' in v)v=v.raw;
  return v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
};
const first=(obj,keys)=>keys.map(key=>n(obj?.[key])).find(x=>x!==null)??null;
const fractionPercent=v=>v===null?null:v*100;
export function normalizeBrapiFinancials(symbol, result){
  const item=result?.results?.[0];
  if(!item)throw new Error('brapi: resposta sem ativo');
  // A resposta da brapi também pode encapsular os módulos no objeto `data`.
  const r=item.data && typeof item.data==='object' ? item.data : item;
  const stats=r.defaultKeyStatistics||{};
  const finance=r.financialData||{};
  const metrics={
    pe:first(stats,['trailingPE']),
    pb:first(stats,['priceToBook']),
    dividendYield:fractionPercent(first(stats,['dividendYield','trailingAnnualDividendYield'])),
    roe:fractionPercent(first(finance,['returnOnEquity'])),
    operatingMargin:fractionPercent(first(finance,['operatingMargins'])),
    netMargin:fractionPercent(first(finance,['profitMargins'])),
    ebitda:first(finance,['ebitda']),
    netDebtEbitda:first(finance,['netDebtToEBITDA']),
    evEbitda:first(stats,['enterpriseToEbitda','enterpriseToEBITDA']),
    peg:first(stats,['pegRatio']),
    roic:fractionPercent(first(finance,['returnOnInvestedCapital'])),
    ebitdaMargin:fractionPercent(first(finance,['ebitdaMargins'])),
    currentRatio:first(finance,['currentRatio']),
    interestCoverage:first(finance,['interestCoverage']),
    payout:fractionPercent(first(stats,['payoutRatio'])),
    revenueGrowth:fractionPercent(first(finance,['revenueGrowth'])),
    earningsGrowth:fractionPercent(first(finance,['earningsGrowth'])),
    freeCashflow:first(finance,['freeCashflow']),
    totalRevenue:first(finance,['totalRevenue']),
    totalDebt:first(finance,['totalDebt']),
    totalCash:first(finance,['totalCash']),
    // Dados bancários não são inferidos de informações genéricas.
    basel:null,npl:null,efficiency:null
  };
  const available=Object.entries(metrics).filter(([,v])=>v!==null).map(([k])=>k);
  return {symbol,metrics,available,source:'brapi · defaultKeyStatistics/financialData',
    sourceUrl:'https://brapi.dev/docs/acoes',asOf:null,receivedAt:new Date().toISOString(),
    note:'Data exata de divulgação dos fundamentos não informada pelo adaptador. Não representa dados em tempo real.'};
}
export function createBrapiFinancialProvider({key,request}){
  return async symbol=>{
    if(!key)throw new Error('BRAPI_API_KEY não configurada');
    const url=`https://brapi.dev/api/quote/${encodeURIComponent(symbol)}?modules=defaultKeyStatistics,financialData`;
    const result=await request(url,{headers:{Authorization:`Bearer ${key}`}});
    return normalizeBrapiFinancials(symbol,result);
  };
}
