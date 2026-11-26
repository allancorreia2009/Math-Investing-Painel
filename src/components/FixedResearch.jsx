import React,{useState} from 'react';
import {Area,AreaChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {FIXED_PRODUCTS} from '../../server/intelligence/fixed-income';
import {FIXED_SCENARIOS} from '../../server/intelligence/fixed-comparison';
import {brl,compact,decimal,pct} from '../lib/format';
import {useData} from '../lib/useData';
import './research.css';

const factors={dias:1,meses:365/12,anos:365};
const references=[['cdiAnnual','CDI'],['selicAnnual','Selic'],['ipcaAnnual','IPCA 12 meses']];
const kinds=product=>FIXED_PRODUCTS[product].index==='cdi'?'Taxa (% do CDI)'
  :FIXED_PRODUCTS[product].index==='ipca'?'Taxa real (% a.a.)':'Taxa (% a.a.)';
function parseMoney(value){return Number(value.replace(/[^\d,.]/g,'').replace(/\./g,'').replace(',','.'));}

export default function FixedResearch() {
  const refs=useData('/api/fixed-income/references');
  const [amount,setAmount]=useState('R$ 1.000,00');
  const [length,setLength]=useState('12');
  const [unit,setUnit]=useState('meses');
  const [longTerm,setLongTerm]=useState(false);
  const [liquidOnly,setLiquidOnly]=useState(false);
  const [product,setProduct]=useState('cdb_cdi');
  const [rates,setRates]=useState({});
  const [manual,setManual]=useState({});
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState(null);
  const [error,setError]=useState(null);
  const scenario=FIXED_SCENARIOS[product];
  async function run(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    setResult(null);
    try {
      const response=await fetch('/api/fixed-income/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        principal:parseMoney(amount),days:Math.round(Number(length)*factors[unit]),product,longTerm,liquidOnly,
        scenarios:Object.fromEntries(Object.entries(rates).filter(([,value])=>value!=='').map(([key,value])=>[key,Number(value)])),
        manualReferences:Object.fromEntries(Object.entries(manual).filter(([,value])=>value!=='').map(([key,value])=>[key,Number(value)])),
      })});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Falha ao simular.');
      setResult(data);
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const winner=result?.ranking[0];
  const totals=result?.selected?.totals;
  const summary=result?.selected?.summary;
  return <section className="research fixed-research">
    <div className="fixed-heading"><div><span className="fixed-eyebrow">INVESTIMENTOS / SIMULADOR</span><h2>Faça seu dinheiro render</h2><p>Compare investimentos de renda fixa e descubra quanto seu patrimônio pode crescer.</p></div><div className="fixed-heading-badge">RENDA FIXA <span>↗</span></div></div>
    <div className="research-strip">{references.map(([key,label])=>{
      const row=refs.data?.[key];
      return <div key={key}><strong>{label} {pct(row?.value,false)}</strong><small>{row?.source||'BCB'} · {row?.asOf||'—'}</small></div>;
    })}</div>
    <form onSubmit={run} className="fixed-simulator"><div className="fixed-section-heading"><div><span className="fixed-eyebrow">PLANEJE SEU INVESTIMENTO</span><h3>Simule seus rendimentos</h3><p>Informe o valor e o prazo para comparar os cenários.</p></div><span className="fixed-step">01</span></div>
      <div className="research-form">
        <label>Valor a investir<input inputMode="decimal" required value={amount} onChange={e=>setAmount(e.target.value)} onBlur={()=>{const value=parseMoney(amount);if(value>0)setAmount(brl(value));}}/></label>
        {!longTerm && <>
          <label>Prazo<input type="number" required min="1" step="1" value={length} onChange={e=>setLength(e.target.value)}/></label>
          <label>Unidade<select value={unit} onChange={e=>setUnit(e.target.value)}>{Object.keys(factors).map(value=><option key={value}>{value}</option>)}</select></label>
        </>}
        <label>Produto<select value={product} onChange={e=>setProduct(e.target.value)}>{Object.entries(FIXED_PRODUCTS).map(([key,row])=><option key={key} value={key}>{row.label}</option>)}</select></label>
        {scenario.rate!==null&&<label>{kinds(product)}<input type="number" min="0" max={FIXED_PRODUCTS[product].index==='cdi'?300:60} step=".01" placeholder={scenario.rate} value={rates[product]??''}
          onChange={e=>setRates({...rates,[product]:e.target.value})}/></label>}
      </div>
      <div className="research-strip">
        <label className="inline-option"><input type="checkbox" checked={longTerm} onChange={e=>setLongTerm(e.target.checked)}/> Projetar por 20 anos</label>
        <label className="inline-option"><input type="checkbox" checked={liquidOnly} onChange={e=>setLiquidOnly(e.target.checked)}/> Comparar só liquidez diária</label>
        <button className="fixed-submit" type="submit" disabled={busy}>{busy?'Simulando…':'Encontrar maior lucro'}</button>
      </div>
      <details className="fixed-options"><summary>Editar hipóteses da comparação</summary>
        <div className="research-form">{Object.entries(FIXED_SCENARIOS).filter(([,config])=>config.rate!==null).map(([key,config])=>
          <label key={key}>{FIXED_PRODUCTS[key].label} · {kinds(key)}<input type="number" min="0" max={FIXED_PRODUCTS[key].index==='cdi'?300:60} step=".01" placeholder={config.rate} value={rates[key]??''} onChange={e=>setRates({...rates,[key]:e.target.value})}/></label>)}</div>
        <div className="research-form">{references.map(([key,label])=><label key={key}>{label} manual (% a.a.)<input type="number" min="0" max="60" step=".01" value={manual[key]??''} onChange={e=>setManual({...manual,[key]:e.target.value})}/></label>)}</div>
      </details>
    </form>
    {error&&<p className="fixed-error" role="alert">{error}</p>}
    {!result&&!busy&&<div className="fixed-empty"><strong>Compare suas possibilidades</strong><p>Preencha os dados acima e clique em Simular para ver o lucro estimado de cada investimento.</p><small>CDI é uma taxa de referência; CDB, LCI e LCA são investimentos que podem render um percentual dela.</small></div>}
    {result&&<div aria-live="polite">
      <div className="fixed-section-heading fixed-results-heading"><div><span className="fixed-eyebrow">RESULTADO DA SIMULAÇÃO</span><h3>Investimento com maior lucro líquido</h3><p>Com base no valor, prazo e hipóteses informados.</p></div><span className="fixed-step">02</span></div>
      {winner ? <>
        <div className="fixed-winner">
          <div><small>{brl(result.principal)} aplicados por {result.days} dias</small>
            <strong>{winner.label}</strong>
            <small>{result.difference === 0 ? 'Empatado no melhor resultado líquido' : 'Melhor resultado entre os cenários comparados'}</small></div>
          <dl><div><dt>Saldo líquido estimado</dt><dd>{brl(winner.netTotal)}</dd></div>
            <div><dt>Lucro líquido</dt><dd>{brl(winner.netGain)}</dd></div></dl>
        </div>
        <div className="fixed-comparison-cards">{result.ranking.map((row,index)=><article className="fixed-comparison-card" key={row.product}><div className="fixed-card-top"><span className="fixed-card-index">{String(index+1).padStart(2,'0')}</span>{index===0&&<span className="fixed-best">MAIOR LUCRO</span>}</div><strong>{row.label}</strong><span className="fixed-card-label">Lucro líquido estimado</span><b>{brl(row.netGain)}</b><div className="fixed-card-footer"><span>Saldo líquido</span><strong>{brl(row.netTotal)}</strong></div></article>)}</div>
        <h3 className="fixed-table-title">Detalhamento da comparação</h3><div className="research-scroll"><table><thead><tr><th>Produto</th><th>Lucro bruto</th><th>Lucro líquido</th><th>Saldo bruto</th><th>Saldo líquido</th><th>Liquidez</th><th>FGC</th></tr></thead><tbody>
        {result.ranking.map(row=><tr key={row.product}><td>{row.label}</td>
          <td>{brl(row.grossGain)}</td><td>{brl(row.netGain)}</td><td>{brl(row.grossTotal)}</td><td>{brl(row.netTotal)}</td>
          <td>{row.liquidity}</td><td>{row.fgc?'Até R$ 250 mil*':'—'}</td></tr>)}
        </tbody></table></div>
        {result.difference!==null&&<p>{result.difference===0?'Os dois primeiros cenários empataram.':`Vantagem sobre o segundo: ${brl(result.difference)} líquidos.`}</p>}
      </>:<p>Nenhum cenário elegível com as taxas disponíveis.</p>}

      {result.selectedIssue&&<p>{result.selectedIssue}</p>}
      {totals&&<>
        <h3>{result.selected.label} · {result.selected.days} dias</h3>
        <p>Saldo bruto <strong>{brl(totals.grossTotal)}</strong> · Saldo líquido <output>{brl(totals.netTotal)}</output> · {pct(summary.annual,false)} a.a. líquidos</p>
        <dl className="research-metrics">{[['Lucro bruto',brl(totals.grossGain)],['IR',brl(totals.ir)],['IOF',brl(totals.iof)],['Custódia B3',brl(totals.custody)],['Lucro líquido',brl(totals.netGain)],['CDI líquido equivalente',pct(summary.netCdi,false)],
          ...(summary.realGain!==null?[['Ganho real',brl(summary.realGain)]]:[])].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <small>{result.selected.rateSource} · {result.selected.rateAsOf||'sem data de referência'} · {decimal(result.selected.rateAnnual)}% a.a. brutos</small>
      </>}
      {!!result.evolution.length&&<>
        <h3>Projeção · 1, 5, 10 e 20 anos</h3>
        <div className="research-chart"><ResponsiveContainer><AreaChart data={result.evolution}>
          <XAxis dataKey="year" tickFormatter={year=>year+'a'}/><YAxis tickFormatter={compact}/>
          <Tooltip formatter={brl}/><Area dataKey="net" name="Valor líquido" stroke="#B8A06A" fill="#B8A06A" fillOpacity={.15} isAnimationActive={false}/>
        </AreaChart></ResponsiveContainer></div>
      </>}
      {!!result.unavailable.length&&<details><summary>Cenários sem dados ({result.unavailable.length})</summary>
        <ul>{result.unavailable.map(row=><li key={row.product}>{FIXED_PRODUCTS[row.product].label} · {row.reason}</li>)}</ul></details>}
      <small>* Por CPF e instituição ou conglomerado, sujeito aos limites do FGC. Taxas hipotéticas, não ofertas. O resultado depende das premissas e das taxas futuras. CDI é uma referência, não um investimento. Confirme carência, vencimento e liquidez da oferta.</small>
    </div>}
  </section>;
}
