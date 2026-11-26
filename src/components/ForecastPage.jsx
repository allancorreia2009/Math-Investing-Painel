import React,{useState,useMemo,useEffect,useRef} from 'react';
import {Area,CartesianGrid,ComposedChart,Line,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {ArrowRight,BarChart3,CalendarDays,ChartNoAxesCombined,Clock3,Info,MessageCircleQuestion,Search,ShieldAlert,RefreshCw,TrendingUp,Target,AlertCircle} from 'lucide-react';
import {useData} from '../lib/useData.js';
import AssetLogo from './AssetLogo.jsx';
import {FORECAST_ASSETS,defaultTargetDate,addDays,parseForecastQuestion} from '../lib/forecast-question.js';
import {FORECAST_TOPIC_GROUPS} from '../lib/forecast-topics.js';
import {answerForecastQuestion} from '../lib/forecast-explainer.js';
import './forecast.css';

function nfmt(v,currency='BRL'){
  if(!Number.isFinite(Number(v)))return '—';
  const opts={minimumFractionDigits:currency==='PTS'?0:2,maximumFractionDigits:currency==='PTS'?0:2};
  const str=Number(v).toLocaleString('pt-BR',opts);
  return currency==='PTS'?`${str} pts`:currency==='USD'?`US$ ${str}`:`R$ ${str}`;
}
function pfmt(v){return Number.isFinite(Number(v))?`${v>=0?'+':''}${Number(v).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})}%`:'—'}
function dateFmt(value){if(!value)return 'indisponível';const v=String(value);if(/^\d{2}\/\d{2}\/\d{4}$/.test(v))return v;if(!/^\d{4}-\d{2}-\d{2}/.test(v))return v;const [y,m,d]=v.slice(0,10).split('-');return `${d}/${m}/${y}`}
function GraphTooltip({active,payload,currency}){
  if(!active||!payload?.length)return null;
  const p=payload[0]?.payload;
  if(!p)return null;
  return <div className="mi-forecast-tooltip"><strong>{dateFmt(p.date)}</strong>
    {Number.isFinite(p.actual)&&<span>Histórico: {nfmt(p.actual,currency)}</span>}
    {p.band&&<><span>Central: {nfmt(p.median,currency)}</span><span>Faixa: {nfmt(p.band[0],currency)} a {nfmt(p.band[1],currency)}</span></>}
  </div>;
}
function ForecastGraph({data}){
  const rows=useMemo(()=>{
    if(!data?.forecast)return [];
    const output=data.historical.map(p=>({date:p.date,actual:p.actual,median:null,band:null}));
    const first=data.projection[0];
    const existing=output.find(p=>p.date===first.date);
    if(existing){existing.median=first.central;existing.band=[first.low,first.high];}
    for(const p of data.projection.slice(1))output.push({date:p.date,actual:null,median:p.central,band:[p.low,p.high]});
    return output;
  },[data]);
  const currency=data.currency;
  const values=rows.flatMap(p=>[p.actual,p.band?.[0],p.band?.[1]]).filter(Number.isFinite);
  const min=Math.min(...values),max=Math.max(...values),padding=Math.max((max-min)*0.08,max*.004);
  return <div className="mi-forecast-chart-wrap">
    <div className="mi-forecast-chart-key"><span><i className="mi-line-real"/> Histórico</span><span><i className="mi-line-center"/> Central</span><span><i className="mi-line-band"/> Faixa</span></div>
    <div className="mi-forecast-chart" role="img" aria-label="Gráfico com histórico observado e faixa de cenários simulados">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{top:12,right:12,bottom:7,left:0}}>
          <CartesianGrid vertical={false} stroke="#333" strokeDasharray="3 6"/>
          <XAxis dataKey="date" tick={{fontSize:11,fill:'#999'}} axisLine={false} tickLine={false} tickMargin={10} minTickGap={34} tickFormatter={v=>`${v.slice(8,10)}/${v.slice(5,7)}`}/>
          <YAxis domain={[Math.max(0,min-padding),max+padding]} hide/>
          <Tooltip content={<GraphTooltip currency={currency}/>}/>
          <Area type="monotone" dataKey="band" stroke="none" fill="#fff" fillOpacity={.14} isAnimationActive={false} connectNulls={false}/>
          <Line type="monotone" dataKey="actual" stroke="#f0f0f0" strokeWidth={2.3} dot={false} connectNulls={false} isAnimationActive={false}/>
          <Line type="monotone" dataKey="median" stroke="#acacac" strokeWidth={2.2} strokeDasharray="6 4" dot={false} connectNulls={false} isAnimationActive={false}/>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  </div>;
}

export default function ForecastPage({stocks=[]}){
  const [symbol,setSymbol]=useState('^BVSP');
  const [targetDate,setTargetDate]=useState(()=>defaultTargetDate());
  const [question,setQuestion]=useState('');
  const [submitted,setSubmitted]=useState({symbol:'^BVSP',date:defaultTargetDate()});
  const [asked,setAsked]=useState('');
  const [topic,setTopic]=useState('price');
  const [assumption,setAssumption]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const [nowDate,setNowDate]=useState(()=>new Date());
  const responseRef=useRef(null);
  const [activeGroup,setActiveGroup]=useState('projecoes');

  const selectedAsset=FORECAST_ASSETS.find(x=>x.symbol===submitted.symbol);
  const logoBySymbol=useMemo(()=>new Map(stocks.map(s=>[s.symbol,s.logoUrl])),[stocks]);
  const featured=['^BVSP','PETR4','VALE3','BBAS3','ITUB4','TAEE11'];
  const available=useData(`/api/forecast?symbol=${encodeURIComponent(submitted.symbol)}&date=${encodeURIComponent(submitted.date)}`,refresh);
  const needMacro=Boolean(asked)&&['macro','inflation','international','fixedIncome'].includes(topic);
  const needForex=Boolean(asked)&&topic==='exchange';
  const needFinancials=Boolean(asked)&&topic==='fundamentals'&&/^[A-Z0-9]{4}\d{1,2}$/.test(submitted.symbol);
  const needNews=Boolean(asked)&&topic==='news';
  const macroState=useData(needMacro?'/api/macro':null,refresh);
  const fxState=useData(needForex?'/api/forex':null,refresh);
  const fundamentalState=useData(needFinancials?`/api/fundamentals/${submitted.symbol}`:null,refresh);
  const newsState=useData(needNews?'/api/news?category=all':null,refresh);
  const data=!available.error && available.data?.symbol===submitted.symbol && available.data?.targetDate===submitted.date ? available.data : null;

  const request=(event)=>{
    event?.preventDefault();
    const result=question.trim()?parseForecastQuestion(question,symbol,targetDate):{symbol,date:targetDate,topic:'price',assumption:null};
    setSymbol(result.symbol);setTargetDate(result.date);
    setSubmitted({symbol:result.symbol,date:result.date});
    setTopic(result.topic);setAsked(question.trim());setAssumption(result.assumption||null);
  };
  const askExample=text=>{
    const result=parseForecastQuestion(text,symbol,targetDate);
    setQuestion(text);setAsked(text);setTopic(result.topic);setAssumption(result.assumption||null);
    setSymbol(result.symbol);setTargetDate(result.date);setSubmitted({symbol:result.symbol,date:result.date});
  };
  const activeTopics=FORECAST_TOPIC_GROUPS.find(group=>group.id===activeGroup)||FORECAST_TOPIC_GROUPS[0];
  const selectedStock=stocks.find(item=>item.symbol===submitted.symbol);
  const sector=selectedStock?.sector||FORECAST_ASSETS.find(a=>a.symbol===submitted.symbol)?.sector||null;
  const report=asked?answerForecastQuestion({
    data,topic,question:asked,
    macro:needMacro&&!macroState.error?macroState.data:null,
    forex:needForex&&!fxState.error?fxState.data:null,
    fundamental:needFinancials&&!fundamentalState.error&&fundamentalState.data?.symbol===submitted.symbol?fundamentalState.data:null,
    news:needNews&&!newsState.error?newsState.data:null,
    sector
  }):null;
  const contextError=needMacro?macroState.error:needForex?fxState.error:needFinancials?fundamentalState.error:needNews?newsState.error:null;
  const chartReady=data?.status==='ready' && Boolean(data?.forecast);
  const maxDate=addDays(nowDate,365),minDate=addDays(nowDate,1);
  const compactQuestions=(activeTopics?.questions||[]).slice(0,4);

  useEffect(()=>{setNowDate(new Date())},[]);
  useEffect(()=>{if(asked)responseRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'});},[asked]);

  return <section className="mi-forecast-page mi-forecast-page-simplified">
    <div className="mi-forecast-title mi-forecast-title-simple">
      <div>
        <span className="mi-forecast-eyebrow">PREVISÕES E CENÁRIOS</span>
        <h1>Simule um cenário</h1>
        <p>Escolha um ativo, uma data e veja a faixa estimada com o essencial.</p>
      </div>
      <span className="mi-forecast-pill"><BarChart3 size={15}/> Simulação educativa</span>
    </div>

    <form className="mi-forecast-form mi-forecast-form-simple" onSubmit={request}>
      <div className="mi-forecast-form-top simple"><div><h2>Consulta rápida</h2><p>Você pode selecionar um ativo ou fazer uma pergunta.</p></div></div>
      <div className="mi-forecast-question-row simple"><Search size={18} aria-hidden="true"/><input id="mi-forecast-question" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={250} placeholder="Ex.: Quanto pode valer PETR4 em 6 meses?"/></div>
      <div className="mi-forecast-stock-shortcuts" aria-label="Ativos em destaque">{featured.map(code=>{
        return <button key={code} type="button" className={symbol===code?'mi-forecast-stock-selected':''} onClick={()=>{setSymbol(code);setQuestion('')}} aria-pressed={symbol===code}>
          <AssetLogo symbol={code} url={logoBySymbol.get(code)}/><span>{code==='^BVSP'?'IBOV':code}</span>
        </button>;
      })}</div>
      <div className="mi-forecast-controls simple"><label>Ativo<select value={symbol} onChange={e=>setSymbol(e.target.value)}>{FORECAST_ASSETS.map(x=><option key={x.symbol} value={x.symbol}>{x.label}</option>)}</select></label>
      <label>Data<input type="date" value={targetDate} onChange={e=>setTargetDate(e.target.value)} min={minDate} max={maxDate} required/></label>
      <button type="submit" className="mi-forecast-run" disabled={!targetDate||available.loading}><ChartNoAxesCombined size={17}/>{available.loading?'Calculando...':'Ver cenário'}<ArrowRight size={16}/></button></div>
      <div className="mi-forecast-quick-dates">{[30,90,180,365].map(days=><button type="button" key={days} onClick={()=>{setTargetDate(addDays(nowDate,days));setQuestion('');setAssumption(null)}}>{days===365?'1 ano':`${days} dias`}</button>)}</div>
    </form>

    <section className="mi-forecast-library mi-forecast-library-compact" aria-label="Perguntas rápidas">
      <div className="mi-forecast-library-head compact"><div><span className="mi-forecast-eyebrow">PERGUNTAS RÁPIDAS</span><h2>Entenda mais rápido</h2></div></div>
      <div className="mi-forecast-topic-tabs" role="group" aria-label="Assuntos de previsão">{FORECAST_TOPIC_GROUPS.map(group=><button type="button" key={group.id} onClick={()=>setActiveGroup(group.id)} className={activeGroup===group.id?'mi-forecast-topic-active':''} aria-pressed={activeGroup===group.id}>{group.title}</button>)}</div>
      <div className="mi-forecast-question-grid compact">{compactQuestions.map(q=><button type="button" onClick={()=>askExample(q)} key={q}><span>{q}</span><ArrowRight size={15} aria-hidden="true"/></button>)}</div>
    </section>

    <div className="mi-forecast-output simple" aria-live="polite">
      <div className="mi-forecast-output-head"><div className="mi-forecast-asset-heading"><AssetLogo size="large" symbol={submitted.symbol} url={logoBySymbol.get(submitted.symbol)}/><div><span className="mi-forecast-eyebrow">CENÁRIO</span><h2>{selectedAsset?.label||submitted.symbol}</h2><p>Até {dateFmt(submitted.date)}</p></div></div><button className="mi-forecast-icon-button" type="button" onClick={()=>setRefresh(n=>n+1)} aria-label="Reconsultar a série histórica"><RefreshCw size={16}/> Atualizar</button></div>
      {available.loading&&!data?<div className="mi-forecast-status"><span className="loader"/>Calculando cenários...</div>:null}
      {available.error?<div className="mi-forecast-status mi-forecast-error"><ShieldAlert size={20}/><div><strong>Fonte indisponível</strong><p>{available.error}.</p></div></div>:null}
      {data && data.status!=='ready'?<div className="mi-forecast-status"><AlertCircle size={20}/><div><strong>Previsão inconclusiva</strong><p>{data.reason}</p></div></div>:null}
      {chartReady&&<>
        <div className="mi-forecast-kpis simple">
          <div><span>Hoje</span><strong>{nfmt(data.forecast.basePrice,data.currency)}</strong></div>
          <div className="mi-forecast-kpi-main"><span>Cenário central</span><strong>{nfmt(data.forecast.central,data.currency)}</strong><small>{pfmt(data.forecast.changes.central)}</small></div>
          <div><span>Faixa estimada</span><strong>{nfmt(data.forecast.low,data.currency)} — {nfmt(data.forecast.high,data.currency)}</strong></div>
        </div>
        <ForecastGraph data={data}/>
        <div className="mi-forecast-meta compact"><span><Clock3 size={14}/> {dateFmt(data.asOf)}</span><span><CalendarDays size={14}/> {data.model.estimatedTradingDays} dias úteis</span><span>Fonte: {data.source}</span></div>
      </>}
    </div>

    <div className="mi-forecast-two-col simple" ref={responseRef}>
      <div className="mi-forecast-pane compact">
        <h2><MessageCircleQuestion size={18}/> Resposta rápida</h2>
        {!asked&&<p className="mi-forecast-answer-hint compact">Escolha uma pergunta rápida ou escreva a sua.</p>}
        {asked&&report&&<div className="mi-forecast-answer compact" aria-live="polite">
          <strong>{report.title}</strong>
          <p>{report.summary}</p>
          {report.evidence.length>0&&<div className="mi-forecast-mini-points">
            {report.evidence.slice(0,3).map((item,i)=><div key={`${item.label}-${i}`} className="mi-forecast-mini-point"><span>{item.label}</span><strong>{item.value}</strong></div>)}
          </div>}
          <div className="mi-forecast-answer-split">
            <div><h4>Leitura</h4><p>{report.interpretation}</p></div>
            <div><h4>Limite</h4><p>{report.limitation}</p></div>
          </div>
          {assumption&&<small>Data interpretada: {assumption}</small>}
          {contextError&&<small>Fonte complementar indisponível: {contextError}</small>}
        </div>}
      </div>
      <div className="mi-forecast-pane compact">
        <h2><Target size={18}/> Como ler</h2>
        <div className="mi-forecast-method-summary compact">
          <div><span>Base</span><strong>{chartReady?`${data.model.sampleSize} pregões`:'Aguardando dados'}</strong></div>
          <div><span>Método</span><strong>Reamostragem histórica</strong></div>
          <div><span>Importante</span><strong>Não é preço-alvo</strong></div>
        </div>
        <div className="mi-forecast-disclaimer compact"><Info size={16}/><span>Use a projeção como referência visual. O preço real pode sair da faixa simulada.</span></div>
      </div>
    </div>
  </section>;
}
