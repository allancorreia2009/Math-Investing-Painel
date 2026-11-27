import React,{useState,useEffect,useMemo,useCallback,lazy,Suspense} from 'react';
import {
  Activity, ArrowDownLeft, ArrowDownRight, ArrowRight, ArrowUpRight,
  BarChart3, Bell, BookOpen, BriefcaseBusiness, CalendarDays, Check, ChevronDown,
  ChevronLeft, ChevronRight, CircleAlert, Clock3, Command, Compass, ExternalLink,
  Globe2, Info, Landmark, LayoutDashboard, LineChart, Menu, MoreHorizontal,
  Newspaper, Plus, RefreshCw, Search, Settings2, ShieldCheck, Sparkles, Star,
  TrendingDown, TrendingUp, Wallet, X, Zap, Building2, ArrowLeftRight, PieChart,
  DollarSign, SlidersHorizontal, Send, Trash2, Target, CircleHelp, CircleCheck, Layers, Download
} from 'lucide-react';
import MarketChart from './components/MarketChart.jsx';
import AssetLogo from './components/AssetLogo.jsx';
import {authClient} from './lib/auth.js';
const AccountModal=lazy(()=>import('./components/AccountModal.jsx'));
const IntelligenceRadar=lazy(()=>import('./components/RadarPage.jsx'));
const InvestmentPlanner=lazy(()=>import('./components/InvestmentPlanner.jsx'));
const FixedIncomePage=lazy(()=>import('./components/FixedResearch.jsx'));
const PortfolioExportModal=lazy(()=>import('./components/PortfolioExportModal.jsx'));
const ProviderDiagnostics=lazy(()=>import('./components/ProviderDiagnostics.jsx'));
import {apiGet,useData,useStored,usePortfolioQuotes} from './lib/useData.js';
import {brl,compact,decimal,finite,pct,when,money,freshness,isPositive} from './lib/format.js';

const PAGES=[
  {id:'visao',label:'Visão geral',icon:LayoutDashboard},
  {id:'mercado',label:'Mercado brasileiro',icon:LineChart},
  {id:'radar',label:'Radar de oportunidades',icon:Target},
  {id:'renda-fixa',label:'Renda fixa',icon:Landmark},
  {id:'noticias',label:'Notícias e análises',icon:Newspaper},
  {id:'carteira',label:'Minha carteira',icon:Wallet},
  {id:'planejamento',label:'Meu plano financeiro',icon:CalendarDays},
];
const EXTRA=[{id:'fontes',label:'Fontes de dados',icon:Settings2}];
const NAV_GROUPS=[
  {title:'Início',ids:['visao']},
  {title:'Acompanhar',ids:['mercado','radar','noticias']},
  {title:'Organizar',ids:['carteira','planejamento','renda-fixa']},
  {title:'Sistema',ids:['fontes']},
].map(group=>({...group,items:group.ids.map(id=>[...PAGES,...EXTRA].find(item=>item.id===id))}));
const LOGO_COLORS={BBAS3:'#efc64c',TAEE11:'#55b5b0',PETR4:'#4eab76',PETR3:'#4eab76',VALE3:'#e9a17b',ITUB4:'#ed925b',BBDC4:'#d46e7b',WEGE3:'#7c9de4',B3SA3:'#5ba7ca',ABEV3:'#9b97ec',BBSE3:'#d2a454',SUZB3:'#8fb58e',MGLU3:'#73b4ed',AXIA3:'#c6ba71'};

const Logo=AssetLogo;
function Change({value,plain=false}){
  if(!finite(value)) return <span className="muted">—</span>;
  const up=Number(value)>=0;
  return <span className={`${up?'positive':'negative'} change ${plain?'plain':''}`}>{up?<ArrowUpRight size={14}/>:<ArrowDownRight size={14}/>} {pct(value)}</span>;
}
function MiniStatus({status='ok',text}){return <span className={`small-status ${status}`}><span className="dot"/>{text}</span>}
function CardHeading({eyebrow,title,action,sub}){return <div className="card-heading"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h3>{title}</h3>{sub&&<p>{sub}</p>}</div>{action}</div>}
function EmptyState({icon:Icon=CircleAlert,title='Dados indisponíveis',description='Tente novamente em alguns minutos.',action}){
  return <div className="empty-state"><div className="empty-icon"><Icon size={24}/></div><strong>{title}</strong><p>{description}</p>{action}</div>;
}
function PageTitle({eyebrow,title,description,aside}){return <div className="page-title"><div><span className="eyebrow overline">{eyebrow}</span><h1>{title}</h1>{description&&<p>{description}</p>}</div>{aside}</div>}
function DateText(){return <>{new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric',timeZone:'America/Sao_Paulo'}).format(new Date())}</>}
function ValueCell({value,currency='BRL',digits=2}){return <>{currency==='PCT'?(finite(value)?`${decimal(value,digits)}%`:'—'):currency==='PTS'?decimal(value,digits):currency==='USD'?(finite(value)?`US$ ${decimal(value,digits)}`:'—'):brl(value,digits)}</>}

function Sidebar({page,setPage,mobileOpen,setMobileOpen}){
  useEffect(()=>{
    if(!mobileOpen) return;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const closeOnEscape=(event)=>{if(event.key==='Escape')setMobileOpen(false)};
    const closeOnDesktop=()=>{if(window.innerWidth>800)setMobileOpen(false)};
    window.addEventListener('keydown',closeOnEscape);
    window.addEventListener('resize',closeOnDesktop);
    return ()=>{document.body.style.overflow=previousOverflow;window.removeEventListener('keydown',closeOnEscape);window.removeEventListener('resize',closeOnDesktop)};
  },[mobileOpen,setMobileOpen]);
  function navTo(id){setPage(id);setMobileOpen(false);window.scrollTo({top:0,behavior:'smooth'})}
  return <>
    {mobileOpen&&<button type="button" className="sidebar-overlay" aria-label="Fechar menu de navegação" onClick={()=>setMobileOpen(false)}/>}
    <aside id="main-navigation" className={`sidebar ${mobileOpen?'sidebar-open':''}`} role={mobileOpen?'dialog':undefined} aria-modal={mobileOpen?'true':undefined} aria-label="Navegação do Math Investing">
      <button type="button" className="mobile-sidebar-close" aria-label="Fechar menu" onClick={()=>setMobileOpen(false)}><X size={20}/></button>
      <button className="logo-lockup" onClick={()=>navTo('visao')} aria-label="Math Investing: início"><img className="brand-mark" src="/favicon.svg" alt="" width="44" height="44"/><span className="brand-name"><strong>math<span>.</span></strong><small>INVESTING</small></span></button>
      <nav className="nav-list" aria-label="Menu principal">
        {NAV_GROUPS.map(group=><div key={group.title} className="nav-group">
          <p className="nav-group-label">{group.title}</p>
          {group.items.map(({id,label,icon:Icon})=><button key={id} className={`nav-link ${page===id?'selected':''}`} aria-current={page===id?'page':undefined} onClick={()=>navTo(id)}>
            <Icon size={17} strokeWidth={1.7}/><span>{label}</span>{page===id&&<span className="nav-marker"/>}
          </button>)}
        </div>)}
      </nav>
      <div className="side-bottom"><div className="research-card"><div className="research-icon"><LineChart size={19}/></div><strong>Análise de mercado</strong><p>Dados e indicadores com fontes identificadas.</p><button onClick={()=>navTo('radar')}>Abrir radar <ArrowUpRight size={15}/></button></div><div className="side-account"><span className="account-avatar">MI</span><span><strong>Investidor</strong><small>Ambiente educativo</small></span><ShieldCheck size={17} className="account-shield"/></div></div>
    </aside>
  </>;
}
function Header({onSearch,onRefresh,refreshing,updatedAt,setMobileOpen,page,apiStatus,onAccount,user}){
  const caption=PAGES.concat(EXTRA).find(p=>p.id===page)?.label || 'Math Investing';
  return <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={()=>setMobileOpen(v=>!v)} aria-controls="main-navigation" aria-label="Abrir menu"><Menu size={21}/></button><span className="breadcrumb">Math Investing</span><ChevronRight className="crumb-chevron" size={14}/><span className="breadcrumb-active">{caption}</span></div>
    <div className="topbar-right"><button className="header-search" onClick={onSearch}><Search size={16}/><span>Buscar ativo ou empresa...</span><kbd>⌘ K</kbd></button><span className="top-divider"/><div className="header-connection"><span className={`connection-light ${apiStatus?.ok?'':'offline'}`}/><span>{apiStatus?.ok?'Servidor online':'Servidor indisponível'}</span></div><button className={`icon-button refresh-button ${refreshing?'spinning':''}`} title="Atualizar dados" aria-label="Atualizar dados" onClick={onRefresh}><RefreshCw size={18}/></button><button type="button" className="account-open" onClick={onAccount} aria-label={user?'Abrir sua conta':'Entrar na conta'}>{user?'Minha conta':'Entrar'}</button></div>
  </header>;
}
function SearchModal({onClose,searchItems,onSelect}){
  const [term,setTerm]=useState('');
  useEffect(()=>{const fn=e=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[onClose]);
  const items=searchItems.filter(s=>`${s.symbol} ${s.name} ${s.sector||''}`.toLowerCase().includes(term.toLowerCase())).slice(0,9);
  return <div className="modal-backdrop search-backdrop" onMouseDown={onClose}><div className="search-modal" role="dialog" aria-modal="true" aria-label="Buscar ativos" onMouseDown={e=>e.stopPropagation()}><div className="modal-search-input"><Search size={21}/><input autoFocus aria-label="Buscar ativo ou empresa" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Buscar ticker, empresa ou índice"/><button type="button" aria-label="Fechar busca" onClick={onClose}><X size={18}/></button></div><div className="modal-results-label">{term?'RESULTADOS':'ATIVOS EM DESTAQUE'} <span>{items.length} {items.length===1?'ativo':'ativos'}</span></div><div className="modal-results">{items.length?items.map(it=><button key={it.symbol} className="modal-result" onClick={()=>onSelect(it.symbol)}><Logo symbol={it.symbol} url={it.logoUrl}/><div><strong>{it.symbol}</strong><small>{it.name}</small></div><ArrowUpRight size={16}/></button>):<div className="modal-notfound">Nenhum ativo encontrado. Tente outro nome ou ticker.</div>}</div><div className="modal-footer"><span>Selecione um ativo para ver o gráfico</span><span><kbd>ESC</kbd> fechar</span></div></div></div>;
}
function MetricCard({title,value,currency='BRL',change,tag,icon:Icon,subtitle,loading,theme='teal',onClick}){
  return <button className={`metric-card ${theme}`} onClick={onClick}><div className="metric-top"><span>{title}</span><span className="metric-icon"><Icon size={17}/></span></div><div className="metric-value">{loading&&!finite(value)?<span className="skeleton number-skeleton"/>:<ValueCell value={value} currency={currency}/>}</div><div className="metric-bottom"><Change value={change}/><span className="metric-tag">{tag||subtitle||'Mercado'}</span></div></button>;
}
function MarketTable({items=[],favorites=[],toggleFavorite,openAsset,compactView=false,limit,loading=false}){
  const [sort,setSort]=useState('market');
  const sorted=useMemo(()=>{
    let arr=[...items];
    if(sort==='high')arr.sort((a,b)=>(b.changePercent??-Infinity)-(a.changePercent??-Infinity));
    if(sort==='low')arr.sort((a,b)=>(a.changePercent??Infinity)-(b.changePercent??Infinity));
    if(sort==='fav')arr.sort((a,b)=>Number(favorites.includes(b.symbol))-Number(favorites.includes(a.symbol)));
    return limit?arr.slice(0,limit):arr;
  },[items,sort,favorites,limit]);
  return <div className="market-table-wrap"><div className="table-filters"><span className="table-indicator"><span className="tiny-dot"/> B3 · Brasil</span><div className="sort-group"><SlidersHorizontal size={14}/><select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Ordenar ações"><option value="market">Em destaque</option><option value="fav">Favoritos</option><option value="high">Maiores altas</option><option value="low">Maiores quedas</option></select></div></div>
    <div className="table-scroll"><table className="asset-table"><thead><tr><th>ATIVO</th><th>ÚLTIMO PREÇO</th><th>VARIAÇÃO</th>{!compactView&&<th>VOLUME</th>}<th>SETOR</th><th aria-label="Favoritos"/></tr></thead><tbody>
      {loading&&!items.length?Array.from({length:5},(_,i)=><tr key={i}><td><span className="skeleton row-skeleton"/></td><td><span className="skeleton row-skeleton-sm"/></td><td><span className="skeleton row-skeleton-sm"/></td>{!compactView&&<td>—</td>}<td>—</td><td>—</td></tr>):sorted.map(item=><tr key={item.symbol} onClick={()=>openAsset(item.symbol)} className="asset-row" title={`Ver ${item.symbol}`}><td data-label="Ativo"><div className="asset-name-cell"><Logo symbol={item.symbol} url={item.logoUrl}/><div><strong>{item.symbol}</strong><small>{item.name}</small></div></div></td><td className="price-cell" data-label="Preço">{brl(item.price)}</td><td data-label="Variação"><Change value={item.changePercent}/></td>{!compactView&&<td className="volume-cell" data-label="Volume">{compact(item.volume)}</td>}<td data-label="Setor"><span className="sector-tag">{item.sector}</span></td><td data-label="Favoritos"><button className={`star-button ${favorites.includes(item.symbol)?'is-favorite':''}`} title="Adicionar/remover favorito" onClick={e=>{e.stopPropagation();toggleFavorite(item.symbol)}}><Star size={17} fill={favorites.includes(item.symbol)?'currentColor':'none'}/></button></td></tr>)}
      </tbody></table></div>{!loading&&!items.some(x=>finite(x.price))&&<div className="table-warning"><CircleAlert size={15}/> Cotações temporariamente indisponíveis. Confira sua conexão ou configure BRAPI_API_KEY.</div>}</div>
}
function NewsImage({item}){
  const remote=typeof item.imageUrl==='string'&&/^https?:\/\//i.test(item.imageUrl)?item.imageUrl:null;
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[remote]);
  const illustrative=!remote||failed;
  if(illustrative)return null;
  return <div className="news-thumb"><img src={remote} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/></div>;
}
function NewsList({items=[],loading,error,max=5,layout='list'}){
  if(loading&&!items.length)return <div className="news-loading">{Array.from({length:Math.min(4,max)},(_,i)=><div className="news-placeholder" key={i}><div className="skeleton news-icon-ph"/><div><div className="skeleton news-line"/><div className="skeleton news-line short"/></div></div>)}</div>;
  if(!items.length)return <EmptyState icon={Newspaper} title="Notícias não carregadas" description={error||'A fonte RSS não respondeu nesta atualização.'}/>;
  return <div className={`news-list ${layout}`}>{items.slice(0,max).map((n,i)=><a key={n.id||i} className="news-entry" href={n.url} target="_blank" rel="noreferrer noopener"><NewsImage item={n}/><div className="news-content"><div className="news-meta"><span>{n.source||'Notícias'}</span><span className="meta-dot"/><span>{when(n.publishedAt,{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span></div><strong>{n.title}</strong>{layout==='cards'&&n.summary&&<p>{n.summary.replace(/https?:\/\/\S+/g,'').slice(0,155)}</p>}</div><ArrowUpRight className="news-arrow" size={17}/></a>)}</div>;
}
function NewsCarousel({items=[],loading,error,motion=true}){
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [interacting,setInteracting]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const entries=items.slice(0,6);
  const current=entries.length?index%entries.length:0;
  useEffect(()=>{
    const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if(!media)return;
    const update=event=>setReducedMotion(event.matches);
    media.addEventListener?.('change',update);
    return ()=>media.removeEventListener?.('change',update);
  },[]);
  useEffect(()=>{
    if(entries.length<2||paused||interacting||!motion||reducedMotion)return;
    const timer=setInterval(()=>{if(!document.hidden)setIndex(previous=>(previous+1)%entries.length)},6000);
    return ()=>clearInterval(timer);
  },[entries.length,paused,interacting,motion,reducedMotion]);
  if(!entries.length)return <NewsList items={[]} loading={loading} error={error} max={1}/>;
  const item=entries[current];
  return <div className="news-carousel news-feature-carousel" role="region" aria-roledescription="carrossel" aria-label="Notícias em destaque" onMouseEnter={()=>setInteracting(true)} onMouseLeave={()=>setInteracting(false)} onFocus={()=>setInteracting(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setInteracting(false)}}>
    <div className="news-carousel-slide" aria-live={paused||interacting?'polite':'off'} aria-atomic="true" key={item.id||current}>
      <a className="news-feature-slide" href={item.url} target="_blank" rel="noreferrer noopener"><NewsImage item={item}/><div className="news-feature-copy"><span className="news-carousel-count">EM DESTAQUE · {current+1} / {entries.length}</span><span className="news-carousel-meta">{item.source||'Notícias'} · {when(item.publishedAt,{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span><strong>{item.title}</strong><span className="news-carousel-read">Ler notícia <ExternalLink size={14}/></span></div></a>
    </div>
    {entries.length>1&&<div className="news-carousel-controls"><div className="news-carousel-dots" aria-label="Selecionar notícia">{entries.map((entry,i)=><button key={entry.id||i} type="button" className={i===current?'active':''} aria-label={`Ir para notícia ${i+1}`} aria-current={i===current?'true':undefined} onClick={()=>setIndex(i)}/>)}</div><div><button type="button" aria-label="Notícia anterior" onClick={()=>setIndex((current-1+entries.length)%entries.length)}><ChevronLeft size={18}/></button><button type="button" aria-label="Próxima notícia" onClick={()=>setIndex((current+1)%entries.length)}><ChevronRight size={18}/></button><button type="button" className="news-carousel-pause" disabled={!motion||reducedMotion} onClick={()=>setPaused(value=>!value)} aria-label={paused?'Retomar rotação automática':'Pausar rotação automática'}>{paused?'Reproduzir':'Pausar'}</button></div></div>}
  </div>;
}
function StockChartPanel({selected,setSelected,allAssets,quotes,indices,forex,range,setRange,chartData,chartLoading,chartError,chartRefresh,openPortfolio}){
  const selectedData=[...(quotes||[]),...(indices||[]),...(forex||[])].find(x=>x.symbol===selected||x.symbol.replace('/','-')===selected);
  const chartCurrency=selectedData?.currency || (selected==='^BVSP'?'PTS':'BRL');
  const popular=['^BVSP','PETR4','BBAS3','TAEE11','VALE3','USD-BRL'];
  return <section className="panel feature-panel"><div className="feature-heading"><div><span className="eyebrow">ANÁLISE DE PREÇOS</span><div className="feature-title"><h3>{selectedData?.name||({'^BVSP':'Ibovespa','USD-BRL':'Dólar comercial'}[selected])||selected}</h3><span className="symbol-badge">{selected==='^BVSP'?'IBOV':selected}</span></div><div className="quote-mainline"><strong><ValueCell value={selectedData?.price} currency={chartCurrency}/></strong><Change value={selectedData?.changePercent}/></div><div className="quote-timestamp"><Clock3 size={12}/>{selectedData?.asOf?freshness(selectedData):'Aguardando horário da cotação'} · {selectedData?.source||'Fonte pendente'}{selectedData?.delayed?' · Cotação com atraso':''}</div></div><button className="outline-btn small" onClick={openPortfolio}><Plus size={15}/> Registrar compra</button></div><div className="ticker-pills">{popular.map(sym=><button key={sym} onClick={()=>setSelected(sym)} className={sym===selected?'chosen':''}>{sym==='^BVSP'?'IBOV':sym==='USD-BRL'?'USD/BRL':sym}</button>)}</div><MarketChart data={chartData} loading={chartLoading} error={chartError} range={range} setRange={setRange} currency={chartCurrency} symbol={selected} refresh={chartRefresh}/></section>;
}
function Overview({stocks,indices,forex,news,loading,newsState,selectAsset,selected,setSelected,range,setRange,chartState,favorites,toggleFavorite,setPage,openPortfolio,motion}){
  const ibov=indices.find(v=>v.symbol==='^BVSP'),usd=forex.find(v=>v.symbol==='USD/BRL'),btc=forex.find(v=>v.symbol==='BTC/BRL');
  return <><div className="hero-head mi-editorial-hero"><div className="mi-editorial-art" aria-hidden="true"><img src="/images/skyline-monochrome.webp" alt="" width="1440" height="399" fetchPriority="high" decoding="async"/></div><div className="mi-editorial-hero-copy"><div className="hero-overline"><span className="eyebrow">Bolsa brasileira</span><span className="hero-overline-divider"/><span className="hero-date"><DateText/></span></div><h1>Painel de mercado</h1><p>Ibovespa, câmbio e ações da sua lista.</p></div><button className="primary-btn hero-action" onClick={()=>setPage('mercado')}><LineChart size={17}/> Ver mercado</button></div>
    <div className="mi-plan-home-banner"><span>Planejamento mensal</span><button type="button" onClick={()=>setPage('planejamento')}>Montar meu plano</button></div>
    <div className="metrics-grid overview-quotes">
      <MetricCard title="Ibovespa" value={ibov?.price} change={ibov?.changePercent} currency="PTS" icon={Activity} tag="B3 · índice" loading={loading} onClick={()=>selectAsset('^BVSP')}/>
      <MetricCard title="Dólar comercial" value={usd?.price} change={usd?.changePercent} icon={DollarSign} tag="USD / BRL" loading={loading} theme="blue" onClick={()=>selectAsset('USD-BRL')}/>
      <MetricCard title="Bitcoin" value={btc?.price} change={btc?.changePercent} icon={Zap} tag="BTC / BRL" theme="amber" loading={loading} onClick={()=>selectAsset('BTC-BRL')}/>
    </div>
    <div className="overview-columns"><div className="overview-column"><StockChartPanel selected={selected} setSelected={setSelected} quotes={stocks} indices={indices} forex={forex} range={range} setRange={setRange} chartData={chartState.data} chartLoading={chartState.loading} chartError={chartState.error} chartRefresh={chartState.refresh} openPortfolio={openPortfolio}/>
    <section className="panel watchlist-panel"><CardHeading title="Ações em destaque" action={<button className="link-arrow" onClick={()=>setPage('mercado')}>Ver mercado</button>}/><MarketTable items={stocks} favorites={favorites} toggleFavorite={toggleFavorite} openAsset={selectAsset} compactView limit={7} loading={loading}/></section></div>
<div className="overview-column"><section className="panel headline-panel"><CardHeading title="Em destaque"/><NewsCarousel items={news} loading={newsState.loading} error={newsState.error} motion={motion}/></section>
    <section className="panel news-panel"><CardHeading title="Mais notícias" action={<button className="link-arrow" onClick={()=>setPage('noticias')}>Ver todas</button>}/><NewsList items={news.slice(1)} loading={newsState.loading} error={newsState.error} max={6}/></section></div></div>
  </>;
}
function MarketPage({stocks,indices,forex,loading,selectAsset,selected,setSelected,range,setRange,chartState,favorites,toggleFavorite,openPortfolio,quoteCount,totalAssets,onLoadMore}){
  const [q,setQ]=useState('');const [sector,setSector]=useState('Todos');
  const sectors=['Todos',...new Set(stocks.map(x=>x.sector).filter(Boolean))];
  const filtered=stocks.filter(it=>(sector==='Todos'||it.sector===sector)&&`${it.symbol} ${it.name}`.toLowerCase().includes(q.toLowerCase()));
  const winners=[...stocks].filter(i=>finite(i.changePercent)).sort((a,b)=>b.changePercent-a.changePercent);
  return <><PageTitle eyebrow="B3 · AÇÕES BRASILEIRAS" title="Mercado brasileiro" description="Cotações, desempenho e séries históricas das principais companhias da bolsa brasileira." aside={<button className="primary-btn" onClick={openPortfolio}><Plus size={16}/> Nova posição</button>}/>
    <div className="market-kpi-row">{[...winners.slice(0,1),...winners.slice(-1)].map((it,i)=><div className="market-kpi" key={it.symbol}><span>{i?'MAIOR QUEDA NO RADAR':'MAIOR ALTA NO RADAR'}</span><div><Logo symbol={it.symbol} url={it.logoUrl}/><strong>{it.symbol}</strong><Change value={it.changePercent}/></div><small>{it.name}</small></div>)}<div className="market-kpi"><span>ATIVOS MONITORADOS</span><div><BarChart3 size={22} className="accent"/><strong>{stocks.length}</strong><span className="muted">empresas</span></div><small>Catálogo ampliado Math Investing</small></div></div>
    <div className="market-layout"><div className="panel full-market-panel"><CardHeading eyebrow="WATCHLIST" title="Todas as ações" sub="Clique em um ticker para consultar o histórico de preços."/><div className="market-searchrow"><div className="inline-search"><Search size={17}/><input placeholder="Buscar ticker ou companhia" value={q} onChange={e=>setQ(e.target.value)}/></div><select className="sector-select" value={sector} onChange={e=>setSector(e.target.value)}>{sectors.map(s=><option key={s} value={s}>{s==='Todos'?'Todos os setores':s}</option>)}</select></div>{filtered.length?<MarketTable items={filtered} favorites={favorites} toggleFavorite={toggleFavorite} openAsset={selectAsset} loading={loading}/>:<EmptyState icon={Search} title="Nenhum ativo encontrado" description="Remova filtros ou faça outra busca."/>}
      <div className="mi-market-pagination"><span>{quoteCount||0} de {totalAssets||stocks.length} cotações solicitadas · demais ativos disponíveis para pesquisa</span>{(quoteCount||0)<(totalAssets||stocks.length)&&<button type="button" className="outline-btn" onClick={onLoadMore} disabled={loading}><Plus size={15}/> Carregar próximas 10 cotações</button>}</div>
    </div>
    <StockChartPanel selected={selected} setSelected={setSelected} quotes={stocks} indices={indices} forex={forex} range={range} setRange={setRange} chartData={chartState.data} chartLoading={chartState.loading} chartError={chartState.error} chartRefresh={chartState.refresh} openPortfolio={openPortfolio}/></div>
  </>;
}
function NewsPage(){
  const categories=[['all','Todas'],['brasil','Brasil'],['empresas','Empresas'],['global','Internacional'],['geopolitica','Geopolítica']];
  const [category,setCategory]=useState('all');
  const [reloader,setReloader]=useState(0);
  const {data,loading,error}=useData(`/api/news?category=${category}`,reloader,{resetOnUrlChange:true});
  return <><PageTitle eyebrow="INTELIGÊNCIA DE MERCADO" title="Notícias e análises" description="Acompanhe fatos econômicos importantes sem perder de vista o contexto." aside={<button className="outline-btn" onClick={()=>setReloader(v=>v+1)}><RefreshCw size={15}/> Atualizar feed</button>}/>
    <div className="news-feature mi-editorial-news"><div className="mi-editorial-news-art" aria-hidden="true"><img src="/images/architecture-monochrome.webp" alt="" loading="lazy" decoding="async" width="1440" height="392"/></div><div className="mi-editorial-news-copy"><span className="feature-kicker"><span className="tiny-dot"/> RADAR DE NOTÍCIAS</span><h2>Notícias do mercado</h2><p>Notícias de fontes públicas sobre empresas, política monetária, relações internacionais e economia.</p></div><div className="news-feature-bubble">MARKET<span>INSIGHTS</span></div></div>
    <div className="panel news-page-panel"><div className="news-tabbar">{categories.map(([key,label])=><button key={key} className={category===key?'active':''} onClick={()=>setCategory(key)}>{label}</button>)}<span className="news-tabsource"><Globe2 size={14}/> Fontes de imprensa</span></div><NewsList items={data?.items||[]} loading={loading} error={error} layout="cards" max={22}/></div>
    <p className="data-footnote"><Info size={14}/> As manchetes são provenientes de um agregador externo; verifique datas, fontes originais e contexto antes de agir.</p>
  </>;
}
function PortfolioModal({onClose,onAdd,stocks,preselect}){
  const [symbol,setSymbol]=useState(stocks.some(s=>s.symbol===preselect)?preselect:'PETR4');
  const [qty,setQty]=useState('10');const [price,setPrice]=useState('');const [error,setError]=useState('');
  const stock=stocks.find(s=>s.symbol===symbol);
  useEffect(()=>{if(finite(stock?.price))setPrice(String(stock.price))},[symbol,stock?.price]);
  function submit(e){e.preventDefault();const q=Number(qty),p=Number(price);if(!Number.isFinite(q)||q<=0||!Number.isFinite(p)||p<=0){setError('Informe quantidade e preço positivos.');return}onAdd({id:Date.now()+'-'+Math.random().toString(36).slice(2,7),symbol,quantity:q,price:p,date:new Date().toISOString()});onClose()}
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="portfolio-modal" onMouseDown={e=>e.stopPropagation()}><div className="dialog-head"><div><span className="eyebrow">SIMULADOR DE INVESTIMENTOS</span><h2>Registrar uma posição</h2></div><button className="icon-button" onClick={onClose}><X size={20}/></button></div><p className="dialog-explain">Salve uma compra hipotética para acompanhar a rentabilidade. Nenhuma ordem é enviada à bolsa.</p><form onSubmit={submit}><label>Ativo<select value={symbol} onChange={e=>setSymbol(e.target.value)}>{stocks.map(s=><option key={s.symbol} value={s.symbol}>{s.symbol} · {s.name}</option>)}</select></label><div className="form-twocol"><label>Quantidade<input type="number" min="0.000001" step="any" value={qty} onChange={e=>setQty(e.target.value)}/></label><label>Preço médio pago (R$)<input type="number" min="0.01" step="any" value={price} onChange={e=>setPrice(e.target.value)}/></label></div><div className="modal-total"><span>Total investido</span><strong>{Number(qty)>0&&Number(price)>0?brl(Number(qty)*Number(price)):'—'}</strong></div>{error&&<p className="form-error">{error}</p>}<button className="primary-btn modal-submit" type="submit"><Plus size={17}/> Adicionar ao simulador</button></form><div className="dialog-note"><ShieldCheck size={15}/> Armazenamento local neste navegador. Não é uma corretora.</div></div></div>;
}
function PortfolioPage({positions,stocks,openPortfolio,openExport,removePosition}){
  const details=positions.map(pos=>{const market=stocks.find(s=>s.symbol===pos.symbol);const cost=pos.quantity*pos.price;const current=finite(market?.price)?pos.quantity*market.price:null;return {...pos,market,cost,current,pnl:current!==null?current-cost:null}});
  const totalCost=details.reduce((s,p)=>s+p.cost,0);
  const totalMark=details.length&&details.every(p=>p.current!==null)?details.reduce((s,p)=>s+p.current,0):null;
  const pnl=totalMark!==null?totalMark-totalCost:null;
  const knownMarket=details.reduce((s,p)=>s+(p.current??0),0);
  const sorted=[...details].sort((a,b)=>(b.current??b.cost)-(a.current??a.cost));
  return <><PageTitle eyebrow="GESTÃO DE PATRIMÔNIO" title="Minha carteira" description="Simule posições, acompanhe o valor de mercado e visualize a concentração dos seus ativos." aside={<div className="mi-export-toolbar"><button type="button" className="mi-export-action" onClick={openExport}><Download size={17}/> Exportar carteira</button><button className="primary-btn" onClick={openPortfolio}><Plus size={17}/> Adicionar ativo</button></div>}/>
    <div className="portfolio-disclaimer"><Info size={17}/><span>Simulador local para fins educativos. As posições não representam investimentos reais e os valores dependem da disponibilidade das cotações.</span></div>
    <div className="portfolio-metrics"><div className="portfolio-stat"><span>CAPITAL INVESTIDO</span><strong>{brl(totalCost)}</strong><small>Custo informado</small></div><div className="portfolio-stat"><span>VALOR ATUAL</span><strong>{brl(totalMark)}</strong><small>{totalMark===null&&positions.length?'Faltam cotações de alguns ativos':'Marcado a mercado'}</small></div><div className="portfolio-stat"><span>RESULTADO ACUMULADO</span><strong className={finite(pnl)?pnl>=0?'positive':'negative':''}>{brl(pnl)}</strong><small>{totalCost&&finite(pnl)?pct(100*pnl/totalCost):'Variação indisponível'}</small></div></div>
    {!positions.length?<div className="panel portfolio-empty"><div className="portfolio-empty-circle"><PieChart size={37}/></div><span className="eyebrow">COMECE POR AQUI</span><h2>Sua carteira começa com uma posição.</h2><p>Adicione uma compra simulada de BBAS3, TAEE11, Petrobras ou qualquer ativo monitorado para visualizar seu desempenho.</p><button className="primary-btn" onClick={openPortfolio}><Plus size={17}/> Criar primeira posição</button></div>
      :<div className="portfolio-layout"><section className="panel portfolio-holdings"><CardHeading eyebrow="POSIÇÕES SIMULADAS" title="Ativos da carteira" action={<span className="soft-label">{positions.length} registros</span>}/><div className="portfolio-table-scroll"><table className="asset-table portfolio-table"><thead><tr><th>ATIVO</th><th>QTD</th><th>PREÇO MÉDIO</th><th>PREÇO ATUAL</th><th>RESULTADO</th><th/></tr></thead><tbody>{sorted.map(it=><tr key={it.id}><td data-label="Ativo"><div className="asset-name-cell"><Logo symbol={it.symbol} url={it.market?.logoUrl}/><div><strong>{it.symbol}</strong><small>{it.market?.name}</small></div></div></td><td data-label="Quantidade">{decimal(it.quantity,3)}</td><td data-label="Preço médio">{brl(it.price)}</td><td data-label="Preço atual">{brl(it.market?.price)}</td><td data-label="Resultado"><span className={finite(it.pnl)?it.pnl>=0?'positive':'negative':''}>{brl(it.pnl)}</span></td><td data-label="Excluir"><button className="icon-button delete" title="Excluir posição" onClick={()=>removePosition(it.id)}><Trash2 size={16}/></button></td></tr>)}</tbody></table></div></section><section className="panel allocations"><CardHeading eyebrow="DIVERSIFICAÇÃO" title="Alocação por ativo"/><div className="allocation-list">{sorted.map(it=>{const value=it.current??it.cost;const whole=totalMark??totalCost;const percent=whole>0?100*value/whole:0;return <div className="allocation-row" key={it.id}><div><span><i style={{background:LOGO_COLORS[it.symbol]||'#75e2b7'}}/>{it.symbol}</span><strong>{decimal(percent,1)}%</strong></div><div className="allocation-track"><span style={{width:`${Math.max(0,Math.min(100,percent))}%`,background:LOGO_COLORS[it.symbol]||'#75e2b7'}}/></div></div>})}</div><p className="allocation-note">Percentuais por registro, com base nos preços disponíveis ou custos declarados quando faltar cotação.</p></section></div>}
  </>;
}
function SourcesPage({status}){
  const providers=[
    {name:'brapi.dev',label:'Ações brasileiras e Ibovespa',condition:status?.brapiConfigured? 'Chave configurada':'Modo sem chave',detail:status?.brapiConfigured?'Chave presente no servidor. Cobertura sujeita ao plano.':'Sem chave, a disponibilidade depende dos ativos gratuitos da brapi. Nenhum fallback não oficial.',url:'https://brapi.dev/docs'},
    {name:'FRED',label:'Índices globais, Brent spot e juros americanos',condition:status?.fredConfigured?'Chave configurada':'Chave opcional ausente',detail:'Observações e fechamentos históricos (não cotação ao vivo). S&P 500, Nasdaq, DJIA, Brent spot, VIX, Fed Funds e Treasury 10Y conforme licença de cada série.',url:'https://fred.stlouisfed.org/docs/api/fred/'},
    {name:'CVM',label:'DFP e ITR oficiais',condition:'Importação local',detail:'No Windows execute IMPORTAR_CVM_WINDOWS.bat; resultados contábeis aparecem no radar com período e data original.',url:'https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp'},
    {name:'AwesomeAPI',label:'Câmbio, Bitcoin e histórico de moedas',condition:status?.awesomeConfigured?'Chave configurada':'Acesso público',detail:'USD/BRL, EUR/BRL e BTC/BRL. Token inválido é informado e a API pode ser consultada publicamente; se falhar, dólar de referência do BCB.',url:'https://docs.awesomeapi.com.br/api-de-moedas'},
    {name:'Banco Central',label:'Selic, CDI e IPCA',condition:'API pública',detail:'SGS: séries oficiais 432, 12 e 433. Publicações têm periodicidades distintas.',url:'https://www.bcb.gov.br/estatisticas/sgs'},
    {name:'GDELT / Google Notícias',label:'Notícias com fotos vinculadas ao artigo e fallback editorial',condition:'Feed público',detail:'As manchetes e horários dependem de terceiros e não constituem análise editorial do MI.',url:'https://news.google.com/'}
  ];
  return <><PageTitle eyebrow="TRANSPARÊNCIA E TECNOLOGIA" title="Fontes de dados" description="Saiba exatamente de onde vem cada informação e como configurar integrações mais completas."/>
    <div className="sources-banner"><div><ShieldCheck size={26}/></div><div><strong>Os dados exibidos são consultados em fontes externas.</strong><p>Não existem preços artificiais ou resultados simulados no painel de cotações. Atrasos, limites e indisponibilidade são sinalizados.</p></div><MiniStatus status={status?.ok?'ok':'warning'} text={status?.ok?'Servidor conectado':'Servidor indisponível'}/></div>
    <ProviderDiagnostics/>
    <div className="sources-grid">{providers.map((p,i)=><div className="panel source-card" key={p.name}><div className="source-title"><div className="source-icon">{i===0?<LineChart size={22}/>:i===1?<BarChart3 size={22}/>:i===2?<ArrowLeftRight size={22}/>:i===3?<Landmark size={22}/>:<Newspaper size={22}/>}</div><span>{p.condition}</span></div><h3>{p.name}</h3><strong>{p.label}</strong><p>{p.detail}</p><a href={p.url} target="_blank" rel="noreferrer">Documentação <ExternalLink size={14}/></a></div>)}</div>
    <div className="panel settings-instructions"><div><span className="eyebrow">CONFIGURAÇÃO RECOMENDADA</span><h2>Ative a cobertura completa da B3</h2><p>Crie uma chave gratuita da brapi.dev e adicione-a ao arquivo <code>.env</code> do servidor. A chave nunca precisa ficar no frontend.</p></div><pre>{`# no arquivo .env\nBRAPI_API_KEY=sua_chave_aqui`}</pre><div className="instruction-note"><Info size={15}/> O plano gratuito pode oferecer uma ação por requisição, histórico limitado e cotações atrasadas. O backend utiliza cache para economizar chamadas.</div></div>
  </>;
}

export default function App(){
  const [page,setPage]=useState('visao');const [mobileOpen,setMobileOpen]=useState(false);const [searchOpen,setSearchOpen]=useState(false);
  const [refresh,setRefresh]=useState(0);const [selected,setSelected]=useState('^BVSP');const [range,setRange]=useState('1mo');
  const [favorites,setFavorites]=useStored('nexa-favorites',['BBAS3','TAEE11','PETR4','VALE3']);
  const [accountOpen,setAccountOpen]=useState(false);
  const [user,setUser]=useState(null);
  const motion=true;
  useEffect(()=>{
    if(!authClient)return;
    let active=true;
    authClient.auth.getSession().then(({data})=>{if(active)setUser(data.session?.user||null)});
    const {data:{subscription}}=authClient.auth.onAuthStateChange((_event,session)=>setUser(session?.user||null));
    return ()=>{active=false;subscription.unsubscribe()};
  },[]);
  const [positions,setPositions]=useStored('nexa-portfolio-v1',[]);const [portfolioOpen,setPortfolioOpen]=useState(false);const [exportOpen,setExportOpen]=useState(false);
  const [toast,setToast]=useState('');
  const [marketLimit,setMarketLimit]=useState(12);
  const assetsState=useData('/api/assets',0);
  const marketQuotes=useData(page==='mercado'?`/api/quotes?limit=${marketLimit}`:null,refresh);
  const quotes=useData('/api/quotes',refresh);const indicesState=useData('/api/indices',refresh);const forexState=useData('/api/forex',refresh);
  const overviewNews=useData(page==='visao'?'/api/news?category=all':null,refresh);const statusState=useData('/api/status',refresh);
  const chartState={...useData(page==='visao'||page==='mercado'?`/api/history?symbol=${encodeURIComponent(selected)}&range=${range}`:null,refresh,{resetOnUrlChange:true}),refresh};
  const stocks=quotes.data?.items||[];const indices=indicesState.data?.items||[];const forex=forexState.data?.items||[];
  const catalog=assetsState.data?.items||[];
  const marketLoaded=marketQuotes.data?.items||stocks;
  const marketStocks=useMemo(()=>{const rows=new Map(marketLoaded.map(a=>[a.symbol,a]));for(const a of stocks)if(!rows.has(a.symbol))rows.set(a.symbol,a);return catalog.map(a=>({...a,...(rows.get(a.symbol)||{}),logoUrl:rows.get(a.symbol)?.logoUrl??null}))},[marketLoaded,stocks,catalog]);
  const needSingleQuote=page==='mercado'&&catalog.some(s=>s.symbol===selected)&&!marketStocks.some(s=>s.symbol===selected&&Number.isFinite(s.price));
  const selectedQuote=useData(needSingleQuote?`/api/quote/${encodeURIComponent(selected)}`:null,refresh,{resetOnUrlChange:true});
  const marketWithSelected=useMemo(()=>marketStocks.map(s=>s.symbol===selected&&selectedQuote.data?{...s,...selectedQuote.data}:s),[marketStocks,selected,selectedQuote.data]);
  const portfolioSymbols=[...new Set(positions.map(x=>x.symbol))].filter(x=>catalog.some(c=>c.symbol===x));
  const portfolioQuotes=usePortfolioQuotes(portfolioSymbols,page==='carteira',refresh);
  const portfolioStocks=useMemo(()=>{const map=new Map([...stocks,...(portfolioQuotes.data?.items||[])].map(x=>[x.symbol,x]));return catalog.map(a=>({...a,...(map.get(a.symbol)||{})}))},[catalog,stocks,portfolioQuotes.data]);
  const loading=quotes.loading||indicesState.loading||forexState.loading;
  const searchItems=useMemo(()=>[...catalog.map(a=>({...a,...(stocks.find(x=>x.symbol===a.symbol)||{})})),...indices,...forex.map(f=>({...f,symbol:f.symbol.replace('/','-')}))],[catalog,stocks,indices,forex]);
  const toggleFavorite=useCallback(sym=>setFavorites(old=>old.includes(sym)?old.filter(x=>x!==sym):[...old,sym]),[setFavorites]);
  const selectAsset=useCallback(sym=>{setSelected(sym);setPage(sym==='^BVSP'||sym==='USD-BRL'||sym==='BTC-BRL'? 'visao':sym.startsWith('^')||sym.includes('=')?'visao':'mercado');setSearchOpen(false);setMobileOpen(false);window.scrollTo({top:0,behavior:'smooth'})},[]);
  useEffect(()=>{function shortcut(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearchOpen(s=>!s)}if(e.key==='Escape')setSearchOpen(false)}window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut)},[]);
  useEffect(()=>{
    const onReturn=()=>{if(!document.hidden)setRefresh(n=>n+1)};
    const id=setInterval(()=>{if(!document.hidden)setRefresh(n=>n+1)},5*60*1000);
    document.addEventListener('visibilitychange',onReturn);
    return()=>{clearInterval(id);document.removeEventListener('visibilitychange',onReturn)};
  },[]);
  useEffect(()=>{if(toast){const id=setTimeout(()=>setToast(''),2800);return()=>clearTimeout(id)}},[toast]);
  const onRefresh=()=>{setRefresh(x=>x+1);setToast('Solicitando dados atualizados às fontes...')};
  const addPosition=lot=>{setPositions(p=>[...p,lot]);setToast('Posição simulada adicionada à carteira.')};
  const removePosition=id=>{setPositions(p=>p.filter(l=>l.id!==id));setToast('Posição simulada removida.')};
  const content=(()=>{
    switch(page){
      case 'visao':return <Overview stocks={stocks} indices={indices} forex={forex} news={overviewNews.data?.items||[]} loading={loading} newsState={overviewNews} selectAsset={selectAsset} selected={selected} setSelected={setSelected} range={range} setRange={setRange} chartState={chartState} favorites={favorites} toggleFavorite={toggleFavorite} setPage={setPage} openPortfolio={()=>setPortfolioOpen(true)} motion={motion}/>;
      case 'mercado':return <MarketPage stocks={marketWithSelected.length?marketWithSelected:stocks} indices={indices} forex={forex} loading={marketQuotes.loading} quoteCount={marketQuotes.data?.loaded||stocks.length} totalAssets={catalog.length||stocks.length} onLoadMore={()=>setMarketLimit(n=>Math.min(catalog.length,n+10))} selectAsset={selectAsset} selected={selected} setSelected={setSelected} range={range} setRange={setRange} chartState={chartState} favorites={favorites} toggleFavorite={toggleFavorite} openPortfolio={()=>setPortfolioOpen(true)}/>;
      case 'radar':return <IntelligenceRadar openAsset={selectAsset}/>;
      case 'renda-fixa':return <FixedIncomePage/>;
      case 'noticias':return <NewsPage/>;
      case 'planejamento':return <InvestmentPlanner onOpenAsset={selectAsset}/>;
      case 'carteira':return <>{portfolioQuotes.loading&&<p role="status">Atualizando cotações da carteira...</p>}{portfolioQuotes.error&&<p role="status">{portfolioQuotes.error} Tente atualizar novamente.</p>}<PortfolioPage positions={positions} stocks={portfolioStocks} openPortfolio={()=>setPortfolioOpen(true)} openExport={()=>setExportOpen(true)} removePosition={removePosition}/></>;
      case 'fontes':return <SourcesPage status={statusState.data}/>;
    }
  })();
  return <div className="app-shell"><Sidebar page={page} setPage={setPage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen}/><div className="main-shell"><Header page={page} onSearch={()=>setSearchOpen(true)} onRefresh={onRefresh} refreshing={loading} setMobileOpen={setMobileOpen} apiStatus={statusState.data} onAccount={()=>setAccountOpen(true)} user={user}/><main className="content-area"><Suspense fallback={<div className="page-loading" role="status">Carregando seção…</div>}>{content}</Suspense><footer className="app-footer"><span><strong>MATH<span className="accent">.</span></strong> INVESTING <span className="footer-divider">·</span> Acompanhe seus investimentos</span><span>Dados externos sujeitos a atraso e disponibilidade <span className="footer-divider">·</span> Não constitui recomendação financeira.</span></footer></main></div>
    <Suspense fallback={<div className="modal-backdrop"><div className="page-loading" role="status">Carregando…</div></div>}>{exportOpen&&<PortfolioExportModal positions={positions} stocks={portfolioStocks} onClose={()=>setExportOpen(false)} onImport={setPositions} onNotify={setToast}/>} {accountOpen&&<AccountModal onClose={()=>setAccountOpen(false)} user={user}/>}</Suspense>{searchOpen&&<SearchModal onClose={()=>setSearchOpen(false)} searchItems={searchItems} onSelect={selectAsset}/>}{portfolioOpen&&<PortfolioModal preselect={selected} stocks={marketStocks.length?marketStocks:stocks} onClose={()=>setPortfolioOpen(false)} onAdd={addPosition}/>}{toast&&<div className="toast"><CircleCheck size={18}/>{toast}</div>}
  </div>;
}
