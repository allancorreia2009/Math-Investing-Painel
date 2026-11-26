import React,{useState,useEffect,useMemo} from 'react';
import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {Banknote,Calculator,CalendarDays,ChevronDown,CircleHelp,Info,Landmark,Percent,RefreshCw,ShieldCheck,TrendingUp,Wallet,ArrowUpRight} from 'lucide-react';
import {useData} from '../lib/useData.js';
import './fixed-income.css';

const PRODUCTS=[
  {id:'cdb_cdi',title:'CDB',sub:'% do CDI',kind:'cdi',taxable:true},
  {id:'cdb_pre',title:'CDB',sub:'Prefixado',kind:'fixed',taxable:true},
  {id:'lci_cdi',title:'LCI',sub:'% do CDI',kind:'cdi',taxable:false},
  {id:'lca_cdi',title:'LCA',sub:'% do CDI',kind:'cdi',taxable:false},
  {id:'tesouro_selic',title:'Tesouro Selic',sub:'Meta Selic como proxy',kind:'selic',taxable:true,treasury:true},
  {id:'tesouro_pre',title:'Tesouro Prefixado',sub:'Até o vencimento',kind:'fixed',taxable:true,treasury:true},
  {id:'tesouro_ipca',title:'Tesouro IPCA+',sub:'Até o vencimento',kind:'ipca',taxable:true,treasury:true}
];
const money=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const number=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2,minimumFractionDigits:2}):'—';
function rateDate(d){if(!d)return 'Data indisponível';const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);return m?`${m[1]}/${m[2]}/${m[3]}`:d;}
function Input({label,children,help,htmlFor}){return <div className="mi-fi-field"><label htmlFor={htmlFor}>{label}</label>{children}{help&&<small>{help}</small>}</div>}
function Metric({label,value,help,main=false}){return <div className={`mi-fi-metric ${main?'featured':''}`}><span>{label}</span><strong>{value}</strong>{help&&<small>{help}</small>}</div>}
function Reference({label,data,unit='% a.a.'}){
  return <div className="mi-fi-reference"><span>{label}</span><strong>{data?.value==null?'Indisponível':`${number(data.value)}${unit==='%'?'%':'% a.a.'}`}</strong><small>{data?.asOf?`BCB · ${rateDate(data.asOf)}`:'Sem cotação oficial recente'}</small></div>
}
function NetChart({rows}){
  return <div className="mi-fi-chart" role="img" aria-label="Gráfico da evolução estimada do valor bruto e líquido por prazo de resgate">
    <ResponsiveContainer width="100%" height="100%"><AreaChart data={rows} margin={{top:16,right:10,bottom:0,left:0}}>
      <defs><linearGradient id="fiNetFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ededed" stopOpacity={0.18}/><stop offset="100%" stopColor="#ededed" stopOpacity={0}/></linearGradient></defs>
      <CartesianGrid stroke="#303237" strokeDasharray="3 7" vertical={false}/>
      <XAxis dataKey="days" tick={{fill:'#b0b0b0',fontSize:11}} tickFormatter={v=>`${v}d`} axisLine={false} tickLine={false} minTickGap={15}/>
      <YAxis width={63} tick={{fill:'#b0b0b0',fontSize:11}} tickFormatter={v=>`R$${Math.round(v/100)/10}k`} axisLine={false} tickLine={false} domain={['dataMin','auto']}/>
      <Tooltip cursor={{stroke:'#666'}} contentStyle={{background:'#161719',border:'1px solid #474747',borderRadius:9,color:'#fff'}} labelFormatter={v=>`Resgate no dia ${v}`} formatter={(v,key)=>[money(v),key==='net'?'Valor líquido':key==='gross'?'Valor bruto':'Valor inicial']}/>
      <Area name="gross" type="monotone" dataKey="gross" fill="transparent" stroke="#838589" strokeDasharray="5 5" strokeWidth={2} dot={false}/>
      <Area name="net" type="monotone" dataKey="net" fill="url(#fiNetFill)" stroke="#ffffff" strokeWidth={2.3} dot={false} activeDot={{r:4}}/>
    </AreaChart></ResponsiveContainer>
  </div>;
}
export default function FixedIncomePage(){
  const references=useData('/api/fixed-income/references',0);
  const [type,setType]=useState('cdb_cdi');
  const [principal,setPrincipal]=useState('1000');
  const [days,setDays]=useState('365');
  const [percentCDI,setPercentCDI]=useState('100');
  const [annualRate,setAnnualRate]=useState('12');
  const [adminFee,setAdminFee]=useState('0');
  const [otherSelic,setOtherSelic]=useState('0');
  const [overrideMode,setOverrideMode]=useState(false);
  const [manual,setManual]=useState({cdiAnnual:'',selicAnnual:'',ipcaAnnual:''});
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const product=PRODUCTS.find(p=>p.id===type)||PRODUCTS[0];
  const relevantIndex=product.kind==='cdi'?'cdiAnnual':product.kind==='selic'?'selicAnnual':product.kind==='ipca'?'ipcaAnnual':null;
  const latestRate=relevantIndex?references.data?.[relevantIndex]:null;
  const noRate=relevantIndex&&!latestRate;
  const minDeadline=type.startsWith('lc')&&Number(days)<184;
  const isTreasury=Boolean(product.treasury);
  useEffect(()=>{setResult(null);setError('');},[type,principal,days,percentCDI,annualRate,adminFee,otherSelic,manual,overrideMode]);
  const variants=useMemo(()=>result?.comparison?.length?result.comparison:[],[result]);
  async function simulate(event){
    event.preventDefault();setError('');setResult(null);setBusy(true);
    const overrides={};
    for(const [key,value] of Object.entries(manual)){
      if(overrideMode&&String(value).trim()!=='')overrides[key]=Number(value);
    }
    const payload={product:type,principal:Number(principal),days:Number(days),percentCDI:Number(percentCDI),annualRate:Number(annualRate),adminFeeAnnual:Number(adminFee),otherSelicBalance:Number(otherSelic),manualReferences:overrides};
    try{
      const response=await fetch('/api/fixed-income/simulate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const json=await response.json();
      if(!response.ok)throw new Error([json.error,...(json.details||[])].filter(Boolean).join(' '));
      setResult(json);
    }catch(err){setError(err.message||'Não foi possível calcular. Verifique as referências.');}
    finally{setBusy(false);}
  }
  const t=result?.totals;
  return <section className="mi-fi-page">
    <div className="mi-fi-heading"><div><span className="mi-fi-overline">FERRAMENTAS / RENDA FIXA</span><h1>Quanto rende, de verdade?</h1><p>Simule o resgate líquido, visualize os descontos e entenda os juros antes de investir.</p></div><div className="mi-fi-heading-mark"><Calculator size={25}/></div></div>
    <div className="mi-fi-rates" aria-label="Taxas de referência oficiais"><Reference label="CDI anualizado" data={references.data?.cdiAnnual}/><Reference label="Meta Selic" data={references.data?.selicAnnual}/><Reference label="IPCA acumulado 12 meses" data={references.data?.ipcaAnnual}/></div>
    {references.error&&<p className="mi-fi-ref-message">Não foi possível consultar o Banco Central. É possível preencher uma taxa de referência manual para realizar apenas uma simulação hipotética.</p>}
    <div className="mi-fi-layout">
      <form onSubmit={simulate} className="mi-fi-panel mi-fi-form">
        <div className="mi-fi-panel-title"><span className="mi-fi-num">01</span><div><h2>Configure a aplicação</h2><p>As taxas dos produtos são hipóteses informadas por você, não ofertas de bancos.</p></div></div>
        <div className="mi-fi-product-grid">{PRODUCTS.map(p=><button type="button" key={p.id} className={`mi-fi-product ${type===p.id?'active':''}`} aria-pressed={type===p.id} onClick={()=>setType(p.id)}><strong>{p.title}</strong><small>{p.sub}</small></button>)}</div>
        <div className="mi-fi-input-grid">
          <Input label="Valor da aplicação (R$)" htmlFor="fi-principal"><input id="fi-principal" type="number" min="1" step="0.01" value={principal} onChange={e=>setPrincipal(e.target.value)} required/></Input>
          <Input label="Prazo até resgate (dias corridos)" htmlFor="fi-days"><input id="fi-days" type="number" min="1" max="3650" step="1" value={days} onChange={e=>setDays(e.target.value)} required/></Input>
        </div>
        <div className="mi-fi-shortcuts">{[30,180,365,720,1080].map(v=><button key={v} type="button" className={Number(days)===v?'active':''} onClick={()=>setDays(String(v))}>{v===365?'1 ano':v===1080?'3 anos':`${v} dias`}</button>)}</div>
        {product.kind==='cdi'&&<Input label="Remuneração contratada (% do CDI)" htmlFor="fi-cdi" help="Ex.: 110 significa 110% do CDI. Não é uma taxa de oferta obtida automaticamente."><input id="fi-cdi" type="number" min="0" max="300" step="0.1" value={percentCDI} onChange={e=>setPercentCDI(e.target.value)}/></Input>}
        {(product.kind==='fixed'||product.kind==='ipca')&&<Input label={product.kind==='ipca'?'Juro real acima do IPCA (% a.a.)':'Taxa prefixada contratada (% a.a.)'} htmlFor="fi-rate" help="Informe a taxa do título que você está analisando. Não é uma oferta do mercado."><input id="fi-rate" type="number" min="0" max="60" step="0.01" value={annualRate} onChange={e=>setAnnualRate(e.target.value)}/></Input>}
        <div className="mi-fi-input-grid">
          <Input label="Taxa da corretora / administração (% a.a.)" htmlFor="fi-admin" help="0 se não houver taxa. A custódia B3 do Tesouro é calculada separadamente."><input id="fi-admin" type="number" min="0" max="5" step="0.01" value={adminFee} onChange={e=>setAdminFee(e.target.value)}/></Input>
          {type==='tesouro_selic'&&<Input label="Outros Tesouros Selic no seu CPF (R$)" htmlFor="fi-other" help="Serve para estimar a isenção de custódia B3 até R$ 10 mil por CPF."><input id="fi-other" type="number" min="0" step="0.01" value={otherSelic} onChange={e=>setOtherSelic(e.target.value)}/></Input>}
        </div>
        <details className="mi-fi-manual" open={Boolean(noRate)&&!references.loading}>
          <summary><span><Percent size={15}/> {noRate?'Taxa de referência indisponível':'Personalizar taxas de referência'}</span><ChevronDown size={16}/></summary>
          <label className="mi-fi-switch"><input type="checkbox" checked={overrideMode} onChange={e=>setOverrideMode(e.target.checked)}/> Usar minhas hipóteses de CDI, Selic ou IPCA</label>
          <div className="mi-fi-manual-grid">{[['cdiAnnual','CDI anual (% a.a.)'],['selicAnnual','Selic anual (% a.a.)'],['ipcaAnnual','IPCA projetado (% a.a.)']].map(([key,label])=><Input key={key} label={label} htmlFor={`manual-${key}`}><input id={`manual-${key}`} type="number" step="0.01" min="0" max="60" disabled={!overrideMode} value={manual[key]} placeholder={references.data?.[key]?.value??'Informe a taxa'} onChange={e=>setManual(old=>({...old,[key]:e.target.value}))}/></Input>)}</div>
          <p>Se preenchidas, essas taxas substituem a referência do Banco Central e ficam identificadas como entrada manual.</p>
        </details>
        {minDeadline&&<div className="mi-fi-notice"><CalendarDays size={17}/><span>LCI/LCA têm prazo mínimo legal e podem ter carência maior. Este prazo curto pode não representar uma aplicação disponível ou resgatável.</span></div>}
        {isTreasury&&<div className="mi-fi-notice"><Info size={17}/><span>A simulação de Tesouro Prefixado/IPCA+ considera manutenção até o vencimento hipotético. Antes disso, há marcação a mercado.</span></div>}
        <button type="submit" className="mi-fi-submit" disabled={busy}>{busy?<><RefreshCw className="mi-fi-spin" size={17}/> Calculando...</>:<><Calculator size={18}/> Calcular valor líquido <ArrowUpRight size={17}/></>}</button>
        {error&&<p className="mi-fi-error" role="alert">{error}</p>}
      </form>
      <div className="mi-fi-results-col">
        {!result?<div className="mi-fi-panel mi-fi-empty"><div className="mi-fi-illustration"><div className="mi-fi-big-number">R$</div><div className="mi-fi-rise-line"><svg viewBox="0 0 300 100" aria-hidden="true"><path d="M0 88 L65 77 L124 69 L177 51 L233 38 L300 10" fill="none" stroke="#eee" strokeWidth="3"/><path d="M0 88 L65 77 L124 69 L177 51 L233 38 L300 10 L300 100 L0 100Z" fill="url(#gradient)"/><defs><linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff" stopOpacity=".15"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient></defs></svg></div></div><h2>Seu dinheiro, depois dos impostos.</h2><p>Escolha o produto, informe a taxa da aplicação e veja o valor final já descontando tributos e taxas estimadas.</p><span><ShieldCheck size={15}/> Simulação transparente, sem prometer rentabilidade.</span></div>
        :<>
          <div className="mi-fi-panel mi-fi-output"><div className="mi-fi-panel-title"><span className="mi-fi-num">02</span><div><h2>Resultado líquido estimado</h2><p>{result.label} · {result.days} dias · {result.assumption}</p></div></div>
            <div className="mi-fi-stats"><Metric label="Valor líquido no resgate" value={money(t.netTotal)} main help="Já com IR, IOF e taxas estimadas"/><Metric label="Ganho líquido" value={money(t.netGain)} help={`${number(t.netReturnPct)}% sobre o principal`}/><Metric label="Rendimento bruto" value={money(t.grossGain)} help={`Taxa equivalente: ${number(result.rateAnnual)}% a.a.`}/></div>
            <div className="mi-fi-breakdown"><div><span>Valor investido</span><strong>{money(result.principal)}</strong></div><div><span>Ganho bruto</span><strong>{money(t.grossGain)}</strong></div><div className="mi-fi-deduction"><span>IOF ({number(t.iofRate)}% sobre rendimento)</span><strong>− {money(t.iof)}</strong></div><div className="mi-fi-deduction"><span>IR ({number(t.irRate)}% sobre rendimento após IOF)</span><strong>− {money(t.ir)}</strong></div><div className="mi-fi-deduction"><span>Custódia B3 (estimada)</span><strong>− {money(t.custody)}</strong></div><div className="mi-fi-deduction"><span>Taxa administração (estimada)</span><strong>− {money(t.admin)}</strong></div><div className="mi-fi-total"><span>Valor líquido estimado</span><strong>{money(t.netTotal)}</strong></div></div>
            <div className="mi-fi-source"><Info size={15}/> Referência: {result.rateSource}{result.rateAsOf?` · ${rateDate(result.rateAsOf)}`:''}. Cálculo em {new Date(result.generatedAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}.</div>
          </div>
          <div className="mi-fi-panel mi-fi-chart-panel"><div className="mi-fi-panel-title"><span className="mi-fi-num">03</span><div><h2>Evolução do investimento</h2><p>Quanto receberia se o resgate acontecesse em cada data.</p></div></div><div className="mi-fi-legend"><span><i className="mi-fi-legend-net"/> Líquido</span><span><i className="mi-fi-legend-gross"/> Bruto</span></div><NetChart rows={result.series}/></div>
          {variants.length>0&&<div className="mi-fi-panel mi-fi-compare"><h2>Comparação educativa</h2><p>Mesmo valor e prazo; taxas ilustrativas, não ofertas disponíveis.</p>{variants.map(c=><div className="mi-fi-compare-row" key={c.product}><div><strong>{c.label}</strong><span>{number(c.rateAnnual)}% a.a. equivalente</span></div><div className="mi-fi-compare-val"><strong>{money(c.netGain)}</strong><div className="mi-fi-track"><div style={{width:`${100*Math.max(0,c.netGain)/Math.max(1,...variants.map(x=>Math.max(0,x.netGain)))}%`}}/></div></div></div>)}<small>Comparação não considera carência individual, limites de aplicação, risco de crédito ou preços de mercado.</small></div>}
          <details className="mi-fi-panel mi-fi-details" open><summary><CircleHelp size={17}/> Como calculamos e quais são os limites? <ChevronDown size={17}/></summary><p>{result.method}</p>{result.notes.map((note,i)=><p key={i}>• {note}</p>)}<div className="mi-fi-links"><a href={result.sources.ir} target="_blank" rel="noreferrer">IR / Tesouro Direto ↗</a><a href={result.sources.iof} target="_blank" rel="noreferrer">IOF / CVM ↗</a><a href={result.sources.isencao} target="_blank" rel="noreferrer">Isenção LCI/LCA / Receita ↗</a></div></details>
        </>}
      </div>
    </div>
    <p className="mi-fi-disclaimer"><ShieldCheck size={17}/> Os cálculos são estimativas educativas com hipóteses constantes. Rentabilidade futura, preço de resgate, impostos e taxas efetivos dependem do produto e das condições do contrato. Não é recomendação de investimento.</p>
  </section>;
}
