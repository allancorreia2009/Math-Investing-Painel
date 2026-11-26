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
    <h2>Renda fixa</h2>
    <div className="research-strip">{references.map(([key,label])=>{
      const row=refs.data?.[key];
      return <div key={key}><strong>{label} {pct(row?.value,false)}</strong><small>{row?.source||'BCB'} · {row?.asOf||'—'}</small></div>;
    })}</div>
    <form onSubmit={run}>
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
        <label className="inline-option"><input type="checkbox" checked={longTerm} onChange={e=>setLongTerm(e.target.checked)}/> Sem limite de tempo</label>
        <label className="inline-option"><input type="checkbox" checked={liquidOnly} onChange={e=>setLiquidOnly(e.target.checked)}/> Comparar só liquidez diária</label>
        <button type="submit" disabled={busy}>{busy?'Simulando…':'Simular'}</button>
      </div>
      <details className="fixed-options"><summary>Editar hipóteses da comparação</summary>
        <div className="research-form">{Object.entries(FIXED_SCENARIOS).filter(([,config])=>config.rate!==null).map(([key,config])=>
          <label key={key}>{FIXED_PRODUCTS[key].label} · {kinds(key)}<input type="number" min="0" max={FIXED_PRODUCTS[key].index==='cdi'?300:60} step=".01" placeholder={config.rate} value={rates[key]??''} onChange={e=>setRates({...rates,[key]:e.target.value})}/></label>)}</div>
        <div className="research-form">{references.map(([key,label])=><label key={key}>{label} manual (% a.a.)<input type="number" min="0" max="60" step=".01" value={manual[key]??''} onChange={e=>setManual({...manual,[key]:e.target.value})}/></label>)}</div>
      </details>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result&&<div aria-live="polite">
      <h3>Comparação por lucro líquido</h3>
      {winner ? <>
        <div className="fixed-winner">
          <div><small>{brl(result.principal)} aplicados por {result.days} dias</small>
            <strong>{winner.label}</strong>
            <small>{winner.netGain > 0 ? 'Maior lucro líquido na simulação' : 'Melhor resultado líquido na simulação'}</small></div>
          <dl><div><dt>Lucro bruto</dt><dd>{brl(winner.grossGain)}</dd></div>
            <div><dt>Lucro líquido</dt><dd>{brl(winner.netGain)}</dd></div></dl>
        </div>
        <div className="research-scroll"><table><thead><tr><th>Produto</th><th>Lucro bruto</th><th>Lucro líquido</th><th>Saldo bruto</th><th>Saldo líquido</th><th>Liquidez</th><th>FGC</th></tr></thead><tbody>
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
      <small>* Por CPF e instituição ou conglomerado, sujeito aos limites do FGC. Taxas hipotéticas. Confirme carência, vencimento e liquidez da oferta.</small>
    </div>}
  </section>;
}
