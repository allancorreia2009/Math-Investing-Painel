import React,{useEffect,useState} from 'react';
import {Activity,RefreshCw,ShieldAlert,Clock3} from 'lucide-react';
import './provider-diagnostics.css';

const stateText={ok:'Respondendo',degraded:'Modo alternativo',error:'Falha detectada',limited:'Limite atingido',untested:'Não testada','needs-key':'Exige chave'};
const formatDate=value=>value?new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Sem consulta';
export default function ProviderDiagnostics(){
  const [report,setReport]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    let live=true;
    fetch('/api/providers/status').then(r=>{if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json()})
      .then(data=>{if(live)setReport(data)}).catch(e=>{if(live)setError(e.message)});
    return()=>{live=false};
  },[]);
  const check=async()=>{
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/providers/check',{method:'POST'});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||`HTTP ${response.status}`);
      const latest=await fetch('/api/providers/status');
      if(!latest.ok)throw new Error(`HTTP ${latest.status}`);
      setReport(await latest.json());
    }catch(e){setError(e.message)}finally{setBusy(false)}
  };
  return <section className="mi-provider-diagnostics" aria-label="Conexão com fornecedores de dados">
    <div className="mi-provider-diagnostics-head">
      <div><h2><Activity size={18}/> Estado das integrações</h2><p>Resultado das últimas consultas, separado por fonte.</p></div>
      <button type="button" disabled={busy} onClick={check}><RefreshCw size={15} className={busy?'mi-spin':''}/>{busy?'Verificando...':'Testar conexões'}</button>
    </div>
    <div className="mi-provider-grid">
      {(report?.providers||[]).map(p=><article key={p.id} className="mi-provider-item">
        <div className="mi-provider-line"><strong>{p.name}</strong><span className={`mi-provider-state ${p.state}`}>{stateText[p.state]||p.state}</span></div>
        <p>{p.purpose}</p>
        <small><Clock3 size={12}/>{formatDate(p.lastCheckedAt)}</small>
        {p.warning&&p.state!=='ok'&&<div className="mi-provider-warning" title={p.warning}>{p.warning}</div>}
      </article>)}
    </div>
    <div className="mi-provider-footnote"><ShieldAlert size={14}/> Testar consome requisições das APIs. Um resultado positivo não garante tempo real; o plano e o horário de cada cotação continuam valendo.</div>
    {report&&<div className="mi-provider-cvm">CVM: {report.cvm?.state==='imported'?'arquivos contábeis locais identificados':'importação DFP/ITR pendente'} · Cache: {report.cache?.entries??0} entradas</div>}
    {error&&<p className="mi-provider-error" role="alert">Falha no diagnóstico: {error}</p>}
  </section>;
}
