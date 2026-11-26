/** Normaliza formatos v1 e v2 documentados da brapi, sem completar dados ausentes. */
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
export function brapiRecord(payload){
  const item=payload?.results?.[0];
  if(!item)return null;
  return item?.data&&typeof item.data==='object'?item.data:item;
}
export function normalizeBrapiHistory(payload,symbol,requestedInterval=null){
  const record=brapiRecord(payload);
  const raw=record?.historicalDataPrice;
  if(!Array.isArray(raw)||!raw.length)throw new Error(`brapi: histórico indisponível para ${symbol}`);
  const series=raw.map(p=>{
    const input=p.date??p.timestamp;
    const v=Number(input);
    const d=Number.isFinite(v)?new Date(v<1e12?v*1000:v):new Date(input);
    return {time:Number.isNaN(d.getTime())?null:d.toISOString(),close:number(p.close),adjustedClose:number(p.adjustedClose),open:number(p.open),high:number(p.high),low:number(p.low),volume:number(p.volume)};
  }).filter(p=>p.time&&p.close!==null).sort((a,b)=>a.time.localeCompare(b.time));
  if(!series.length)throw new Error(`brapi: histórico sem datas ou fechamentos válidos para ${symbol}`);
  return {symbol,series,interval:record.usedInterval||requestedInterval,source:'brapi · histórico',asOf:series.at(-1).time,currency:symbol==='^BVSP'?'PTS':'BRL',delayed:true,sourceUrl:'https://brapi.dev/docs/acoes/historico'};
}
export function normalizeAwesomeQuotes(payload,now=new Date().toISOString()){
  return [['USDBRL','Dólar americano','USD/BRL'],['EURBRL','Euro','EUR/BRL'],['BTCBRL','Bitcoin','BTC/BRL']].map(([key,name,symbol])=>{
    const r=payload?.[key];
    const price=number(r?.bid);
    const timestamp=number(r?.timestamp);
    const asOf=timestamp?new Date(timestamp<1e12?timestamp*1000:timestamp).toISOString():null;
    return {symbol,name,price,ask:number(r?.ask),changePercent:number(r?.pctChange),change:number(r?.varBid),high:number(r?.high),low:number(r?.low),asOf,currency:'BRL',source:price===null?'indisponível':'AwesomeAPI',updatedAt:now,error:price===null?'Par não disponível nesta resposta':null};
  });
}
export function normalizeAwesomeHistory(payload,symbol){
  const series=(Array.isArray(payload)?payload:[]).map(r=>{
    const ts=number(r.timestamp),close=number(r.bid);
    const time=ts?new Date(ts<1e12?ts*1000:ts).toISOString():null;
    return {time,close};
  }).filter(p=>p.time&&p.close!==null).sort((a,b)=>a.time.localeCompare(b.time));
  if(!series.length)throw new Error(`AwesomeAPI: histórico indisponível para ${symbol}`);
  return {symbol,series,source:'AwesomeAPI',asOf:series.at(-1).time,currency:'BRL',sourceUrl:'https://docs.awesomeapi.com.br/api-de-moedas'};
}
