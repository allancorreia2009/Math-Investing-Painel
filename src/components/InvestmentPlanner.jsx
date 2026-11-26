import React,{useState,useEffect} from 'react';
import {ArrowRight,ArrowLeft,CalendarDays,Check,CheckCircle2,ChevronDown,Clock3,
  Database,Info,Landmark,LineChart,LockKeyhole,RefreshCw,ShieldAlert,ShieldCheck,
  Target,Wallet,BarChart3,ExternalLink,Trash2} from 'lucide-react';
import AssetLogo from './AssetLogo.jsx';
import './investment-planner.css';

const STORAGE_KEY='math-investing-planner-v1';
const INITIAL={payDay:'',monthlyIncome:'',essentialExpenses:'',monthlyContribution:'',emergencySavings:'',
  highInterestDebt:false,horizonMonths:60,lossTolerance:15,knowledge:'iniciante',objective:'crescimento'};
const NUMERIC=['payDay','monthlyIncome','essentialExpenses','monthlyContribution','emergencySavings','horizonMonths','lossTolerance'];
const BRL=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const pct=n=>typeof n==='number'&&Number.isFinite(n)?`${n.toLocaleString('pt-BR',{maximumFractionDigits:1})}%`:'—';
const cash=n=>typeof n==='number'&&Number.isFinite(n)?BRL.format(n):'—';
const day=d=>{if(!d)return '—';const [y,m,dd]=String(d).slice(0,10).split('-');return `${dd}/${m}/${y}`};
const displayNames={BBAS3:'Banco do Brasil',PETR4:'Petrobras',VALE3:'Vale',ITUB4:'Itaú Unibanco',TAEE11:'Taesa'};
function readSaved(){try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');return value&&typeof value==='object'?value:null}catch{return null}}
function EditNumber({label,name,value,onChange,help,placeholder='0',min=0,max=100000000,step='0.01',required=true}){
  return <label className="mi-plan-field"><span>{label}</span><input name={name} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} placeholder={placeholder} onChange={e=>onChange(name,e.target.value)} required={required}/>{help&&<small>{help}</small>}</label>;
}
function Choice({label,value,onChange,options,help}){
  return <fieldset className="mi-plan-choice"><legend>{label}</legend><div className="mi-plan-options">{options.map(opt=><button key={String(opt.value)} type="button" className={value===opt.value?'active':''} aria-pressed={value===opt.value} onClick={()=>onChange(opt.value)}>{opt.label}</button>)}</div>{help&&<small>{help}</small>}</fieldset>;
}
function Metric({label,value,help}){return <div className="mi-plan-metric"><span>{label}</span><strong>{value}</strong>{help&&<small>{help}</small>}</div>}
function Badge({children,tone='muted'}){return <span className={`mi-plan-badge ${tone}`}>{children}</span>}
function AssetItem({item,onOpenAsset}){
  const status=item.status;
  const tone=status==='Priorizar pesquisa'?'positive':status==='Risco incompatível'||status==='Revisar riscos'?'warning':'muted';
  return <article className="mi-plan-asset">
    <div className="mi-plan-asset-head"><div className="mi-plan-ident"><AssetLogo symbol={item.symbol} url={item.logoUrl}/><div><strong>{item.symbol}</strong><span>{displayNames[item.symbol]||item.name}</span></div></div><Badge tone={tone}>{status}</Badge></div>
    <p>{item.reason}</p>
    <div className="mi-plan-asset-data"><div><span>Cotação</span><strong>{cash(item.price)}</strong><small>{day(item.quoteAsOf)} · {item.quoteSource}</small></div><div><span>Volatilidade anualizada</span><strong>{item.risk?.status==='ready'?pct(item.risk.volatilityAnnualPct):'Indisponível'}</strong><small>{item.risk?.observations?`${item.risk.observations} observações`: 'Histórico insuficiente'}</small></div><div><span>Queda máxima histórica*</span><strong>{item.risk?.status==='ready'?pct(item.risk.maxDrawdownPct):'Indisponível'}</strong><small>Janela disponível</small></div></div>
    {item.scenario&&<div className="mi-plan-scenario"><span>Faixa simulada em 90 dias · P10 / mediana / P90</span><strong>{cash(item.scenario.low)} <em>—</em> {cash(item.scenario.central)} <em>—</em> {cash(item.scenario.high)}</strong><small>Trajetórias abaixo do preço de referência: {pct(item.scenario.simulatedDownsideFrequencyPct)} das simulações. É frequência do modelo, não chance real calibrada.</small></div>}
    {item.affordability&&item.affordability.amount>0&&<div className="mi-plan-affordability">Com o teto de aporte ilustrativo: até <strong>{item.affordability.wholeShares} ação(ões)</strong> pelo preço consultado. <span>Não é sugestão de compra.</span></div>}
    <details className="mi-plan-evidence"><summary>Dados e limitações <ChevronDown size={15}/></summary><div>
      <p><strong>Fundamentos:</strong> {item.fundamental.signal} · {item.fundamental.verdict}</p>
      {item.dataGaps.length>0&&<ul>{item.dataGaps.map(x=><li key={x}>{x}</li>)}</ul>}
      {item.fundamental.pending?.length>0&&<p><strong>Pendências:</strong> {item.fundamental.pending.join('; ')}</p>}
      {item.risk?.status==='ready'&&<p><strong>Dias negativos na amostra:</strong> {pct(item.risk.negativeDaysHistoricalPct)} (frequência histórica, não chance futura).</p>}
      <p><strong>Cotação:</strong> {day(item.quoteAsOf)} · {item.quoteDelayed?'sujeita a atraso':'atraso não informado'}. <a target="_blank" rel="noreferrer" href={item.quoteSourceUrl}>Documentação <ExternalLink size={12}/></a></p>
      {item.scenario&&<p><strong>Série de preços:</strong> {day(item.scenario.asOf)} · {item.scenario.source}. <a target="_blank" rel="noreferrer" href={item.scenario.sourceUrl}>Fonte <ExternalLink size={12}/></a></p>}
      {item.fundamental.sources.map((source,i)=><p key={i}><strong>Fundamentos:</strong> {source.provider} · publicado em {day(source.publishedAt)}. <a href={source.url} target="_blank" rel="noreferrer">Abrir <ExternalLink size={12}/></a></p>)}
    </div></details>
    <button className="mi-plan-asset-link" type="button" onClick={()=>onOpenAsset?.(item.symbol)}>Abrir histórico do ativo <ArrowRight size={15}/></button>
  </article>;
}
export default function InvestmentPlanner({onOpenAsset}){
  const [saved]=useState(readSaved);
  const [model,setModel]=useState(()=>({...INITIAL,...(saved?.values||{})}));
  const [persist,setPersist]=useState(Boolean(saved));
  const [step,setStep]=useState(1);
  const [result,setResult]=useState(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState(null);
  const [wasEdited,setWasEdited]=useState(false);
  useEffect(()=>{
    if(persist)try{localStorage.setItem(STORAGE_KEY,JSON.stringify({values:model,updatedAt:new Date().toISOString()}))}catch{}
    else try{localStorage.removeItem(STORAGE_KEY)}catch{}
  },[persist,model]);
  const setValue=(key,value)=>{setModel(s=>({...s,[key]:value}));setWasEdited(true)};
  function reset(){setModel({...INITIAL});setResult(null);setError(null);setStep(1);setPersist(false);try{localStorage.removeItem(STORAGE_KEY)}catch{}}
  function firstReady(){return ['payDay','monthlyIncome','essentialExpenses','monthlyContribution','emergencySavings'].every(k=>String(model[k]).trim()!==''&&Number.isFinite(Number(model[k]))&&Number(model[k])>=0)&&Number(model.payDay)>=1&&Number(model.payDay)<=31}
  async function calculate(event){
    event.preventDefault();setLoading(true);setError(null);setResult(null);
    const controller=new AbortController();
    try{
      const payload={...model};
      for(const key of NUMERIC)payload[key]=Number(payload[key]);
      const response=await fetch('/api/planner/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,cache:'no-store'});
      const json=await response.json();
      if(!response.ok)throw new Error([json.error,...(json.details||[])].filter(Boolean).join(' '));
      setResult(json);
    }catch(e){setError(e.message||'Não foi possível avaliar o plano.');}
    finally{setLoading(false)}
  }
  return <section className="mi-plan-page">
    <header className="mi-plan-header"><div><span className="mi-plan-overline">FINANÇAS PESSOAIS / PLANEJAMENTO</span><h1>Meu plano de investimentos</h1><p>Do dia do salário ao estudo de ações. Organize o aporte antes de assumir riscos.</p></div><Badge><LockKeyhole size={13}/> Dados locais opcionais</Badge></header>
    <div className="mi-plan-steps" aria-label="Etapas"><span className={step===1?'current':''}>01 <b>Orçamento</b></span><span className={step===2?'current':''}>02 <b>Seu perfil</b></span><span className={result?'current':''}>03 <b>Resultado</b></span></div>
    <div className="mi-plan-layout"><form className="mi-plan-form" onSubmit={step===1?e=>{e.preventDefault();if(firstReady())setStep(2)}:calculate}>
      {step===1?<>
        <div className="mi-plan-form-title"><Wallet size={22}/><div><h2>Quando e quanto investir</h2><p>Informe os valores que realmente cabem no mês.</p></div></div>
        <div className="mi-plan-input-grid">
          <EditNumber label="Dia em que recebe o salário" name="payDay" value={model.payDay} onChange={setValue} min={1} max={31} step="1" placeholder="Ex.: 5" help="Em meses curtos, usamos o último dia do mês."/>
          <EditNumber label="Renda líquida mensal (R$)" name="monthlyIncome" value={model.monthlyIncome} onChange={setValue} placeholder="Ex.: 1800"/>
          <EditNumber label="Despesas essenciais mensais (R$)" name="essentialExpenses" value={model.essentialExpenses} onChange={setValue} placeholder="Ex.: 1100" help="Moradia, alimentação, transporte e contas."/>
          <EditNumber label="Quanto deseja investir por mês (R$)" name="monthlyContribution" value={model.monthlyContribution} onChange={setValue} placeholder="Ex.: 200"/>
          <EditNumber label="Quanto já tem de reserva (R$)" name="emergencySavings" value={model.emergencySavings} onChange={setValue} placeholder="Ex.: 600" help="Recursos acessíveis para imprevistos."/>
        </div>
        <label className="mi-plan-check"><input type="checkbox" checked={model.highInterestDebt} onChange={e=>setValue('highInterestDebt',e.target.checked)}/><span>Tenho dívida com juros elevados, como rotativo ou cheque especial.</span></label>
        <button type="submit" className="mi-plan-button main" disabled={!firstReady()}>Continuar: perfil financeiro <ArrowRight size={17}/></button>
      </>:<>
        <div className="mi-plan-form-title"><Target size={22}/><div><h2>Como você lida com o risco?</h2><p>Quatro perguntas ajudam a filtrar ativos; não substituem o suitability da corretora.</p></div></div>
        <Choice label="Por quanto tempo pretende manter o investimento?" value={model.horizonMonths} onChange={v=>setValue('horizonMonths',v)} options={[{value:12,label:'Até 1 ano'},{value:36,label:'3 anos'},{value:60,label:'5 anos'},{value:120,label:'10+ anos'}]}/>
        <Choice label="Se seu investimento caísse temporariamente, qual perda suportaria?" value={model.lossTolerance} onChange={v=>setValue('lossTolerance',v)} options={[{value:5,label:'Até 5%'},{value:15,label:'Até 15%'},{value:25,label:'Até 25%'},{value:40,label:'40% ou mais'}]} help="É uma aproximação da tolerância emocional, não uma previsão do mercado."/>
        <Choice label="Qual é seu conhecimento sobre ações?" value={model.knowledge} onChange={v=>setValue('knowledge',v)} options={[{value:'iniciante',label:'Iniciante'},{value:'intermediario',label:'Intermediário'},{value:'experiente',label:'Experiente'}]}/>
        <Choice label="Qual é o seu objetivo principal?" value={model.objective} onChange={v=>setValue('objective',v)} options={[{value:'seguranca',label:'Preservar dinheiro'},{value:'renda',label:'Buscar renda'},{value:'crescimento',label:'Crescer patrimônio'}]}/>
        <div className="mi-plan-actions"><button className="mi-plan-button back" type="button" onClick={()=>setStep(1)}><ArrowLeft size={16}/> Voltar</button><button className="mi-plan-button main" type="submit" disabled={loading}>{loading?<><RefreshCw className="mi-plan-spin" size={16}/> Consultando dados...</>:<>Gerar meu plano <ArrowRight size={16}/></>}</button></div>
      </>}
      <div className="mi-plan-storage"><label><input type="checkbox" checked={persist} onChange={e=>setPersist(e.target.checked)}/> Salvar minhas respostas apenas neste navegador</label><button type="button" onClick={reset} title="Apagar informações deste navegador"><Trash2 size={14}/> Limpar</button></div>
      <p className="mi-plan-privacy"><ShieldCheck size={14}/> Respostas transmitidas ao seu próprio servidor para cálculo transitório; não gravadas no PostgreSQL nem enviadas às APIs financeiras.</p>
    </form>
    <aside className="mi-plan-aside"><div className="mi-plan-aside-icon"><CalendarDays size={25}/></div><h2>Uma estratégia começa no orçamento.</h2><p>Organize o dinheiro que sobra, reserve o necessário e use o mercado como objeto de pesquisa — não como promessa de retorno.</p><div className="mi-plan-aside-line"><CheckCircle2 size={15}/> Aportes mensais sem retorno fictício</div><div className="mi-plan-aside-line"><CheckCircle2 size={15}/> Preços e históricos consultados de fontes</div><div className="mi-plan-aside-line"><CheckCircle2 size={15}/> Filtros conservadores de qualidade de dados</div><div className="mi-plan-aside-foot"><Info size={15}/> O sistema não movimenta dinheiro nem executa ordens.</div></aside></div>
    {error&&<div role="alert" className="mi-plan-error"><ShieldAlert size={18}/><span>{error}</span></div>}
    {loading&&<div role="status" className="mi-plan-loading"><RefreshCw size={18} className="mi-plan-spin"/> Consultando cotações e demonstrações, respeitando o limite dos provedores. Pode demorar quando os históricos ainda não estiverem em cache.</div>}
    {result&&<section className="mi-plan-results" aria-live="polite">
      <div className="mi-plan-results-head"><div><span className="mi-plan-overline">SEU PLANEJAMENTO</span><h2>Orçamento e radar de pesquisa</h2><p>Atualizado em {new Date(result.generatedAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}.</p></div><Badge tone={result.budget.readyForEquities?'positive':'warning'}>{result.budget.readyForEquities?'Ações: avaliação permitida':'Primeiro: organização financeira'}</Badge></div>
      <div className="mi-plan-summary-grid"><Metric label="Próximo salário" value={day(result.budget.nextSalaryDate)} help="Ajustado para meses menores"/><Metric label="Sobra mensal declarada" value={cash(result.budget.disposableIncome)}/><Metric label="Teto de aporte considerado" value={cash(result.budget.monthlyPlan)} help="Limitado à renda após despesas"/><Metric label="12 aportes sem rendimento" value={cash(result.budget.planned12Months)} help="Não é projeção de rentabilidade"/></div>
      <div className="mi-plan-result-layout"><div className="mi-plan-result-panel"><h3><ShieldCheck size={19}/> Reserva de emergência</h3><div className="mi-plan-reserve-line"><span>Referência: 6 meses de despesas</span><strong>{cash(result.budget.reserveTarget)}</strong></div><div className="mi-plan-track"><div style={{width:`${result.budget.reserveTarget>0?Math.min(100,Math.max(0,100*(1-result.budget.reserveGap/result.budget.reserveTarget))):0}%`}}/></div><p>{result.budget.reserveGap>0?`Ainda faltam ${cash(result.budget.reserveGap)} para essa referência.`:'Reserva informada alcança a referência educativa.'}</p>{result.budget.estimatedMonthsForReserve!=null&&result.budget.reserveGap>0&&<small>Com o teto mensal informado, a reserva levaria aproximadamente {result.budget.estimatedMonthsForReserve} meses, sem rendimentos.</small>}</div>
      <div className="mi-plan-result-panel"><h3><Landmark size={19}/> Leitura do perfil</h3><p className="mi-plan-profile"><strong>{result.budget.riskProfile}</strong> · Horizonte de {result.profile.horizonMonths} meses · Tolerância declarada {pct(result.profile.lossTolerance)}</p><ul className="mi-plan-priorities">{(result.budget.reasons.length?result.budget.reasons:['O orçamento passou pelos filtros iniciais. Isso não elimina riscos de mercado.']).map(x=><li key={x}>{x}</li>)}</ul></div></div>
      <details className="mi-plan-calendar" open><summary><CalendarDays size={18}/> Calendário de aportes planejados <ChevronDown size={17}/></summary><div className="mi-plan-calendar-list">{result.budget.monthPlan.slice(0,6).map(p=><div key={p.date}><span>{day(p.date)}</span><strong>{cash(p.contribution)}</strong><small>Acumulado: {cash(p.accumulated)}</small></div>)}</div></details>
      <div className="mi-plan-research-header"><div><span className="mi-plan-overline">PESQUISA COM DADOS REAIS</span><h2>Ativos para acompanhar</h2><p>{result.summary.message}</p></div><Badge>{result.summary.conclusive} de {result.summary.evaluated} com evidência completa</Badge></div>
      <div className="mi-plan-asset-grid">{result.assets.map(item=><AssetItem key={item.symbol} item={item} onOpenAsset={onOpenAsset}/>)}</div>
      <p className="mi-plan-footnote">* Drawdown calculado na janela histórica recebida, não no histórico integral da ação. As faixas do cenário usam simulação bootstrap, sujeita a dados insuficientes e vieses da amostra.</p>
      <div className="mi-plan-legal"><Info size={17}/><div>{result.disclaimers.map(x=><p key={x}>{x}</p>)}</div></div>
      <p className="mi-plan-audit"><Database size={14}/> Dados pessoais não foram armazenados no servidor. As cotações podem estar atrasadas e a análise permanece inconclusiva quando faltar histórico ou fundamento confiável.</p>
    </section>}
  </section>;
}
