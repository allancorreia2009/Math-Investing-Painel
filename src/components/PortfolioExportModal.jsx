import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Download,FileSpreadsheet,FileText,FolderArchive,Info,ShieldCheck,Upload,X} from 'lucide-react';
import {buildPortfolioSnapshot,portfolioCSV,portfolioXLSX,portfolioPrintHTML,createPortfolioBackup,parsePortfolioBackup,downloadBlob,portfolioFilename} from '../lib/portfolio-export.js';
import {brl} from '../lib/format.js';
import './portfolio-export.css';

export default function PortfolioExportModal({positions,stocks,onClose,onImport,onNotify}){
  const [error,setError]=useState('');
  const fileRef=useRef(null);
  const snapshot=useMemo(()=>{
    try{return buildPortfolioSnapshot(positions,stocks)}catch{return null}
  },[positions,stocks]);
  useEffect(()=>{
    const key=e=>{if(e.key==='Escape')onClose()};
    document.addEventListener('keydown',key);
    const was=document.body.style.overflow;document.body.style.overflow='hidden';
    return ()=>{document.removeEventListener('keydown',key);document.body.style.overflow=was};
  },[onClose]);
  const ready=Boolean(snapshot?.positions?.length);
  function runExport(type){
    setError('');
    if(!ready){setError('Adicione uma posição à carteira antes de exportar.');return}
    try {
      if(type==='csv'){
        downloadBlob(new Blob([portfolioCSV(snapshot)],{type:'text/csv;charset=utf-8'}),portfolioFilename('csv',snapshot.generatedAt));
      }else if(type==='xlsx'){
        downloadBlob(portfolioXLSX(snapshot),portfolioFilename('xlsx',snapshot.generatedAt));
      }else if(type==='json'){
        downloadBlob(new Blob([createPortfolioBackup(positions)],{type:'application/json;charset=utf-8'}),portfolioFilename('json',snapshot.generatedAt));
      }else if(type==='pdf'){
        // PDF gerado pelo comando de impressão do navegador, sem biblioteca externa ou envio de dados.
        const win=window.open('about:blank','_blank');
        if(!win){setError('Seu navegador bloqueou a nova aba. Permita pop-ups para exportar PDF.');return}
        win.document.open();win.document.write(portfolioPrintHTML(snapshot));win.document.close();win.focus();
        onNotify?.('Relatório aberto. Clique em “Imprimir / Salvar como PDF” e escolha PDF.');
        return;
      }
      onNotify?.(`Exportação ${type.toUpperCase()} iniciada.`);
    } catch(e){setError(e?.message||'Não foi possível gerar o arquivo.');}
  }
  async function restore(e){
    const file=e.target.files?.[0];
    if(!file)return;
    setError('');
    try{
      if(file.size>1024*1024)throw new Error('Backup acima de 1 MB.');
      const next=parsePortfolioBackup(await file.text());
      const accept=window.confirm(`Restaurar ${next.length} posição(ões)? Isto substituirá as ${positions.length} posições locais atuais. Exporte um backup antes, se quiser preservá-las.`);
      if(!accept)return;
      onImport(next);
      onNotify?.(`Backup restaurado: ${next.length} posição(ões).`);
      onClose();
    }catch(err){setError(err.message||'Não foi possível importar o backup.');}
    finally{if(fileRef.current)fileRef.current.value=''}
  }
  return <div className="modal-backdrop mi-export-backdrop" onMouseDown={onClose}>
    <section role="dialog" aria-modal="true" aria-labelledby="mi-export-title" className="mi-export-modal" onMouseDown={e=>e.stopPropagation()}>
      <div className="mi-export-header"><div><span className="eyebrow">RELATÓRIO DE INVESTIMENTOS</span><h2 id="mi-export-title">Exportar minha carteira</h2><p>Escolha o formato do relatório ou faça um backup das suas posições.</p></div><button type="button" className="mi-export-close" aria-label="Fechar exportação" onClick={onClose}><X size={20}/></button></div>
      <div className="mi-export-summary"><div><span>Posições</span><strong>{snapshot?.totals?.count??0}</strong></div><div><span>Capital registrado</span><strong>{brl(snapshot?.totals?.totalInvested)}</strong></div><div><span>Sem cotação</span><strong>{snapshot?.totals?.missing??'—'}</strong></div></div>
      <div className="mi-export-choices">
        <button type="button" disabled={!ready} onClick={()=>runExport('pdf')}><span className="mi-export-icon"><FileText size={22}/></span><span><strong>Relatório PDF</strong><small>Resumo, ativos e alocação. Salve em PDF pela opção de impressão.</small></span><Download size={16}/></button>
        <button type="button" disabled={!ready} onClick={()=>runExport('xlsx')}><span className="mi-export-icon"><FileSpreadsheet size={22}/></span><span><strong>Planilha Excel (.xlsx)</strong><small>Resumo, posições, fórmulas e metodologia; editável.</small></span><Download size={16}/></button>
        <button type="button" disabled={!ready} onClick={()=>runExport('csv')}><span className="mi-export-icon"><FileSpreadsheet size={22}/></span><span><strong>Arquivo CSV</strong><small>Posições e dados disponíveis para Excel ou Google Planilhas.</small></span><Download size={16}/></button>
        <button type="button" disabled={!ready} onClick={()=>runExport('json')}><span className="mi-export-icon"><FolderArchive size={22}/></span><span><strong>Backup (.json)</strong><small>Salva posições para restaurar em outro navegador.</small></span><Download size={16}/></button>
      </div>
      <div className="mi-export-restore"><div><Upload size={18}/><span><strong>Restaurar carteira</strong><small>Importe um backup Math Investing (.json). Substitui as posições locais após sua confirmação.</small></span></div><label htmlFor="mi-export-input">Selecionar arquivo</label><input ref={fileRef} id="mi-export-input" accept=".json,application/json" type="file" onChange={restore}/></div>
      {error&&<p className="mi-export-error" role="alert">{error}</p>}
      <div className="mi-export-footer"><Info size={16}/><span>Carteira simulada. Sem dividendos, impostos e taxas. As cotações podem estar atrasadas ou indisponíveis. A exportação é local e não inclui chaves de API.</span><ShieldCheck size={16}/></div>
    </section>
  </div>;
}
