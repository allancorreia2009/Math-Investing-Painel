const periodDays = {'1d':1,'5d':5,'1mo':31,'3mo':93,'6mo':186,'1y':366,'5y':1827};
const intervalByRange = {'1d':'5m','5d':'30m'};
const number = value => typeof value === 'number' && Number.isFinite(value);

export function createYahooProvider(request) {
  async function chart(symbol, range, options={}) {
    const interval = intervalByRange[range] || '1d';
    const ticker = symbol === '^BVSP' ? symbol : symbol + '.SA';
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`);
    url.search = new URLSearchParams({range,interval,...options});
    const payload = await request(url.toString(), {headers:{'User-Agent':'Mozilla/5.0'}});
    const result = payload?.chart?.result?.[0];
    if (result?.meta?.symbol !== ticker || result.meta.currency !== 'BRL') {
      throw new Error('Yahoo Finance: ativo ou moeda não confirmados');
    }
    return result;
  }
  async function quote(symbol) {
    const {meta} = await chart(symbol, '1d');
    const {regularMarketPrice:price,regularMarketTime:time} = meta;
    if (!number(price) || price <= 0 || !number(time)) throw new Error('Yahoo Finance: cotação indisponível');
    const prior=meta.previousClose ?? meta.chartPreviousClose;
    const change = number(prior) && prior > 0 ? price - prior : null;
    return {symbol,price,change,changePercent:change === null ? null : 100*change/prior,
      asOf:new Date(time*1000).toISOString(),currency:symbol === '^BVSP' ? 'PTS' : 'BRL',delayed:true,
      source:'Yahoo Finance · fallback',sourceUrl:`https://finance.yahoo.com/quote/${encodeURIComponent(symbol === '^BVSP' ? symbol : symbol + '.SA')}/`};
  }
  async function history(symbol, range) {
    if (!periodDays[range]) throw new Error('Yahoo Finance: período inválido');
    let result = await chart(symbol, range);
    if(range==='1d' && !result.indicators?.quote?.[0]?.close?.some(value=>number(value)&&value>0)) {
      result=await chart(symbol,'5d',{interval:'5m'});
    }
    const values = result.indicators?.quote?.[0] || {};
    const adjusted = result.indicators?.adjclose?.[0]?.adjclose || [];
    const series = (result.timestamp || []).flatMap((stamp,index) => {
      if (!number(stamp) || !number(values.close?.[index]) || values.close[index] <= 0) return [];
      return [{time:new Date(stamp*1000).toISOString(),close:values.close[index],
        open:values.open?.[index] ?? null,high:values.high?.[index] ?? null,
        low:values.low?.[index] ?? null,volume:values.volume?.[index] ?? null,adjustedClose:adjusted[index] ?? null}];
    }).sort((a,b)=>a.time.localeCompare(b.time));
    if (!series.length) throw new Error('Yahoo Finance: histórico indisponível');
    return {symbol,series,asOf:series.at(-1).time,interval:result.meta.dataGranularity,
      currency:symbol === '^BVSP' ? 'PTS' : 'BRL',delayed:true,source:'Yahoo Finance · fallback',
      sourceUrl:`https://finance.yahoo.com/quote/${encodeURIComponent(symbol === '^BVSP' ? symbol : symbol + '.SA')}/history/`};
  }
  async function dividends(symbol) {
    const result=await chart(symbol,'10y',{events:'div'});
    const end=result.meta.regularMarketTime;
    const price=result.meta.regularMarketPrice;
    const times=(result.timestamp || []).filter(number);
    if(!number(end)||!number(price)||price<=0||!times.length)return null;
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
    const asOf=date.format(end*1000);
    const year=Number(asOf.slice(0,4));
    const cutoff=new Date(asOf+'T12:00:00Z');
    cutoff.setUTCFullYear(cutoff.getUTCFullYear()-1);
    const start=date.format(Math.min(...times)*1000);
    const last=date.format(Math.max(...times)*1000);
    const events=Object.values(result.events?.dividends || {}).flatMap(event=>{
      if(!number(event?.date)||!number(event?.amount)||event.amount<=0)return [];
      const exDate=date.format(event.date*1000);
      return exDate<=asOf?[{exDate,amount:event.amount}]:[];
    }).sort((a,b)=>b.exDate.localeCompare(a.exDate));
    if(!events.length||Date.parse(asOf)-Date.parse(last)>7*864e5)return null;
    const cutoffDate=cutoff.toISOString().slice(0,10);
    const recent=events.filter(event=>event.exDate>cutoffDate);
    const annual=Array.from({length:5},(_,index)=>year-1-index).flatMap(year=>{
      if(start>`${year}-01-01`)return [];
      const values=events.filter(event=>Number(event.exDate.slice(0,4))===year);
      return values.length?[{year,total:values.reduce((sum,event)=>sum+event.amount,0),events:values.length}]:[];
    });
    const total=recent.length&&start<=cutoffDate?recent.reduce((sum,event)=>sum+event.amount,0):null;
    return {asOf,source:'Yahoo Finance · proventos',sourceUrl:`https://finance.yahoo.com/quote/${symbol}.SA/history/`,
      yield:total===null?null:100*total/price,annual,events:events.slice(0,200)};
  }
  return {quote,history,dividends};
}
