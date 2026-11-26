import React,{useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Info,Clock3,RefreshCw,ExternalLink,ChevronDown,Database,Search} from 'lucide-react';
import {useData} from '../lib/useData.js';
import AssetLogo from './AssetLogo.jsx';
import {BRAZIL_STOCKS} from '../lib/market-catalog.js';

const names={PETR4:'Petrobras',VALE3:'Vale',BBAS3:'Banco do Brasil',ITUB4:'Itaú Unibanco',TAEE11:'Taesa'};
const labels={pe:'P/L',pb:'P/VP',roe:'ROE',netMargin:'Margem líquida',operatingMargin:'Margem operacional',revenue:'Receita',netIncome:'Lucro líquido',equity:'Patrimônio líquido',cash:'Caixa',operatingCashFlow:'Caixa operacional',dividendYield:'Dividend yield',totalDebt:'Dívida total',revenueGrowth:'Crescimento da receita',earningsGrowth:'Crescimento do lucro',ebitda:'EBITDA',freeCashflow:'Fluxo de caixa livre',basel:'Índice de Basileia',npl:'Inadimplência',efficiency:'Índice de eficiência'};
const preferred={BBAS3:['pb','roe','npl','basel','efficiency','pe'],ITUB4:['pb','roe','npl','basel','efficiency','pe'],PETR4:['pe','netIncome','revenue','freeCashflow','ebitda'],VALE3:['pe','netIncome','revenue','freeCashflow','ebitda'],TAEE11:['pe','dividendYield','netIncome','revenue','ebitda']};
const currencyKeys=new Set(['revenue','netIncome','equity','cash','operatingCashFlow','totalDebt','ebitda','freeCashflow']);
const percentKeys=new Set(['roe','netMargin','operatingMargin','dividendYield','revenueGrowth','earningsGrowth','basel','npl','efficiency']);
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:2});
const decimal=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
function fmt(key,val){if(typeof val!=='number'||!Number.isFinite(val))return '—';return currencyKeys.has(key)?money.format(val):decimal.format(val)+(percentKeys.has(key)?'%':'')}
function dt(v){if(!v)return 'não informada';const parsed=new Date(v);return Number.isNaN(parsed.getTime())?String(v):parsed.toLocaleDateString('pt-BR')}
function dateTime(v){if(!v)return 'não informada';const parsed=new Date(v);return Number.isNaN(parsed.getTime())?String(v):parsed.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}
function EvidenceList({title,items}){if(!items?.length)return null;return <section className="mi-detail-block"><h3>{title}</h3><ul>{items.slice(0,8).map((item,index)=><li key={index}>{item}</li>)}</ul></section>}
function preliminaryUi(status){
  if(status==='POTENCIAL')return {label:'Vale estudar para compra',note:'Possível oportunidade · triagem não auditada',cls:'buy'};
  if(status==='CAUTELA')return {label:'Cautela antes de comprar',note:'Fundamentos desfavoráveis · triagem',cls:'avoid'};
  if(status==='ACOMPANHAR')return {label:'Aguardar / acompanhar',note:'Sem vantagem clara · triagem',cls:'watch'};
  return {label:'Dados insuficientes',note:'Não é possível avaliar a compra',cls:'neutral'};
}
function signalUi(signal){
  if(signal==='COMPRAR') return {label:'Boa para compra', note:'Faixa atrativa', cls:'buy'};
  if(signal==='AGUARDAR') return {label:'Acompanhar', note:'Esperar melhor ponto', cls:'watch'};
  if(signal==='EVITAR') return {label:'Evitar agora', note:'Risco ou preço desfavorável', cls:'avoid'};
  return {label:'Sem sinal verificado', note:'Indicadores disponíveis não equivalem a recomendação', cls:'neutral'};
}

export default function IntelligenceRadar({openAsset}){
  const [refresh,setRefresh]=useState(0);
  const [requested,setRequested]=useState('');
  const [chosen,setChosen]=useState('');
  const [cvmRefresh,setCvmRefresh]=useState(0);
  const [cvmMessage,setCvmMessage]=useState('');
  const [cvmStarting,setCvmStarting]=useState(false);
  const priorJobState=useRef(null);
  const cvmStatus=useData('/api/cvm/status',cvmRefresh);
  const {data,loading,error}=useData('/api/intelligence',refresh);
  const selected=useData(chosen?`/api/intelligence/${chosen}`:null,refresh);
  const importJob=cvmStatus.data?.import;
  const cvmAssets=cvmStatus.data?.bySymbol||{};
  const totalImported=cvmStatus.data?.sources?.length||0;
  useEffect(()=>{
    if(importJob?.state!=='running')return;
    const timer=setInterval(()=>setCvmRefresh(n=>n+1),2500);
    return ()=>clearInterval(timer);
  },[importJob?.state]);
  useEffect(()=>{
    const state=importJob?.state;
    if(priorJobState.current==='running'&&state==='success')setRefresh(n=>n+1);
    if(state)priorJobState.current=state;
  },[importJob?.state]);
  async function startCvmImport(){
    setCvmStarting(true);setCvmMessage('');
    try{
      const r=await fetch('/api/cvm/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'recent'})});
      const result=await r.json();
      if(!r.ok)throw new Error(result.error||`HTTP ${r.status}`);
      setCvmMessage('Importação iniciada. Os demonstrativos oficiais são baixados no seu computador.');
      setCvmRefresh(n=>n+1);
    }catch(e){setCvmMessage(`Erro: ${e.message}`)}
    finally{setCvmStarting(false)}
  }
  const items=[...(data?.items||[])];
  if(selected.data && !items.some(a=>a.symbol===selected.data.symbol))items.unshift(selected.data);
  function lookup(e){e.preventDefault();const term=requested.trim().toUpperCase();if(BRAZIL_STOCKS.some(a=>a.symbol===term))setChosen(term);}

  return <section className="mi-radar mi-radar-v5">
    <div className="mi-radar-head">
      <div><span className="mi-section-kicker">Análise de ações</span><h1>Radar fundamentalista</h1><p>Indicadores, riscos e fontes em um só lugar.</p></div>
      <button type="button" className="mi-radar-refresh" disabled={loading} onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={16} className={loading?'mi-spin':''}/> Atualizar</button>
    </div>
    <section className="mi-cvm-assistant" aria-label="Situação dos demonstrativos CVM">
      <div className="mi-cvm-assistant-main">
        <div>
          <strong>Dados contábeis da CVM</strong>
          <p>{cvmStatus.loading&&!cvmStatus.data?'Verificando arquivos importados…':totalImported?`${totalImported} conjunto(s) carregado(s) · PETR4 ${cvmAssets.PETR4?.records||0} registro(s), VALE3 ${cvmAssets.VALE3?.records||0}, BBAS3 ${cvmAssets.BBAS3?.records||0}.`:'Nenhum demonstrativo importado. Os indicadores da brapi, isoladamente, não permitem um sinal verificado.'}</p>
        </div>
        <button type="button" onClick={startCvmImport} disabled={cvmStarting||importJob?.state==='running'}>{importJob?.state==='running'?'Importando…':totalImported?'Atualizar CVM':'Importar CVM'}</button>
      </div>
      {cvmMessage&&<p className="mi-cvm-feedback" role="status">{cvmMessage}</p>}
      {importJob?.state==='running'&&<p className="mi-cvm-feedback" role="status">Etapa atual: {importJob.step||'preparando'} · download e leitura de arquivos oficiais em andamento</p>}
      {importJob?.state==='error'&&<p className="mi-cvm-feedback mi-cvm-feedback-error" role="alert">{importJob.error||'Importação não concluída.'}</p>}
      {importJob?.state==='success'&&<p className="mi-cvm-feedback" role="status">Última importação finalizada. Os indicadores disponíveis já podem ser atualizados.</p>}
      {(importJob?.state==='running'||importJob?.state==='error')&&Boolean(importJob?.logs?.length)&&<details className="mi-cvm-log"><summary>Ver mensagens da importação</summary><pre>{importJob.logs.join('\n')}</pre></details>}
      <small>Funciona somente no Math Investing executado no seu computador (localhost). Não cria indicadores históricos ou comparações setoriais automaticamente.</small>
    </section>
    <form className="mi-radar-lookup" onSubmit={lookup}>
      <label htmlFor="mi-radar-stock"><Search size={17}/> Consultar outra ação da B3</label>
      <select id="mi-radar-stock" value={requested} onChange={e=>setRequested(e.target.value)}>
        <option value="">Escolha entre {BRAZIL_STOCKS.length} ações…</option>
        {BRAZIL_STOCKS.map(s=><option key={s.symbol} value={s.symbol}>{s.symbol} · {s.name}</option>)}
      </select>
      <button type="submit" disabled={!requested||selected.loading}>Analisar ativo</button>
    </form>
    {selected.loading&&chosen&&<p className="mi-radar-query-hint">Consultando {chosen}: fundamentos, período e qualidade dos dados…</p>}
    {selected.error&&chosen&&<p className="mi-radar-query-error" role="alert">Não foi possível analisar {chosen}: {selected.error}</p>}
    <details className="mi-method-notice">
      <summary><Info size={16}/><span>Como interpretar os sinais</span><ChevronDown size={16} className="mi-disclosure-chevron"/></summary>
      <p>O Radar oferece uma <strong>triagem preliminar</strong> quando há indicadores suficientes de preço, rentabilidade e caixa ou risco bancário. Ela ajuda a priorizar estudos sobre compra, mas <strong>não é preço justo nem recomendação de investimento</strong>. A conclusão auditada exige demonstrações com data-base, médias históricas e comparação setorial. Indicadores da brapi sem data contábil permanecem apenas indicativos. Você pode importar balanços com o botão Importar CVM.</p>
    </details>
    {error&&<div role="alert" className="mi-error">Não foi possível atualizar o radar: {error}</div>}
    {loading&&!data&&<div className="mi-loading" role="status">Carregando análises…</div>}
    {!loading&&!error&&!items.length&&<div className="mi-loading" role="status">Nenhuma análise disponível nesta consulta.</div>}
    <div className="mi-radar-grid">
      {items.map(item=>{
        const fundamental=item.fundamental||{};
        const observations=Object.entries(item.observations||{}).filter(([,value])=>value&&typeof value.value==='number'&&Number.isFinite(value.value));
        const priorities=preferred[item.symbol]||['pe','pb','roe','netIncome'];
        const ranked=[...observations].sort(([a],[b])=>{
          const i=priorities.indexOf(a),j=priorities.indexOf(b);
          return (i<0?100:i)-(j<0?100:j);
        });
        const shown=ranked.slice(0,3);
        const hasCvm=Boolean(item.cvm?.current);
        const quality=item.confidenceQuality||{};
        const verifiedCount=typeof quality.verifiedCount==='number'?quality.verifiedCount:typeof quality.verifiedSampleCount==='number'?quality.verifiedSampleCount:observations.filter(([,o])=>o.source?.startsWith('CVM')&&Boolean(o.publishedAt)).length;
        const availableCount=observations.length;
        const informativeCount=Math.max(0,availableCount-verifiedCount);
        const signal=fundamental.sinal||'INCONCLUSIVO';
        const preliminary=item.preliminary||{};
        const hasVerifiedSignal=signal!=='INCONCLUSIVO';
        const signalState=hasVerifiedSignal?signalUi(signal):preliminaryUi(preliminary.status);
        const why=(preliminary.positives||[]).slice(0,2);
        const worry=(preliminary.risks||[]).slice(0,1);
        const verdict=fundamental.veredito_preco||'Não disponível';
        const pending=fundamental.pendencias||[];
        const financialReason=item.financialApi?.reason||null;
        return <article className="mi-radar-card mi-clean-card" key={item.symbol}>
          <div className="mi-clean-heading"><div className="mi-clean-asset-ident"><AssetLogo symbol={item.symbol} url={item.logoUrl||item.quote?.logoUrl} size="large"/><div><h2>{item.symbol}</h2><span>{names[item.symbol]||BRAZIL_STOCKS.find(x=>x.symbol===item.symbol)?.name||item.symbol}</span></div></div><span className="mi-clean-provider">{hasCvm?'CVM disponível':'CVM não localizada para este ativo'}</span></div>
          <div className={`mi-clean-evaluation mi-clean-evaluation-${signalState.cls}`}>
            <span className="mi-clean-label">É interessante estudar a compra?</span>
            <strong>{signalState.label}</strong>
            <span className="mi-clean-signal-note">{signalState.note}</span>
            <span className="mi-clean-confidence">{hasVerifiedSignal?'Sinal com fontes verificadas':'Confiança baixa · triagem preliminar'} · {availableCount} indicadores disponíveis · {verifiedCount} CVM verificados</span>
          </div>
          <div className="mi-clean-verdict"><span>Conclusão sobre compra</span><strong>{hasVerifiedSignal?(signal==='COMPRAR'?'Favorável no modelo verificado':signal==='EVITAR'?'Desfavorável no modelo verificado':'Aguardar confirmação'):(preliminary.purchase||'Faltam indicadores')}</strong></div>
          <p className="mi-clean-summary">{hasVerifiedSignal?(fundamental.motivo_resumo||'Consulte os detalhes.'):availableCount===0?`Sem dados fundamentais suficientes. ${financialReason||'Consulte Fontes de dados.'}`:preliminary.sufficient?`Triagem baseada em ${preliminary.analyzedIndicators?.length||0} indicadores reais disponíveis. ${why[0]||worry[0]||'Confira os critérios e limites nos detalhes.'}`:preliminary.status==='CAUTELA'?`Atenção a indicador(es) negativo(s): ${worry[0]||'verifique o balanço'}. Não há dados suficientes para uma recomendação.`:`Ainda faltam indicadores essenciais para decidir: ${(preliminary.missing||[]).slice(0,3).join(', ')||'dados verificáveis'}.`}</p>
          {(why.length>0||worry.length>0)&&<div className="mi-screening-evidence" aria-label="Evidências da triagem preliminar">
            {why.slice(0,2).map((reason,i)=><p key={`positive-${i}`}><span className="mi-evidence-positive">+</span>{reason}</p>)}
            {worry.map((reason,i)=><p key={`risk-${i}`}><span className="mi-evidence-risk">!</span>{reason}</p>)}
          </div>}
          <div className="mi-clean-metrics">
            {shown.length?shown.map(([key,obs])=><div key={key} className="mi-clean-metric"><span>{labels[key]||key}</span><strong>{fmt(key,obs.value)}</strong></div>):<p className="mi-clean-empty">Nenhum indicador fundamentalista disponível nesta consulta.</p>}
          </div>
          <details className="mi-clean-details">
            <summary><span>Detalhes da análise</span><span className="mi-clean-detail-count">{observations.length} indicadores <ChevronDown size={15} className="mi-disclosure-chevron"/></span></summary>
            <div className="mi-clean-details-body">
              {ranked.length>0&&<section className="mi-detail-block"><h3>Indicadores e origens</h3><div className="mi-clean-evidence-table">{ranked.map(([key,obs])=><div key={key} className="mi-clean-evidence-row"><div><span>{labels[key]||key}</span><small>{obs.source||'Fonte não informada'} · {obs.asOf||obs.publishedAt?`período ${dt(obs.asOf||obs.publishedAt)}`:'data-base contábil não informada'}</small></div><strong>{fmt(key,obs.value)}</strong></div>)}</div></section>}
              <EvidenceList title="Razões favoráveis na triagem" items={preliminary.positives}/>
              <EvidenceList title="Riscos encontrados na triagem" items={preliminary.risks}/>
              <EvidenceList title="Limitações da triagem" items={preliminary.limitations}/>
              <section className="mi-detail-block"><h3>Qualidade dos dados</h3><p className="mi-data-quality-note">{availableCount} indicadores disponíveis, dos quais {verifiedCount} têm registro CVM com data de publicação. Os outros {informativeCount} são informativos e podem entrar somente na triagem preliminar, nunca no sinal auditado. Isso não representa probabilidade de lucro. Sinal auditado: {hasVerifiedSignal?signal:'não disponível'}.</p>{!hasCvm&&<p className="mi-data-quality-note">Use o botão <strong>Importar CVM</strong> no alto do Radar ou execute <code>IMPORTAR_CVM_WINDOWS.bat</code> no Windows. Mesmo após a importação, comparativos históricos e setoriais podem continuar faltando.</p>}</section>
              <EvidenceList title="O que ainda falta para um sinal verificado" items={pending}/>
              <EvidenceList title="Pontos favoráveis" items={fundamental.positivos}/>
              <EvidenceList title="Pontos de atenção" items={fundamental.riscos}/>
              {item.financialApi?.reason&&<p className="mi-clean-provider-error">Fundamentos brapi: {item.financialApi.reason}</p>}
              {hasCvm&&<p className="mi-clean-record"><Clock3 size={13}/> Balanço encerrado em {dt(item.cvm.current.periodEnd)}; publicado em {dt(item.cvm.current.publicationDate)}</p>}
              <div className="mi-clean-source-links"><a href="https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp" target="_blank" rel="noreferrer">Dados CVM <ExternalLink size={13}/></a><a href="https://brapi.dev/docs/acoes" target="_blank" rel="noreferrer">Documentação brapi <ExternalLink size={13}/></a></div>
            </div>
          </details>
          <button type="button" className="mi-radar-action mi-clean-action" onClick={()=>openAsset(item.symbol)}>Abrir cotação e gráfico <ArrowUpRight size={16}/></button>
        </article>;
      })}
    </div>
    {data&&<footer className="mi-clean-footer"><Database size={14}/><span>Última consulta: {dateTime(data.updatedAt)} · cotações podem ter atraso.</span><span>Análise educativa, não é recomendação de investimento.</span></footer>}
  </section>;
}
