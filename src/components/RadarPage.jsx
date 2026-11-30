import {explain,purchaseReason} from '../lib/purchase-reason.js';
import React,{useEffect,useRef,useState} from 'react';
import {Area,AreaChart,Bar,BarChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {BRAZIL_STOCKS} from '../lib/market-catalog';
import {apiGet,useData} from '../lib/useData';
import {brl,compact,decimal,pct,when} from '../lib/format';
import AssetLogo from './AssetLogo.jsx';
import './research.css';
import './suggestions.css';

const purchaseLabels={
  COMPRA:'Favorável para estudo', NEUTRO:'Aguardar', EVITAR:'Atenção aos riscos',
  POTENCIAL:'Potencial preliminar', CAUTELA:'Cautela',
  ACOMPANHAR:'Acompanhar', INSUFICIENTE:'Dados insuficientes'
};
function decision(item) {
  return item.score!=null ? item.verdict : item.preliminary?.status || 'INSUFICIENTE';
}
const categories=[...new Set(BRAZIL_STOCKS.map(asset=>asset.sector))].sort();
const date={day:'2-digit',month:'2-digit',year:'numeric'};
const format=(row)=>row.key==='dailyTurnover'?brl(row.value):decimal(row.value);
const dateOf=value=>when(value?.length===10?value+'T12:00:00Z':value,date);
function Badge({item}) {
  return <strong className="research-verdict" data-verdict={decision(item)}>{purchaseLabels[decision(item)]}{item.score!=null?` · ${item.score}/100`:item.preliminary && item.preliminary.status!=='INSUFICIENTE'?' · preliminar':''}</strong>;
}

function pillarReasons(item,rating) {
  const seen=new Set();
  return item.pillars.flatMap(pillar=>{
    const first=pillar.indicators.find(ind=>ind.rating===rating && Number.isFinite(ind.value) && !seen.has(ind.key));
    if(!first)return [];
    seen.add(first.key);
    return [explain(first)];
  });
}
function AssetDetail({symbol,close,openAsset}) {
  const item=useData('/api/radar/'+symbol,0,{resetOnUrlChange:true});
  const [period,setPeriod]=useState('1mo');
  const [chartsOpen,setChartsOpen]=useState(false);
  const [resultsOpen,setResultsOpen]=useState(false);
  const sections=useRef(null);
  const history=useData(chartsOpen?'/api/history?symbol='+symbol+'&range='+period:null,0,{resetOnUrlChange:true});
  const row=item.data;
  const regulatory=Object.entries(row?.regulatoryBanking || {});
  function toggleSections(open) {
    for(const section of sections.current.querySelectorAll('details'))section.open=open;
  }
  return <section className="research detail">
    <button type="button" className="research-back" onClick={close}>Voltar às sugestões</button>
    <header className="research-asset">
      <h2>{symbol}{row?.name && <small>{row.name}</small>}</h2>
      {row && <div><strong>{brl(row.quote?.price)}</strong> <span data-change={Math.sign(row.quote?.changePercent)}>{pct(row.quote?.changePercent)}</span>
        <small>{row.quote?.source || 'Cotação indisponível'} · {dateOf(row.quote?.asOf)}{row.quote?.stale?' · Em cache':''}</small></div>}
    </header>
    {item.loading && <p role="status">Carregando análise…</p>}
    {item.error && <p role="alert">{item.error}</p>}
    {row && <>
      <div className="research-status">
        <Badge item={row}/>
        <p>{purchaseReason(row)}</p>
        <button type="button" onClick={()=>openAsset(symbol)}>Abrir gráfico e setups</button>
      </div>
      {row.balance && <section className="research-status">
        <h3>Por que considerar ou evitar a compra?</h3>
        <p><strong>O que favorece a compra</strong> · {[...row.balance.strengths,...pillarReasons(row,100)].join(' ') || 'Ainda faltam evidências favoráveis.'}</p>
        <p><strong>O que pode dar errado</strong> · {[...new Set([...row.balance.risks,...(row.risk?[row.risk]:[]),...pillarReasons(row,0)])].join(' ') || 'Os indicadores avaliados não acionaram alerta de risco.'}</p>
        {row.research?.reason && <p><strong>Preço e rentabilidade</strong> · {row.research.reason}</p>}
        <p><strong>O que acompanhar</strong> · {row.balance.watch}</p>
        {(row.missing||row.balance.gaps.length>0) && <p><strong>Dados que faltam</strong> · {[row.missing,...row.balance.gaps].filter(Boolean).join(' ')}</p>}
        {row.balance.period && <small><a href={row.balance.source} target="_blank" rel="noreferrer">CVM · {row.balance.type}</a> · Período encerrado em {dateOf(row.balance.period)}{row.balance.type==='ITR'?' · Valores do período informado, que pode ser acumulado no ano.':''}</small>}
      </section>}
      <div className="research-data-heading">
        <h3>Dados da análise</h3>
        <div><button type="button" onClick={()=>toggleSections(true)}>Mostrar tudo</button>
        <button type="button" onClick={()=>toggleSections(false)}>Recolher tudo</button></div>
      </div>
      <div ref={sections} className="research-sections">
        {row.research && <details open>
          <summary><span>Rentabilidade histórica e preço pago</span><small>Cobertura {row.research.coverage.toLowerCase()}</small></summary>
          <p>{row.research.count} de 5 pilares com nota · {row.research.periods.length} exercícios consecutivos com dados comparáveis.</p>
          {row.research.average!==null ? <>
            <p><strong>{row.research.label}</strong> · {pct(row.research.periods[0].returnPct,false)} no último exercício e {pct(row.research.average,false)} em média entre {row.research.range}.</p>
            <p><strong>Lucro normalizado</strong> · {brl(row.research.earnings)} ao aplicar essa média à base de {row.research.basis} do último exercício.</p>
            <p><strong>P/L normalizado</strong> · {row.research.multiple!==null?decimal(row.research.multiple)+' vezes o lucro normalizado.':row.research.earnings<=0?'Sem interpretação econômica com lucro normalizado nulo ou negativo.':'Valor de mercado recente indisponível.'}</p>
            <p>{row.research.monitor}</p>
          </>:<p>Para estimar o lucro normalizado, são necessários ao menos três balanços anuais consecutivos e comparáveis, com o mais recente encerrado há até 550 dias.</p>}
          {row.research.periods.length>0 && <div className="research-scroll"><table><thead><tr><th>Exercício</th><th>Lucro líquido</th><th>{row.research.label}</th></tr></thead><tbody>{row.research.periods.map(period=><tr key={period.periodEnd}><td><a href={period.source} target="_blank" rel="noreferrer">{dateOf(period.periodEnd)}</a></td><td>{brl(period.netIncome)}</td><td>{pct(period.returnPct,false)}</td></tr>)}</tbody></table></div>}
          <small>A média inclui anos de prejuízo e atribui o mesmo peso a cada exercício. Mudanças estruturais da empresa podem reduzir a utilidade dessa referência.</small>
        </details>}
        {row.requirements && row.score===null && <details>
          <summary><span>O que falta para o veredito</span></summary>
          {!row.requirements.quoteUsable && <p>Cotação recente e válida.</p>}
          {!row.requirements.accountingUsable && <p>Demonstração anual verificável e recente da CVM.</p>}
          {row.requirements.pillars.filter(pillar=>pillar.available<pillar.minimum).map(pillar=>
            <p key={pillar.key}><strong>{pillar.label}</strong> · {pillar.available} de {pillar.minimum} necessários.
              {' '}Faltam: {pillar.missing.map(indicator=>indicator.label).join(', ')}.</p>
          )}
          {!!row.requirements.sectorIndicators.length && <p><strong>Obrigatórios no setor</strong> · {
            [...new Set(row.requirements.pillars.flatMap(pillar=>pillar.missing)
              .filter(indicator=>row.requirements.sectorIndicators.includes(indicator.key))
              .map(indicator=>indicator.label))].join(', ')}.</p>}
        </details>}
        {row.pillars.map(pillar=><details key={pillar.key} className="research-pillar">
          <summary><span>{pillar.label}</span><small>{pillar.score===null?'Sem nota':pillar.score+' / 100'}</small></summary>
          <small>Peso no score: {pillar.percent}%</small>
          {pillar.key==='valuation' && <p>P/L {decimal(row.pe)} · Mediana do setor {decimal(row.sectorMedian)} · Preço de Graham {brl(row.graham)}</p>}
          <div className="research-scroll"><table><thead><tr><th>Indicador</th><th>Valor</th><th>Referência</th><th>Leitura</th><th>Fonte e data</th></tr></thead><tbody>
          {pillar.indicators.map(ind=><tr key={ind.key}>
            <td>{ind.label}</td><td>{format(ind)}</td><td>{ind.key==='payout'?'25% a 75%':ind.key==='peVsSector'?`Até ${decimal(ind.good)}× a mediana`:`${ind.direction===1?'≥':'≤'} ${format({...ind,value:ind.good})}`}</td>
            <td>{({100:'Bom',50:'Neutro',0:'Ruim'})[ind.rating]||'—'}</td>
            <td>{ind.sourceUrl?<a href={ind.sourceUrl} target="_blank" rel="noreferrer">{ind.source||'Fonte'}</a>:ind.source||'—'} · {dateOf(ind.asOf)}</td>
          </tr>)}</tbody></table></div>
        </details>)}
        <details onToggle={event=>setChartsOpen(event.currentTarget.open)}>
          <summary><span>Histórico de preço</span></summary>
          <div className="research-strip">{[['1mo','1M'],['6mo','6M'],['1y','1A'],['5y','5A']].map(([value,label])=>
            <button type="button" key={value} aria-pressed={period===value} onClick={()=>setPeriod(value)}>{label}</button>)}
            <span>{history.data?.source || 'brapi / Yahoo Finance'} · {dateOf(history.data?.asOf)}</span></div>
          {chartsOpen && (history.data?.series?.length ? <div className="research-chart"><ResponsiveContainer><AreaChart data={history.data.series}>
            <XAxis dataKey="time" tickFormatter={dateOf} minTickGap={75}/><YAxis domain={['auto','auto']} tickFormatter={compact}/>
            <Tooltip labelFormatter={dateOf} formatter={value=>brl(value)}/><Area dataKey="close" name="Fechamento" stroke="var(--accent)" fill="var(--accent)" fillOpacity={.12} isAnimationActive={false}/>
          </AreaChart></ResponsiveContainer></div> : <p role="status">{history.loading?'Carregando preços…':history.error||'Histórico indisponível.'}</p>)}
        </details>
        <details onToggle={event=>setResultsOpen(event.currentTarget.open)}>
          <summary><span>Resultados e dividendos</span><small>CVM</small></summary>
          {resultsOpen && row.annual.length>0 && <div className="research-chart"><ResponsiveContainer>
            <BarChart data={[...row.annual].reverse()}>
              <XAxis dataKey="periodEnd" tickFormatter={value=>value.slice(0,4)}/><YAxis tickFormatter={compact}/>
              <Tooltip labelFormatter={dateOf} formatter={value=>brl(value)}/>
              <Bar dataKey="netIncome" name="Lucro líquido" fill="var(--accent-strong)" isAnimationActive={false}/>
              <Bar dataKey="dividends" name="Dividendos pagos" fill="var(--muted-2)" isAnimationActive={false}/>
            </BarChart>
          </ResponsiveContainer></div>}
          {row.annual.length ? <div className="research-scroll"><table><thead><tr><th>Exercício</th><th>Lucro líquido</th><th>Dividendos pagos</th><th>Receita</th><th>Publicação</th><th>Fonte</th></tr></thead><tbody>
          {row.annual.map(year=><tr key={year.periodEnd}><td>{dateOf(year.periodEnd)}</td><td>{brl(year.netIncome)}</td><td>{brl(year.dividends)}</td>
            <td>{brl(year.revenue)}</td><td>{dateOf(year.publicationDate)}</td>
            <td><a href={year.source} target="_blank" rel="noreferrer">CVM · {year.statementScope || 'consolidado'}</a></td></tr>)}
          </tbody></table></div>:<p>Demonstrativos anuais indisponíveis.</p>}
        </details>
        {row.provents?.annual?.length > 0 && <details>
          <summary><span>Proventos por ação</span><small>Yahoo Finance</small></summary>
          <small>Eventos por data ex. A cobertura pode diferir da série oficial de dividendos e JCP.</small>
          <div className="research-scroll"><table><thead><tr><th>Ano</th><th>Valor por ação</th><th>Eventos</th></tr></thead><tbody>
          {row.provents.annual.map(period=><tr key={period.year}><td>{period.year}</td><td>{brl(period.total,4)}</td><td>{period.events}</td></tr>)}
          </tbody></table></div>
          <small><a href={row.provents.sourceUrl} target="_blank" rel="noreferrer">{row.provents.source}</a> · {dateOf(row.provents.asOf)}</small>
        </details>}
        {(regulatory.length>0 || row.financialIssue || row.quoteIssue) && <details>
          <summary><span>Fontes e disponibilidade</span></summary>
          {regulatory.map(([key,metric])=><p key={key}>
            {key==='basel'?'Basileia prudencial':'Carteira inadimplida arrastada / carteira total'} · {pct(metric.value,false)} · <a href={metric.sourceUrl} target="_blank" rel="noreferrer">{metric.source}</a> · {dateOf(metric.asOf)}
          </p>)}
          {row.financialIssue && <p>Fundamentos brapi: {row.financialIssue}</p>}
          {row.quoteIssue && <p>Cotação: {row.quoteIssue}</p>}
        </details>}
      </div>
    </>}
    <small>Análise informativa, não é recomendação de investimento.</small>
  </section>;
}
export default function RadarPage({openAsset}) {
  const [chosen,setChosen]=useState(null);
  const [rows,setRows]=useState([]);
  const [total,setTotal]=useState(BRAZIL_STOCKS.length);
  const nextOffset=useRef(0);
  const [status,setStatus]=useState({loading:true,error:null});
  const [retry,setRetry]=useState(0);
  const [sector,setSector]=useState('');
  const [verdict,setVerdict]=useState('');
  const [yieldMin,setYieldMin]=useState('');
  const [maxPe,setMaxPe]=useState('');
  const [mode,setMode]=useState('grid');
  const [scope,setScope]=useState('suggestions');
  useEffect(()=>{
    const abort=new AbortController();
    setStatus({loading:true,error:null});
    async function loadCatalog() {
      setStatus({loading:true,error:null});
      try {
        do {
          // Carrega o primeiro ativo separadamente para exibir resultados sem esperar o lote inteiro.
          const limit=nextOffset.current===0?1:3;
          const timeout=AbortSignal.timeout(25000);
          let page;
          try{page=await apiGet(`/api/radar?offset=${nextOffset.current}&limit=${limit}`,AbortSignal.any([abort.signal,timeout]));}
          catch(error){if(timeout.aborted&&!abort.signal.aborted)throw new Error('A consulta às sugestões demorou demais. Verifique as fontes e tente novamente.');throw error;}
          if(abort.signal.aborted)return;
          if(!page.items.length && nextOffset.current<page.total)throw new Error('Lote de ações vazio. Tente novamente.');
          setRows(previous=>[...previous,...page.items]);
          setTotal(page.total);
          nextOffset.current+=page.items.length;
          if(nextOffset.current>=page.total)break;
        } while(!abort.signal.aborted);
        setStatus({loading:false,error:null});
      } catch(error) {
        if(!abort.signal.aborted)setStatus({loading:false,error:error.message});
      }
    }
    loadCatalog();
    return ()=>abort.abort();
  },[retry]);
  const suggestions=rows.filter(item=>['COMPRA','POTENCIAL'].includes(decision(item)));
  const filtered=rows.filter(item=>(scope==='all'||['COMPRA','POTENCIAL'].includes(decision(item)))&&(!sector||item.sector===sector)&&(!verdict||decision(item)===verdict)
    && (yieldMin===''||(Number.isFinite(item.yield)&&item.yield>=Number(yieldMin)))
    && (maxPe===''||(item.pe>0&&item.pe<=Number(maxPe))))
    .sort((a,b)=>(b.score??-1)-(a.score??-1)||a.symbol.localeCompare(b.symbol));
  if(chosen)return <AssetDetail key={chosen} symbol={chosen} close={()=>setChosen(null)} openAsset={openAsset}/>;
  return <section className="research">
    <header className="research-title"><div><h2>Sugestões de investimentos</h2><p className="suggestions-intro">Encontre ações para estudar e veja os dados e riscos por trás de cada análise.</p></div>
      <details><summary aria-label="Como funciona a análise">Como funciona</summary><p>A seleção usa os indicadores disponíveis. Quando há dados suficientes, a nota vai de 0 a 100 e considera cinco pilares. Uma indicação preliminar tem cobertura menor. Abra a análise para conferir os dados, as fontes e os riscos.</p></details>
    </header>
    <div className="suggestions-notice">As sugestões são automáticas e não consideram seu perfil, objetivos ou situação financeira. Confira a análise antes de decidir.</div>
    <div className="suggestions-tabs" aria-label="Exibição de investimentos"><button type="button" aria-pressed={scope==='suggestions'} onClick={()=>{setScope('suggestions');setVerdict('')}}>Sugestões para estudar <span>{suggestions.length}</span></button><button type="button" aria-pressed={scope==='all'} onClick={()=>setScope('all')}>Todas as ações <span>{rows.length}</span></button></div>
    <div className="research-strip research-filters">
      <label>Classificação<select value={verdict} onChange={e=>{const value=e.target.value;setVerdict(value);if(value&&!['COMPRA','POTENCIAL'].includes(value))setScope('all')}}><option value="">Todas</option>{Object.entries(purchaseLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>Setor<select value={sector} onChange={e=>setSector(e.target.value)}><option value="">Todos</option>{categories.map(value=><option key={value}>{value}</option>)}</select></label>
      <label>Yield mín. (%)<input type="number" min="0" value={yieldMin} onChange={e=>setYieldMin(e.target.value)}/></label>
      <label>P/L máx.<input type="number" min="0" value={maxPe} onChange={e=>setMaxPe(e.target.value)}/></label>
      <label>Visualização<select value={mode} onChange={e=>setMode(e.target.value)}><option value="grid">Grade</option><option value="table">Tabela</option></select></label>
      <label>Abrir ticker<select value="" onChange={e=>setChosen(e.target.value)}><option value="" disabled>Selecionar</option>{[...BRAZIL_STOCKS].sort((a,b)=>a.symbol.localeCompare(b.symbol)).map(asset=><option key={asset.symbol}>{asset.symbol}</option>)}</select></label>
    </div>
    {mode==='grid'?<div className="research-grid">{filtered.map(item=><article key={item.symbol}>
      <header><AssetLogo symbol={item.symbol} url={item.quote?.logoUrl}/><div><strong>{item.symbol}</strong><small>{item.name}</small></div>
      <div className="research-price"><strong>{brl(item.quote?.price)}</strong><small data-change={Math.sign(item.quote?.changePercent)}>{pct(item.quote?.changePercent)}</small></div></header>
      <Badge item={item}/>
      <p>{purchaseReason(item)}</p>
      <small>{item.quote?.source||'brapi / Yahoo Finance'} · {dateOf(item.quote?.asOf)}</small>
      <button type="button" onClick={()=>setChosen(item.symbol)}>Ver análise completa</button>
    </article>)}</div>:<div className="research-scroll"><table><thead><tr><th>Ativo</th><th>Setor</th><th>Preço</th><th>Dia</th><th>Veredito</th><th>Yield</th><th>P/L</th><th>Fonte e data</th></tr></thead><tbody>
      {filtered.map(item=><tr key={item.symbol}><td><button type="button" onClick={()=>setChosen(item.symbol)}>{item.symbol}</button></td><td>{item.sector}</td><td>{brl(item.quote?.price)}</td><td data-change={item.quote?.changePercent==null?undefined:Math.sign(item.quote.changePercent)}>{pct(item.quote?.changePercent)}</td><td><Badge item={item}/><p>{purchaseReason(item)}</p></td><td>{pct(item.yield,false)}</td><td>{decimal(item.pe)}</td><td>{item.quote?.source||'—'} · {dateOf(item.quote?.asOf)}</td></tr>)}
    </tbody></table></div>}
    {status.loading && <p role="status">{rows.length?'Carregando as próximas ações…':'Consultando as fontes para carregar a primeira ação…'}</p>}
    {status.error && <p role="alert">{status.error} <button type="button" onClick={()=>setRetry(n=>n+1)}>Tentar novamente</button></p>}
    {!status.loading && !status.error && !filtered.length && <p>{scope==='suggestions'?'Nenhuma sugestão atende aos critérios e filtros atuais. Veja todas as ações para consultar as demais análises.':'Nenhum ativo carregado atende aos filtros.'}</p>}
    <footer className="research-strip"><small>{rows.length} de {total} ações do catálogo analisadas · {filtered.length} exibidas</small></footer>
    <small>As análises usam dados sujeitos a atraso e podem mudar. Desempenho passado não garante resultados futuros.</small>
  </section>;
}
