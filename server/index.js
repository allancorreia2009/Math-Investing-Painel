import {createIfDataProvider} from './providers/ifdata.js';
import {CVM_ISSUERS} from './providers/cvm-issuers.js';
import {compareFixedIncome} from './intelligence/fixed-comparison.js';
import {buildRadarRecord} from './intelligence/radar-record.js';
import {createYahooProvider} from './providers/yahoo.js';
import {preferPrimaryWithHedge} from './providers/hedged-request.js';
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import {rateLimit as createRateLimit,ipKeyGenerator} from 'express-rate-limit';
import Parser from 'rss-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {loadCvmSnapshots} from './providers/analysis-data.js';
import {createHttpClient} from './providers/http-client.js';
import {normalizeBrapiHistory,normalizeAwesomeQuotes,normalizeAwesomeHistory} from './providers/market-normalizers.js';

const app = express();
const localBrowser = process.argv.includes('--local-browser');
const serverless = process.env.MATH_SERVERLESS === 'true';
const port = localBrowser ? 0 : Number(process.env.PORT || 3001);
const brapiKey = process.env.BRAPI_API_KEY || process.env.BRAPI_TOKEN || '';
const awesomeKey = process.env.AWESOME_API_KEY || '';
const fredKey = process.env.FRED_API_KEY || '';
import {createFredProvider} from './providers/fred.js';
import {createBrapiFinancialProvider} from './providers/brapi-financials.js';
import {createFundamentalService} from './providers/analysis-data.js';
import {normalizeBrapiLogo} from '../src/lib/asset-logo.js';
const rss = new Parser({ timeout: 9000,customFields:{item:[['imagem-destaque','coverImage'],['media:thumbnail','mediaThumbnail'],['media:content','mediaContent']]}});

// Símbolos permitidos: impede que o proxy seja usado para consultar URLs arbitrárias.
import {BRAZIL_STOCKS} from '../src/lib/market-catalog.js';
const STOCKS=BRAZIL_STOCKS;
const DASHBOARD_TICKERS=7; // Consultas graduais protegem a cota gratuita; demais ativos sob demanda.
const INDICES = [
  { symbol: '^BVSP', name: 'Ibovespa', short: 'IBOV', currency: 'PTS', place: 'Brasil' },
  { symbol: '^GSPC', name: 'S&P 500', short: 'S&P 500', currency: 'PTS', place: 'Estados Unidos' },
  { symbol: '^IXIC', name: 'Nasdaq Composite', short: 'NASDAQ', currency: 'PTS', place: 'Estados Unidos' },
  { symbol: '^DJI', name: 'Dow Jones', short: 'DOW', currency: 'PTS', place: 'Estados Unidos' },
  { symbol: 'BZ=F', name: 'Petróleo Brent (spot FRED)', short: 'BRENT', currency: 'USD', place: 'Commodities' },
  { symbol: 'GC=F', name: 'Ouro', short: 'OURO', currency: 'USD', place: 'Commodities' },
  { symbol: '^VIX', name: 'Índice de volatilidade', short: 'VIX', currency: 'PTS', place: 'Estados Unidos' }
];
const ALL = new Set([...STOCKS.map(s => s.symbol), ...INDICES.map(s => s.symbol), 'USD-BRL', 'EUR-BRL', 'BTC-BRL']);
const cache = new Map();
// 1 requisição brapi em trânsito por vez: respeita a concorrência do plano gratuito.
let brapiChain=Promise.resolve();
function limitedBrapi(action){const task=brapiChain.then(action);brapiChain=task.catch(()=>{});return task;}
const providerIssues=new Map();
function issue(provider,message){providerIssues.set(provider,{message,at:nowISO()});}
function clearIssue(provider){providerIssues.delete(provider);}
const pending = new Map();
const nowISO = () => new Date().toISOString();
const num = v => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v))) ? null : Number(v);
const strip = e => String(e?.message || e || 'Falha na fonte').replace(/Bearer\s+[^\s]+/gi, 'Bearer [oculto]').slice(0, 140);

// Estatísticas por provedor: diagnósticos baseados em chamadas REALMENTE realizadas.
// Nunca armazena tokens, URLs completas ou conteúdo de resposta.
const providerStats=new Map();
const httpClient=createHttpClient({onEvent:event=>{
  if(event.provider==='other')return;
  const old=providerStats.get(event.provider)||{successes:0,failures:0};
  providerStats.set(event.provider,{
    ...old,successes:old.successes+(event.ok?1:0),failures:old.failures+(event.ok?0:1),
    lastCheckedAt:nowISO(),lastSuccessAt:event.ok?nowISO():old.lastSuccessAt||null,
    lastFailureAt:event.ok?old.lastFailureAt||null:nowISO(),
    lastHttpStatus:event.status,lastLatencyMs:event.elapsedMs,
    lastError:event.ok?null:event.error
  });
}});
const request=(...args)=>httpClient.request(...args);
const yahoo=createYahooProvider(request);
// Uso de cache com validade máxima do último resultado: preço antigo nunca vira cotação 'atual'.
function maxStaleFor(key){
  if(/^stock:|^index:|^forex$|^history:|^forecast:/.test(key))return 3*60*60_000;
  if(/^news:/.test(key))return 6*60*60_000;
  if(/^macro$|^fixed:/.test(key))return 48*60*60_000;
  if(/^fundamentals:/.test(key))return 7*24*60*60_000;
  return 24*60*60_000;
}
async function remember(key,ttlMs,fn){
  const item=cache.get(key);
  const elapsed=item?Date.now()-item.ts:Infinity;
  if(item&&elapsed<ttlMs)return item.data;
  if(pending.has(key))return pending.get(key);
  const work=(async()=>{
    try{
      const data=await fn();
      cache.set(key,{data,ts:Date.now()});
      if(cache.size>350)cache.delete(cache.keys().next().value);
      return data;
    }catch(error){
      if(item&&elapsed<=maxStaleFor(key))return {...item.data,stale:true,staleSince:new Date(item.ts).toISOString(),staleReason:strip(error)};
      throw error;
    }finally{pending.delete(key)}
  })();
  pending.set(key,work);
  return work;
}
function responseError(res, err) { res.status(503).json({error:'Fonte temporariamente indisponível', detail:strip(err), updatedAt:nowISO()}); }

function fromBrapi(item, symbol) {
  const r = item?.data || item;
  if (!r || num(r.regularMarketPrice) === null) throw new Error(`Sem cotação: ${symbol}`);
  return {
    symbol, logoUrl:normalizeBrapiLogo(r.logoUrl || r.logourl), price:num(r.regularMarketPrice), change:num(r.regularMarketChange),
    changePercent:num(r.regularMarketChangePercent), currency:r.currency || 'BRL',
    volume:num(r.regularMarketVolume), dayHigh:num(r.regularMarketDayHigh),
    dayLow:num(r.regularMarketDayLow), marketCap:num(r.marketCap), trailingPe:num(r.priceEarnings),
    fiftyTwoWeekHigh:num(r.fiftyTwoWeekHigh), fiftyTwoWeekLow:num(r.fiftyTwoWeekLow),
    asOf: typeof r.regularMarketTime === 'number' ? new Date(r.regularMarketTime < 1e12 ? r.regularMarketTime * 1000 : r.regularMarketTime).toISOString() : (r.regularMarketTime || null),
    source:'brapi', delayed:true
  };
}
async function brapiQuote(symbol, isSettled=()=>false) {
  const url = `https://brapi.dev/api/quote/${encodeURIComponent(symbol)}`;
  const headers = brapiKey ? {Authorization:`Bearer ${brapiKey}`} : {};
  const data = await limitedBrapi(()=>{
    if(isSettled())throw new Error('Consulta alternativa já concluída');
    return request(url, {headers});
  });
  const item = data?.results?.[0];
  if (!item){issue('brapi','Resposta sem ativo');throw new Error('brapi: resposta sem ativo')}
  try{const result=fromBrapi(item,symbol);clearIssue('brapi');return result;}
  catch(error){issue('brapi',strip(error));throw error;}
}
async function getStock(symbol) {
  return remember(`stock:${symbol}`, 15*60e3, async()=>{
    const quote=await preferPrimaryWithHedge(
      isSettled=>brapiQuote(symbol,isSettled).catch(error=>{if(!isSettled())issue('brapi',strip(error));throw error}),
      ()=>yahoo.quote(symbol)
    ).catch(error=>{throw new Error(error.errors?.map(strip).join(' · ')||strip(error))});
    return {...quote,...(STOCKS.find(x=>x.symbol===symbol)||{}),updatedAt:nowISO()};
  });
}
async function getIndex(index) {
  return remember(`index:${index.symbol}`, 15*60e3, async()=>{
    // Somente Ibovespa tem adaptador documentado nesta fase.
    const result=index.symbol==='^BVSP'
      ? await preferPrimaryWithHedge(
          isSettled=>brapiQuote(index.symbol,isSettled).catch(error=>{if(!isSettled())issue('brapi',strip(error));throw error}),
          ()=>yahoo.quote(index.symbol)
        ).catch(error=>{throw new Error(error.errors?.map(strip).join(' · ')||strip(error))})
      : await fred.get(index.symbol);
    return {...result,...index,updatedAt:nowISO()};
  });
}
async function history(symbol,range){
  if (symbol!=='^BVSP' && !STOCKS.some(asset=>asset.symbol===symbol)) return primaryHistory(symbol,range);
  return preferPrimaryWithHedge(
    isSettled=>primaryHistory(symbol,range,isSettled),
    ()=>yahoo.history(symbol,range)
  ).catch(error=>{throw new Error(error.errors?.map(strip).join(' · ')||strip(error))});
}

async function primaryHistory(symbol,range,isSettled=()=>false){
  if(['USD-BRL','EUR-BRL','BTC-BRL'].includes(symbol)){
    const days={'1d':1,'5d':5,'1mo':30,'3mo':90,'6mo':180,'1y':360}[range]||30;
    try{
      const data=await requestAwesome(`https://economia.awesomeapi.com.br/json/daily/${symbol}/${days}`);
      return normalizeAwesomeHistory(data,symbol);
    }catch(error){
      // Apenas USD: série oficial SGS 1 em substituição, com aviso de metodologia distinta.
      if(symbol!=='USD-BRL')throw error;
      const rows=await seriesBCB(1,Math.max(2,Math.min(days+5,390)));
      const series=rows.map(row=>({time:parseBcbDate(row.data),close:row.value})).filter(p=>p.time&&p.close!==null).sort((a,b)=>a.time.localeCompare(b.time));
      if(!series.length)throw error;
      return {symbol,series,source:'Banco Central · SGS 1 (referência diária; fallback)',
        sourceUrl:'https://dadosabertos.bcb.gov.br/dataset/1-taxa-de-cambio---livre---dolar-americano-venda',
        asOf:series.at(-1).time,currency:'BRL',delayed:true,warning:'AwesomeAPI indisponível. Série alternativa não representa o mesmo preço intradiário.'};
    }
  }
  if(['^GSPC','^IXIC','^DJI','BZ=F','^VIX'].includes(symbol))return fred.history(symbol,range);
  if(!/^[A-Z0-9]{4}\d{1,2}$/.test(symbol)&&symbol!=='^BVSP')
    throw new Error('Sem fonte documentada para o histórico deste ativo');
  const headers=brapiKey?{Authorization:`Bearer ${brapiKey}`} : {};
  const interval=range==='1d'?'5m':range==='5d'?'30m':'1d';
  const queryHistory = window => limitedBrapi(() => {
    if(isSettled())throw new Error('Consulta alternativa já concluída');
    return request(`https://brapi.dev/api/quote/${encodeURIComponent(symbol)}?range=${window}&interval=${interval}`,{headers});
  });
  const data = await queryHistory(range);
  const record = data?.results?.[0]?.data ?? data?.results?.[0];
  if (range !== '1d' || record?.historicalDataPrice?.length) {
    return normalizeBrapiHistory(data, symbol, interval);
  }

  const fallback = normalizeBrapiHistory(await queryHistory('5d'), symbol, interval);
  const sessionDate = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo'});
  const lastSession = sessionDate.format(new Date(fallback.asOf));
  const series = fallback.series.filter(point => sessionDate.format(new Date(point.time)) === lastSession);
  return {...fallback, series, warning:'Sem candles na consulta de um dia. Exibindo a última sessão disponível.'};
}

const NEWS_CATEGORIES={
  all:{gdelt:'(Ibovespa OR Petrobras OR Selic OR "Banco Central") sourcelang:portuguese',rss:'(Ibovespa OR bolsa de valores OR Selic OR economia mundial) when:3d'},
  brasil:{gdelt:'(Ibovespa OR Selic OR inflação OR "Banco Central") sourcelang:portuguese',rss:'(Ibovespa OR Banco Central OR Selic OR economia brasileira) when:5d'},
  empresas:{gdelt:'(Petrobras OR Vale OR "Banco do Brasil" OR dividendos) sourcelang:portuguese',rss:'(Petrobras OR Taesa OR Banco do Brasil OR Vale OR dividendos) when:5d'},
  global:{gdelt:'("Federal Reserve" OR Nasdaq OR "Wall Street") sourcelang:portuguese',rss:'(Federal Reserve OR Wall Street OR Nasdaq OR China economia) when:5d'},
  geopolitica:{gdelt:'(geopolítica OR "tarifas comerciais" OR OPEP OR petróleo) sourcelang:portuguese',rss:'(geopolítica OR tarifas comerciais OR petróleo OPEP) when:7d'}
};
const NEWS_HOST='https://news.google.com/rss/search';
import {normalizeGdeltNews,normalizeRssNews,mergeNews} from './providers/news.js';
async function publisherNews(){
  const sources=[['g1 Economia','https://g1.globo.com/rss/g1/economia/'],['Agência Brasil','https://agenciabrasil.ebc.com.br/rss/economia/feed.xml']];
  const feeds=await Promise.allSettled(sources.map(async ([publisher,url])=>{
    const feed=await rss.parseString(await request(url,{raw:true,timeout:6500}));
    return normalizeRssNews(feed.items,'all',publisher);
  }));
  const cutoff=Date.now()-7*864e5;
  const items=feeds.flatMap(feed=>feed.value||[]).filter(item=>item.imageUrl && Date.parse(item.publishedAt)>=cutoff)
    .sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
  if(!items.length)throw new Error('Sem fotos recentes nos feeds editoriais.');
  return items;
}
const newsTopics={
  brasil:/brasil|ibovespa|selic|ipca|banco central|governo federal|inflação|dólar/i,
  empresas:/empres|ações|lucro|dividendo|petrobras|nvidia|varejo|companhia/i,
  global:/china|eua|estados unidos|federa[l]? reserve|europa|wall street|ásia/i,
  geopolitica:/guerra|tarifa|sanções|opep|conflito|geopolítica/i
};
async function newsFor(category){
  const selected=Object.hasOwn(NEWS_CATEGORIES,category)?category:'all';
  return remember(`news:v2:${selected}`, 15*60e3, async()=>{
    const query=NEWS_CATEGORIES[selected];
    const publishers=remember('news:publishers',15*60e3,publisherNews).catch(()=>[]);
    let imageStories=[],rssStories=[],failures=[];
    try{
      const params=new URLSearchParams({query:query.gdelt,mode:'artlist',format:'json',maxrecords:'30',timespan:'5d',sort:'datedesc'});
      const data=await request(`https://api.gdeltproject.org/api/v2/doc/doc?${params}`,{timeout:9500});
      imageStories=normalizeGdeltNews(data,selected);
    }catch(error){failures.push(`GDELT: ${strip(error)}`);}
    // RSS continua como backup, sem scraping de notícias e sem fotos atribuídas por aproximação.
    if(imageStories.length<12){
      try{
        const url=`${NEWS_HOST}?q=${encodeURIComponent(query.rss)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
        const xml=await request(url,{raw:true,timeout:9500});
        const feed=await rss.parseString(xml);
        rssStories=normalizeRssNews(feed.items||[],selected);
      }catch(error){failures.push(`Google Notícias: ${strip(error)}`);}
    }
    const recent=(await publishers).filter(item=>selected==='all'||newsTopics[selected]?.test(item.title))
      .map(item=>({...item,category:selected}));
    const items=mergeNews([...recent.slice(0,8),...imageStories],rssStories,22);
    if(!items.length)throw new Error(failures.join('; ')||'Nenhum artigo encontrado');
    return {items,source:[...new Set(items.map(item=>item.provider))].join(' / '),imageSource:'Foto vinculada à matéria no feed de origem',updatedAt:nowISO(),partial:failures.length>0};
  });
}

function parseBcbDate(value){const m=String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}T12:00:00Z`:null;}
let awesomeTokenRejected=false;
async function requestAwesome(rawUrl){
  const url=new URL(rawUrl);
  if(awesomeKey&&!awesomeTokenRejected)url.searchParams.set('token',awesomeKey);
  try{
    const response=await request(url.toString());
    if(!awesomeTokenRejected)clearIssue('AwesomeAPI');
    return response;
  }catch(error){
    if(awesomeKey&&!awesomeTokenRejected&&[401,403].includes(error?.status)){
      // Fallback público é documentado pela AwesomeAPI. Não reenvia um token inválido.
      awesomeTokenRejected=true;
      url.searchParams.delete('token');
      issue('AwesomeAPI','Chave recusada; tentando acesso público permitido pelo provedor. Atualize seu token.');
      return request(url.toString());
    }
    throw error;
  }
}
async function bcbDollarFallback(){
  const rows=await seriesBCB(1,2);
  const last=rows.at(-1),prev=rows.at(-2);
  return {symbol:'USD/BRL',name:'Dólar (referência oficial BCB)',price:last?.value??null,
    changePercent:last?.value&&prev?.value?100*(last.value/prev.value-1):null,
    asOf:last?.data?parseBcbDate(last.data):null,source:'Banco Central · SGS 1 (referência diária)',delayed:true,
    sourceUrl:'https://dadosabertos.bcb.gov.br/dataset/1-taxa-de-cambio---livre---dolar-americano-venda',
    updatedAt:nowISO()};
}
async function getForex(){
  return remember('forex',90e3,async()=>{
    let items,warning=null;
    try{
      const response=await requestAwesome('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL');
      items=normalizeAwesomeQuotes(response,nowISO());
      if(!items.some(item=>item.price!==null))throw new Error('AwesomeAPI: resposta sem valores válidos');
      warning=providerIssues.get('AwesomeAPI')?.message||null;
    }catch(error){
      warning=strip(error);
      issue('AwesomeAPI',warning);
      items=normalizeAwesomeQuotes({},nowISO());
    }
    // Recuperação INDIVIDUAL: um par ausente não elimina as cotações válidas dos outros.
    const usd=items.find(item=>item.symbol==='USD/BRL');
    if(!usd||usd.price===null){
      try{
        const fallback=await bcbDollarFallback();
        items=items.map(item=>item.symbol==='USD/BRL'?fallback:item);
      }catch(error){warning=`${warning||'AwesomeAPI incompleta'}; BCB: ${strip(error)}`;}
    }
    return {items,source:'AwesomeAPI (parcial quando indicado) / Banco Central (fallback USD)',warning,
      partial:items.some(item=>item.price===null),updatedAt:nowISO()};
  });
}
async function seriesBCB(code, amount=13){
  const data=await request(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${code}/dados/ultimos/${amount}?formato=json`);
  if(!Array.isArray(data)||!data.length)throw new Error(`Série ${code} vazia`);
  return data.map(x=>({...x,value:num(String(x.valor).replace(',','.'))})).filter(x=>x.value!==null);
}
async function getMacro(){
  return remember('macro', 12*60e3, async()=>{
    const [selic,ipca,cdi]=await Promise.allSettled([seriesBCB(432,2),seriesBCB(433,13),seriesBCB(12,2)]);
    const ok = r=>r.status==='fulfilled'?r.value:null;
    const s=ok(selic),i=ok(ipca),c=ok(cdi);
    const acc=i&&i.length>=12?(i.slice(-12).reduce((v,x)=>v*(1+x.value/100),1)-1)*100:null;
    const [fed,tenYear]=await Promise.allSettled([fred.get('FEDFUNDS'),fred.get('DGS10')]);
    return {fedFunds:fed.status==='fulfilled'?fed.value:null,usTreasury10y:tenYear.status==='fulfilled'?tenYear.value:null,selic:s?{value:s.at(-1).value,asOf:s.at(-1).data}:null,
      ipca:i?{value:i.at(-1).value,asOf:i.at(-1).data,acc12m:acc}:null,
      cdi:c?{value:c.at(-1).value,asOf:c.at(-1).data}:null,
      source:'Banco Central do Brasil · SGS',updatedAt:nowISO()};
  });
}

import {PLAN_ASSETS,validatePlannerInput,createPlannerReport} from './intelligence/planner.js';
import {simulateFixedIncome,validateFixedInput,TAX_SOURCES,FIXED_PRODUCTS} from './intelligence/fixed-income.js';
import { analyzeSeries, classifyAnalysis } from './intelligence/technical.js';
import {buildForecast,parseDay} from './intelligence/forecast.js';
import { assessFundamentals } from './intelligence/fundamental.js';
import { assessPreliminary } from './intelligence/preliminary.js';
import { getPrisma, disconnectPrisma } from './db.js';
import { createLogger } from './logger.js';
const log=createLogger('api');
const fred=createFredProvider({key:fredKey,request});
const brapiFinancial=createBrapiFinancialProvider({key:brapiKey,request:(...args)=>limitedBrapi(()=>request(...args))});
const financialService=createFundamentalService({getStock,getFinancial:brapiFinancial,remember,getRegulatoryBanking:createIfDataProvider(request,remember)});
app.disable('x-powered-by');
// No Netlify Functions (serverless-http) req.ip chega indefinido; usa o IP repassado pela CDN.
function clientIp(req){
  const header=req.headers['x-nf-client-connection-ip']||req.headers['x-forwarded-for']||'';
  const ip=String(Array.isArray(header)?header[0]:header).split(',')[0].trim()||req.ip||req.socket?.remoteAddress||'';
  return ip?ipKeyGenerator(ip):'anonymous';
}
const rateLimit=(options)=>createRateLimit({keyGenerator:clientIp,validate:{ip:false,trustProxy:false,xForwardedForHeader:false,keyGeneratorIpFallback:false},...options});
app.use(helmet({contentSecurityPolicy:false}));
app.use('/api', rateLimit({windowMs:60_000,limit:100,standardHeaders:'draft-8',legacyHeaders:false}));
app.use(express.json({limit:'64kb'}));
app.get('/api/status',(req,res)=>res.json({ok:true,service:'Math Investing API',brapiConfigured:Boolean(brapiKey),awesomeConfigured:Boolean(awesomeKey),fredConfigured:Boolean(fredKey),
  updatedAt:nowISO(),providerIssues:Object.fromEntries(providerIssues),providers:['brapi','AwesomeAPI (fallback público)','BCB/SGS','FRED (chave opcional)','CVM DFP/ITR (importação)','GDELT DOC 2.0 / Google Notícias RSS']}));
const SOURCE_META={
  brapi:{name:'brapi',purpose:'Ações e Ibovespa',configured:()=>Boolean(brapiKey)},
  awesome:{name:'AwesomeAPI',purpose:'Dólar, euro e Bitcoin (acesso público ou token)',configured:()=>true},
  bcb:{name:'Banco Central',purpose:'Selic, IPCA, CDI e referência de câmbio',configured:()=>true},
  fred:{name:'FRED',purpose:'Séries e índices internacionais (fechamento)',configured:()=>Boolean(fredKey)},
  gdelt:{name:'GDELT',purpose:'Notícias econômicas',configured:()=>true},
  news:{name:'Google Notícias RSS',purpose:'Manchetes',configured:()=>true}
};
function providersStatus(){
  return Object.entries(SOURCE_META).map(([id,meta])=>{
    const stats=providerStats.get(id)||{};
    const configured=meta.configured();
    const activeIssue=providerIssues.get(id==='awesome'?'AwesomeAPI':id)?.message;
    const state=!configured?'needs-key':stats.lastHttpStatus===429?'limited':stats.lastError?'error':activeIssue&&stats.lastSuccessAt?'degraded':activeIssue?'error':stats.lastSuccessAt?'ok':'untested';
    return {id,name:meta.name,purpose:meta.purpose,state,configured,
      lastCheckedAt:stats.lastCheckedAt||null,lastSuccessAt:stats.lastSuccessAt||null,
      lastHttpStatus:stats.lastHttpStatus??null,lastLatencyMs:stats.lastLatencyMs??null,
      successes:stats.successes||0,failures:stats.failures||0,
      warning:providerIssues.get(meta.name)?.message||providerIssues.get(id==='awesome'?'AwesomeAPI':id)?.message||stats.lastError||null};
  });
}
// Importador oficial opcional: exige clique explícito no próprio computador.
// Sem shell, parâmetros externos ou leitura de tokens. Não é exposto em hospedagens públicas.
const cvmImport={state:'idle',step:null,startedAt:null,finishedAt:null,logs:[],error:null};
const cvmJobLog=line=>{
  const cleaned=String(line||'').replace(/([?&](?:token|api_key|password)=)[^&\s]+/gi,'$1[oculto]').trim();
  if(cleaned)cvmImport.logs=[...cvmImport.logs,cleaned.slice(0,220)].slice(-10);
};
const localOriginAllowed=req=>{
  // Origin enviado pelo navegador impede que outro site acione download no PC.
  const origin=String(req.get('origin')||'');
  const ownOrigin = localBrowser && origin === `http://127.0.0.1:${req.socket.localPort}`;
  if(origin && !ownOrigin && !/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::(?:5173|5174|3001))?$/i.test(origin))return false;
  const ip=String(req.socket.remoteAddress||'');
  return ['::1','127.0.0.1','::ffff:127.0.0.1'].includes(ip);
};
function cvmImportSnapshot(){
  const files=loadCvmSnapshots();
  const records=files.flatMap(f=>Array.isArray(f.records)?f.records:[]);
  const symbols=['PETR4','VALE3','BBAS3','ITUB4','TAEE11'];
  const bySymbol=Object.fromEntries(symbols.map(symbol=>{
    const matches=records.filter(r=>r.symbol===symbol&&r.publicationDate);
    matches.sort((a,b)=>String(b.periodEnd).localeCompare(String(a.periodEnd)));
    return [symbol,{records:matches.length,latestPeriod:matches[0]?.periodEnd||null,
      latestPublishedAt:matches[0]?.publicationDate||null}];
  }));
  return {import:{...cvmImport},sources:files.map(f=>({type:f.documentType,year:f.year,importedAt:f.importedAt,records:f.records?.length||0})),bySymbol};
}
app.get('/api/cvm/status',(req,res)=>{res.set('Cache-Control','no-store');res.json(cvmImportSnapshot())});
app.post('/api/cvm/import',rateLimit({windowMs:20*60_000,limit:5,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(serverless||process.env.NODE_ENV==='production'||!localOriginAllowed(req))return res.status(403).json({error:'Importação permitida somente no aplicativo local (localhost).'});
  if(cvmImport.state==='running')return res.status(409).json({error:'Importação já está em andamento.'});
  const mode=req.body?.mode||'recent';
  if(!['recent','annual'].includes(mode))return res.status(400).json({error:'Modo de importação inválido.'});
  const year=new Date().getFullYear();
  const steps=mode==='recent'?[{year:year-1,type:'dfp'},{year,type:'itr'}]:[{year:year-2,type:'dfp'}];
  cvmImport.state='running';cvmImport.step=null;cvmImport.startedAt=nowISO();
  cvmImport.finishedAt=null;cvmImport.error=null;cvmImport.logs=[];
  res.status(202).json({state:'running',message:'Importação CVM iniciada no computador local.'});
  const entry=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../scripts/import-cvm.js');
  function next(index){
    if(index>=steps.length){
      cvmImport.state='success';cvmImport.finishedAt=nowISO();cvmImport.step=null;
      cvmJobLog('Arquivos importados. Atualize o Radar para ver os novos registros.');
      return;
    }
    const step=steps[index];
    cvmImport.step=`${step.type.toUpperCase()} ${step.year}`;
    const child=spawn(process.execPath,[entry,String(step.year),`--${step.type}`,'--refresh'],{
      cwd:path.dirname(entry)+'/..',windowsHide:true,stdio:['ignore','pipe','pipe']
    });
    for(const channel of [child.stdout,child.stderr]){
      let buffer='';
      channel?.setEncoding('utf8');
      channel?.on('data',chunk=>{
        buffer+=chunk;
        const parts=buffer.split(/\r?\n/);buffer=parts.pop()||'';
        for(const row of parts)cvmJobLog(row);
        if(buffer.length>3000){cvmJobLog(buffer);buffer='';}
      });
      channel?.on('end',()=>{if(buffer)cvmJobLog(buffer)});
    }
    child.on('error',err=>{
      cvmImport.state='error';cvmImport.error=`Falha ao iniciar importador: ${strip(err)}`;
      cvmImport.finishedAt=nowISO();
    });
    child.on('close',code=>{
      if(cvmImport.state==='error')return;
      if(code===0)next(index+1);
      else{
        cvmImport.state='error';cvmImport.finishedAt=nowISO();
        cvmImport.error=`Falha na importação ${step.type.toUpperCase()} ${step.year} (código ${code}). Consulte as últimas mensagens.`;
      }
    });
  }
  next(0);
});

app.get('/api/providers/status',(req,res)=>{
  res.set('Cache-Control','no-store');
  const cvmDirectory=serverless?path.resolve(process.cwd(),'data/cvm'):path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../data/cvm');
  let imported=false;
  try{imported=fs.existsSync(cvmDirectory)&&fs.readdirSync(cvmDirectory).some(name=>/^(?:dfp|itr)_20\d{2}\.json$/.test(name));}catch{/* diretório inacessível: diagnosticar como pendente */}
  res.json({providers:providersStatus(),cvm:{state:imported?'imported':'not-imported'},
    cache:{entries:cache.size,pending:pending.size},updatedAt:nowISO(),
    note:'Estado baseado nas últimas chamadas, não em disponibilidade permanente ou cotação em tempo real.'});
});
let lastProviderCheck=null;
app.post('/api/providers/check',rateLimit({windowMs:15*60_000,limit:4,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res)=>{
  if(lastProviderCheck&&Date.now()-lastProviderCheck.at<5*60_000)
    return res.json({...lastProviderCheck.result,cachedCheck:true});
  // Teste explícito: cada verificação pode consumir a franquia do provedor.
  const probes=[
    ['brapi',()=>brapiQuote('PETR4')],
    ['awesome',()=>requestAwesome('https://economia.awesomeapi.com.br/json/last/USD-BRL')],
    ['bcb',()=>seriesBCB(432,1)],
    ...(fredKey?[['fred',()=>fred.get('^GSPC')]]:[])
  ];
  const checks=[];
  for(const [id,probe] of probes){
    try{
      const result=await probe();
      const valid=id==='brapi'?Number.isFinite(result?.price):id==='fred'?Number.isFinite(result?.price):id==='bcb'?Array.isArray(result)&&Number.isFinite(result.at(-1)?.value):Number.isFinite(Number(result?.USDBRL?.bid));
      if(!valid)throw new Error(`${id}: resposta sem indicador válido`);
      if(id!=='awesome'||!awesomeTokenRejected)clearIssue(id==='awesome'?'AwesomeAPI':id);
      checks.push({id,state:id==='awesome'&&awesomeTokenRejected?'degraded':'ok',message:id==='awesome'&&awesomeTokenRejected?'Acesso público: token recusado':'Dados válidos recebidos',hasData:true});
    }catch(error){issue(id==='awesome'?'AwesomeAPI':id,strip(error));checks.push({id,state:error?.status===429?'limited':'error',message:strip(error),hasData:false});}
  }
  const output={checks,updatedAt:nowISO(),providers:providersStatus()};
  lastProviderCheck={at:Date.now(),result:output};
  res.set('Cache-Control','no-store');res.json(output);
});
app.get('/api/assets',(req,res)=>res.json({items:STOCKS,indices:INDICES}));
app.get('/api/quotes',async(req,res)=>{
  // Limite explícito: não consultar 48 ações em toda abertura do dashboard.
  const requestedSymbols=String(req.query.symbols||'').trim().toUpperCase();
  let universe;
  if(requestedSymbols){
    const codes=[...new Set(requestedSymbols.split(',').filter(Boolean))];
    if(codes.length>12||codes.some(sym=>!STOCKS.some(asset=>asset.symbol===sym)))return res.status(400).json({error:'Lista de ativos inválida (máximo 12 por consulta).'});
    universe=codes.map(sym=>STOCKS.find(asset=>asset.symbol===sym));
  }else{
    const limitRaw=Number(req.query.limit);
    const limit=Number.isInteger(limitRaw)&&limitRaw>=1?Math.min(STOCKS.length,limitRaw):DASHBOARD_TICKERS;
    universe=STOCKS.slice(0,limit);
  }
  const result=await Promise.allSettled(universe.map(s=>getStock(s.symbol)));
  res.json({items:result.map((r,i)=>r.status==='fulfilled'?r.value:{...universe[i],price:null,changePercent:null,error:strip(r.reason)}),total:STOCKS.length,loaded:universe.length,updatedAt:nowISO()});
});
app.get('/api/quote/:symbol',async(req,res)=>{
  const symbol=String(req.params.symbol||'').toUpperCase();
  if(!STOCKS.some(item=>item.symbol===symbol))return res.status(400).json({error:'Ativo não monitorado'});
  try{res.json(await getStock(symbol));}catch(error){responseError(res,error)}
});
app.get('/api/indices',async(req,res)=>{
  const result=await Promise.allSettled(INDICES.map(getIndex));
  res.json({items:result.map((r,i)=>r.status==='fulfilled'?r.value:{...INDICES[i],price:null,changePercent:null,error:strip(r.reason)}),updatedAt:nowISO()});
});
app.get('/api/forex',async(req,res)=>{try{res.json(await getForex())}catch(e){responseError(res,e)}});
app.get('/api/macro',async(req,res)=>{try{res.json(await getMacro())}catch(e){responseError(res,e)}});
app.get('/api/news',async(req,res)=>{try{res.json(await newsFor(String(req.query.category||'all')))}catch(e){responseError(res,e)}});

// Referências oficiais da renda fixa. CDI 4389 já é % a.a. (NÃO confundir com SGS 12, % ao dia).
async function fixedReferences(){
  return remember('fixed:references:v1',30*60_000,async()=>{
    const [cdi,selic,ipca]=await Promise.allSettled([seriesBCB(4389,2),seriesBCB(432,2),seriesBCB(433,13)]);
    function point(result,label,url){
      const row=result.status==='fulfilled'?result.value.at(-1):null;
      return row?{value:row.value,asOf:row.data,source:label,sourceUrl:url}:null;
    }
    const inflation=ipca.status==='fulfilled'&&ipca.value.length>=12?
      (ipca.value.slice(-12).reduce((acc,r)=>acc*(1+r.value/100),1)-1)*100:null;
    return {cdiAnnual:point(cdi,'BCB SGS 4389 · CDI anual',TAX_SOURCES.cdi),
      selicAnnual:point(selic,'BCB SGS 432 · Meta Selic',TAX_SOURCES.selic),
      ipcaAnnual:inflation===null?null:{value:Math.round(inflation*10000)/10000,asOf:ipca.value.at(-1).data,source:'BCB SGS 433 · IPCA acumulado 12 meses',sourceUrl:TAX_SOURCES.ipca},
      updatedAt:nowISO(),notice:'Taxas são referências históricas oficiais, NÃO taxas ofertadas hoje em títulos, CDB, LCI ou LCA.',
      assumptions:'CDI, Selic e inflação futuros mantidos constantes apenas para fins de simulação.',sources:TAX_SOURCES};
  });
}
app.get('/api/fixed-income/references',async(req,res)=>{
  try{res.json(await fixedReferences());}
  catch(e){responseError(res,e);}
});
app.get('/api/fixed-income/products',(req,res)=>res.json({items:FIXED_PRODUCTS,sources:TAX_SOURCES}));
app.post('/api/fixed-income/compare',rateLimit({windowMs:60_000,limit:25}),async(req,res)=>{
  try {
    const refs=await fixedReferences().catch(()=>null);
    res.set('Cache-Control','no-store').json(compareFixedIncome(req.body,refs));
  } catch(error) {
    if(error instanceof RangeError)return res.status(400).json({error:error.message});
    responseError(res,error);
  }
});
app.post('/api/fixed-income/simulate',rateLimit({windowMs:60_000,limit:25,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res)=>{
  const check=validateFixedInput(req.body);
  if(!check.ok)return res.status(400).json({error:'Revise os valores da simulação.',details:check.errors});
  try{
    const refs=await fixedReferences().catch(()=>({cdiAnnual:null,selicAnnual:null,ipcaAnnual:null}));
    const result=simulateFixedIncome(check.value,refs);
    res.set('Cache-Control','no-store');
    res.json(result);
  }catch(error){
    if(error instanceof RangeError)return res.status(400).json({error:error.message});
    // A ausência de uma taxa não gera um CDI / Selic inventado.
    res.status(422).json({error:String(error?.message||'Não foi possível realizar a simulação.').slice(0,180),missingReference:true});
  }
});

app.get('/api/history',async(req,res)=>{
  const symbol=String(req.query.symbol||'^BVSP').trim().toUpperCase();
  const range=String(req.query.range||'1mo');
  if(!ALL.has(symbol) || !['1d','5d','1mo','3mo','6mo','1y','5y'].includes(range))return res.status(400).json({error:'Ativo ou período inválido'});
  try { res.json(await remember(`history:${symbol}:${range}`, range==='1d'?2*60e3:15*60e3,()=>history(symbol,range))); }
  catch(e){responseError(res,e)}
});
// Fundamentos independentemente do histórico de preço. Análise nunca usa números inventados.
app.get('/api/fundamentals/:symbol',async(req,res)=>{
  const symbol=String(req.params.symbol||'').toUpperCase();
  if(!STOCKS.some(s=>s.symbol===symbol))return res.status(400).json({error:'Ativo inválido'});
  try{res.json(await financialService.get(symbol));}catch(e){responseError(res,e)}
});
async function fullAnalysis(symbol){
  const [record,hist]=await Promise.allSettled([
    financialService.get(symbol),remember(`history:${symbol}:1y`,15*60e3,()=>history(symbol,'1y'))
  ]);
  const f=record.status==='fulfilled'?record.value:null;
  const quote=f?.quote||null;
  const priceHistory=hist.status==='fulfilled'?hist.value:null;
  const technical=priceHistory?analyzeSeries(priceHistory.series):analyzeSeries([]);
  const verdict=classifyAnalysis({technical,quote:quote||{},history:priceHistory||{source:'indisponível'}});
  return {symbol,quote,logoUrl:quote?.logoUrl||null,price:quote?.price??null,changePercent:quote?.changePercent??null,
    asOf:quote?.asOf??null,technical,fundamental:f?.fundamental||assessFundamentals({symbol,sector:STOCKS.find(a=>a.symbol===symbol)?.sector}),
    observations:f?.observations||{},confidenceQuality:f?.confidenceQuality||null,
    metrics:f?.metrics||{},preliminary:f?.preliminary||assessPreliminary({symbol,sector:STOCKS.find(s=>s.symbol===symbol)?.sector}),financialApi:f?.financialApi||null,
    cvm:f?.cvm||null,...verdict,source:{quote:quote?.source||'indisponível',history:priceHistory?.source||'indisponível'},
    warnings:[record.status==='rejected'?strip(record.reason):null,hist.status==='rejected'?strip(hist.reason):null].filter(Boolean),
    analyzedAt:nowISO()};
}
async function sectorPe(asset) {
  if (!brapiKey) return null;
  return remember(`radar:sector:${asset.sector}`,15*60e3,async()=>{
    const companies=[...new Map(STOCKS.filter(peer=>peer.sector===asset.sector && CVM_ISSUERS[peer.symbol])
      .map(peer=>[CVM_ISSUERS[peer.symbol].cnpj,peer])).values()];
    if(companies.length<4)return {multiples:[]};
    const outcomes=await Promise.allSettled(companies.map(async peer=>{
      const market=await getStock(peer.symbol);
      if(market.stale||!market.asOf||Date.now()-Date.parse(market.asOf)>7*864e5||!(market.trailingPe>0))return null;
      return {cnpj:CVM_ISSUERS[peer.symbol].cnpj,value:market.trailingPe};
    }));
    return {multiples:outcomes.flatMap(result=>result.value?[result.value]:[])};
  }).then(data=>{
    const values=data.multiples.filter(value=>value.cnpj!==CVM_ISSUERS[asset.symbol]?.cnpj)
      .map(value=>value.value).sort((a,b)=>a-b);
    if(values.length<3)return null;
    return {median:(values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2};
  });
}
async function radarRecord(asset) {
  const [financial,prices,quote,dividends]=await Promise.allSettled([
    financialService.get(asset.symbol),
    remember(`history:${asset.symbol}:1y`,15*60e3,()=>history(asset.symbol,'1y')),
    getStock(asset.symbol),
    remember(`yahoo:dividends:${asset.symbol}`,24*60*60e3,()=>yahoo.dividends(asset.symbol))
  ]);
  const market=quote.status==='fulfilled'?quote.value:null;
  const peers=market?.price>0?await sectorPe(asset).catch(()=>null):null;
  return buildRadarRecord(asset,financial.value,prices.value,market,peers,dividends.value);
}
app.get('/api/radar',async(req,res)=>{
  const offset=Math.max(0,Math.min(STOCKS.length,Number.parseInt(req.query.offset,10)||0));
  const limit=Math.max(1,Math.min(12,Number.parseInt(req.query.limit,10)||6));
  try { res.json({items:await Promise.all(STOCKS.slice(offset,offset+limit).map(radarRecord)),total:STOCKS.length,offset}); }
  catch(error){ responseError(res,error); }
});
app.get('/api/radar/:symbol',async(req,res)=>{
  const asset=STOCKS.find(item=>item.symbol===req.params.symbol.toUpperCase());
  if(!asset)return res.status(404).json({error:'Ativo não monitorado'});
  try { res.json(await radarRecord(asset)); }
  catch(error){ responseError(res,error); }
});

app.get('/api/intelligence/:symbol',async(req,res)=>{
  const symbol=String(req.params.symbol||'').toUpperCase();
  if(!STOCKS.some(s=>s.symbol===symbol))return res.status(400).json({error:'Ativo não monitorado'});
  try{
    const output=await fullAnalysis(symbol);
    const db=await getPrisma();
    if(db)await db.analysisSnapshot.create({data:{symbol,score:output.score,confidence:output.confidence,status:output.classification,reasons:output.reasons,technical:output.technical,asOf:new Date(output.analyzedAt)}})
      .catch(error=>log.warn('snapshot_write_failed',{message:strip(error)}));
    res.json(output);
  }catch(error){responseError(res,error)}
});
app.get('/api/intelligence',async(req,res)=>{
  const symbols=['PETR4','VALE3','BBAS3','ITUB4','TAEE11'];
  // Promise.all: cache+fila de concorrência brapi evitam HTTP 429 por rajada.
  const items=await Promise.all(symbols.map(symbol=>fullAnalysis(symbol).catch(error=>({symbol,score:null,confidence:0,classification:'Análise inconclusiva',fundamental:assessFundamentals({symbol}),error:strip(error)}))));
  res.json({items,updatedAt:nowISO(),method:'Triagem preliminar educativa com indicadores disponíveis, separada do sinal auditado CVM/histórico/setor.'});
});
app.get('/api/intelligence/history/:symbol',async(req,res)=>{
  const symbol=String(req.params.symbol||'').toUpperCase();
  if(!STOCKS.some(s=>s.symbol===symbol))return res.status(400).json({error:'Ativo inválido'});
  const db=await getPrisma();
  if(!db)return res.status(503).json({error:'PostgreSQL não conectado',items:[]});
  try{res.json({items:await db.analysisSnapshot.findMany({where:{symbol},orderBy:{asOf:'desc'},take:50})})}
  catch(e){responseError(res,e)}
});
// Modelo estatístico exploratório. Nunca substitui valuation, aconselhamento ou ordens.
const FORECAST_SYMBOLS=new Set([...STOCKS.map(a=>a.symbol), '^BVSP', '^GSPC', '^IXIC', '^DJI', '^VIX', 'BZ=F', 'USD-BRL', 'EUR-BRL', 'BTC-BRL']);
app.get('/api/forecast',async(req,res)=>{
  const symbol=String(req.query.symbol||'^BVSP').trim().toUpperCase();
  const date=String(req.query.date||'').trim();
  if(!FORECAST_SYMBOLS.has(symbol))return res.status(400).json({error:'Ativo não suportado no módulo de previsões.'});
  if(!parseDay(date))return res.status(400).json({error:'Data inválida. Use AAAA-MM-DD.'});
  try{
    const result=await remember(`forecast:${symbol}:${date}`,15*60_000,async()=>{
      const observations=await remember(`history:${symbol}:1y`,15*60_000,()=>history(symbol,'1y'));
      return buildForecast({symbol,targetDate:date,series:observations.series,source:observations.source,
        sourceUrl:observations.sourceUrl || (symbol==='^BVSP'||STOCKS.some(a=>a.symbol===symbol)?'https://brapi.dev/docs/acoes/historico':symbol.endsWith('-BRL')?'https://docs.awesomeapi.com.br/api-de-moedas':'https://fred.stlouisfed.org/'),
        currency:observations.currency || (symbol==='^BVSP'||symbol.startsWith('^')?'PTS':symbol==='BZ=F'?'USD':'BRL')});
    });
    res.json(result);
  }catch(error){
    // Erros de acesso aos provedores são explícitos, sem simulação falsa.
    log.warn('forecast_provider_unavailable',{symbol,message:strip(error)});
    responseError(res,error);
  }
});
// Perfil enviado apenas para cálculo transitório. Não registrar req.body ou persistir dados pessoais.
app.post('/api/planner/analyze',rateLimit({windowMs:60_000,limit:8,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res)=>{
  const checked=validatePlannerInput(req.body);
  if(!checked.ok)return res.status(400).json({error:'Dados de planejamento inválidos.',details:checked.errors});
  try{
    const market=await Promise.all(PLAN_ASSETS.map(async symbol=>{
      const [quoteResult,historyResult,fundamentalResult]=await Promise.allSettled([
        getStock(symbol),
        remember(`history:${symbol}:1y`,15*60e3,()=>history(symbol,'1y')),
        financialService.get(symbol)
      ]);
      const quote=quoteResult.status==='fulfilled'?quoteResult.value:null;
      const historyData=historyResult.status==='fulfilled'?historyResult.value:null;
      if(fundamentalResult.status==='rejected')log.warn('planner_fundamentals_unavailable',{symbol,message:strip(fundamentalResult.reason)});
      return {symbol,quote,history:historyData,fundamental:fundamentalResult.status==='fulfilled'?fundamentalResult.value?.fundamental||null:null};
    }));
    res.set('Cache-Control','no-store');
    res.json(createPlannerReport(checked.value,market));
  }catch(error){responseError(res,error)}
});

app.get('/api/health',(req,res)=>res.json({ok:true,time:nowISO()}));

if(!serverless){
  const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
  if(fs.existsSync(dist)){
    app.use(express.static(dist));
    app.get('*',(req,res)=>res.sendFile(path.join(dist,'index.html')));
  }
}
// Monitoramento opt-in, servidor independente de abas abertas; sem alertas de compra nesta fase.
let monitorRunning=false;
async function monitorOnce(){
  if(monitorRunning)return;
  monitorRunning=true;
  try{
    const db=await getPrisma();
    if(!db){log.warn('monitor_skipped',{reason:'DATABASE_URL indisponível'});return;}
    for(const asset of STOCKS.filter(x=>['PETR4','VALE3','BBAS3','ITUB4','TAEE11'].includes(x.symbol))){
      try{
        const q=await getStock(asset.symbol);
        if(!Number.isFinite(q.price)||!q.asOf)continue;
        await db.asset.upsert({where:{symbol:asset.symbol},update:{name:asset.name,sector:asset.sector},create:{symbol:asset.symbol,name:asset.name,sector:asset.sector}});
        const observedAt=new Date(q.asOf);
        const previous=await db.quoteSnapshot.findFirst({where:{assetSymbol:asset.symbol,observedAt},select:{id:true}});
        if(!previous)await db.quoteSnapshot.create({data:{assetSymbol:asset.symbol,price:q.price,source:q.source,observedAt}});
      }catch(e){log.warn('monitor_asset_failed',{symbol:asset.symbol,message:strip(e)});}
    }
  }finally{monitorRunning=false;}
}
let intervalId;
if(!serverless&&process.env.MONITOR_ENABLED==='true'){
  const mins=Math.max(15,Math.min(1440,Number(process.env.MONITOR_INTERVAL_MINUTES)||30));
  intervalId=setInterval(()=>monitorOnce().catch(e=>log.error('monitor_failed',{message:strip(e)})),mins*60_000);
  monitorOnce().catch(e=>log.error('monitor_failed',{message:strip(e)}));
}
if(!serverless){
const server=app.listen({port,host:localBrowser?'127.0.0.1':undefined},()=>{
  const actualPort=server.address().port;
  log.info('server_started',{port:actualPort,brapiConfigured:Boolean(brapiKey)});
  if(localBrowser){
    const url='http://127.0.0.1:'+actualPort;
    console.log('[MATH] Abra no navegador: '+url);
    const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'});
    browser.on('error',()=>console.log('[MATH] Abra o endereco acima manualmente.'));
    browser.unref();
  }
});
process.on('SIGTERM',async()=>{if(intervalId)clearInterval(intervalId);server.close();await disconnectPrisma();});
}
export {app};
