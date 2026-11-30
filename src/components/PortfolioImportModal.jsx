import React,{useEffect,useRef,useState} from 'react';
import {FileImage,Plus,Trash2,X} from 'lucide-react';
import {parseEquityText,parseFixedText} from '../lib/portfolio-ocr.js';
import './portfolio-import.css';

const newId=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
const number=value=>{const v=String(value??'').trim().replace(',','.');return v?Number(v):NaN};
const empty=(type)=>type==='equity'?{id:newId(),type,symbol:'',quantity:'',price:'',date:''}:{id:newId(),type,name:'',amount:'',currentValue:'',date:'',maturity:''};

export default function PortfolioImportModal({initialType='equity',onClose,onSave}){
  const [type,setType]=useState(initialType);
  const [rows,setRows]=useState([]);
  const [text,setText]=useState('');
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
  useEffect(()=>{const listener=e=>{if(e.key==='Escape'&&!busy)onClose()};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener)},[onClose,busy]);
  async function readFiles(event){
    const files=[...(event.target.files||[])];event.target.value='';
    if(!files.length)return;
    if(files.length>5||files.some(file=>!file.type.startsWith('image/')||file.size>10*1024*1024)){setError('Selecione até 5 imagens de até 10 MB cada.');return}
    setError('');setStatus('Preparando a leitura…');setBusy(true);
    let worker;
    try{
      const {createWorker}=await import('tesseract.js');
      worker=await createWorker('por',1,{logger:message=>{if(alive.current&&message.status==='recognizing text')setStatus(`Lendo imagem… ${Math.round(message.progress*100)}%`)}});
      const found=[],texts=[];
      for(const [index,file] of files.entries()){
        if(!alive.current)break;
        setStatus(`Lendo imagem ${index+1} de ${files.length}…`);
        const result=await worker.recognize(file);
        const content=result.data.text||'';texts.push(`Imagem ${index+1}: ${file.name}\n${content}`);
        if(type==='equity'){
          const parsed=parseEquityText(content);
          found.push(...parsed.map(item=>({...empty('equity'),...item,quantity:item.quantity??'',price:item.price??''})));
        }else{
          const item=parseFixedText(content);
          found.push({...empty('fixed'),...item,amount:item.amount??''});
        }
      }
      if(alive.current){setText(texts.join('\n\n'));setRows(previous=>[...previous,...found]);setStatus(found.length?`${found.length} registro(s) para revisar.`:'Nenhum ativo identificado. Adicione os dados manualmente.');}
    }catch{if(alive.current)setError('Não foi possível ler a imagem. Verifique sua conexão e tente novamente, ou preencha os dados manualmente.');}
    finally{if(worker)await worker.terminate();if(alive.current)setBusy(false)}
  }
  function update(id,field,value){setRows(old=>old.map(row=>row.id===id?{...row,[field]:value}:row))}
  function save(){
    setError('');
    if(!rows.length){setError('Adicione pelo menos um registro para continuar.');return}
    const normalized=[];
    for(const row of rows){
      if(row.date&&!/^\d{4}-\d{2}-\d{2}$/.test(row.date)){setError('Confira as datas informadas.');return}
      if(row.type==='equity'){
        const symbol=row.symbol.trim().toUpperCase(),quantity=number(row.quantity),price=number(row.price);
        if(!/^[A-Z]{4}\d{1,2}$/.test(symbol)||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(price)||price<=0){setError('Confira o ticker, a quantidade e o preço médio de todas as ações.');return}
        normalized.push({id:row.id,type:'equity',symbol,quantity,price,date:row.date?`${row.date}T12:00:00.000Z`:null});
      }else{
        const amount=number(row.amount),currentValue=row.currentValue===''?null:number(row.currentValue);
        if(!row.name.trim()||!Number.isFinite(amount)||amount<=0||(currentValue!==null&&(!Number.isFinite(currentValue)||currentValue<=0))){setError('Confira o nome e os valores da renda fixa.');return}
        normalized.push({id:row.id,type:'fixed',name:row.name.trim(),amount,currentValue,date:row.date||null,maturity:row.maturity||null});
      }
    }
    onSave(normalized);onClose();
  }
  return <div className="modal-backdrop import-backdrop" onMouseDown={()=>{if(!busy)onClose()}}><section className="import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title" onMouseDown={e=>e.stopPropagation()}>
    <header className="import-header"><div><span className="eyebrow">MINHA CARTEIRA</span><h2 id="import-title">Importar por imagem</h2><p>Leia seus prints e confira os dados antes de salvar.</p></div><button type="button" onClick={onClose} disabled={busy} aria-label="Fechar"><X size={20}/></button></header>
    <div className="import-type" aria-label="Tipo de investimento"><button type="button" disabled={busy} aria-pressed={type==='equity'} onClick={()=>setType('equity')}>Ações e fundos</button><button type="button" disabled={busy} aria-pressed={type==='fixed'} onClick={()=>setType('fixed')}>Renda fixa</button></div>
    <label className={`import-upload ${busy?'disabled':''}`}><FileImage size={22}/><span><strong>Selecionar prints</strong><small>Até 5 imagens por vez · PNG ou JPEG</small></span><input type="file" accept="image/*" multiple disabled={busy} onChange={readFiles}/></label>
    <p className="import-privacy">As imagens são lidas neste navegador e não são salvas. Na primeira leitura, os arquivos de reconhecimento são baixados pela internet.</p>
    {status&&<p className="import-status" role="status">{status}</p>}
    {rows.map((row,index)=><fieldset className="import-record" key={row.id}><legend>{row.type==='equity'?'Ação ou fundo':'Renda fixa'} {index+1}</legend><button type="button" className="import-remove" disabled={busy} aria-label={`Remover registro ${index+1}`} onClick={()=>setRows(old=>old.filter(item=>item.id!==row.id))}><Trash2 size={17}/></button>
      <div className="import-fields">{row.type==='equity'?<><label>Ticker<input value={row.symbol} onChange={e=>update(row.id,'symbol',e.target.value.toUpperCase())} placeholder="Ex.: PETR4"/></label><label>Quantidade<input type="number" min="0" step="any" value={row.quantity} onChange={e=>update(row.id,'quantity',e.target.value)} placeholder="0"/></label><label>Preço médio (R$)<input type="number" min="0" step="any" value={row.price} onChange={e=>update(row.id,'price',e.target.value)} placeholder="0,00"/></label></>:<><label>Investimento<input value={row.name} onChange={e=>update(row.id,'name',e.target.value)} placeholder="Ex.: CDB Banco"/></label><label>Valor aplicado (R$)<input type="number" min="0" step="any" value={row.amount} onChange={e=>update(row.id,'amount',e.target.value)} placeholder="0,00"/></label><label>Valor atual (R$) · opcional<input type="number" min="0" step="any" value={row.currentValue} onChange={e=>update(row.id,'currentValue',e.target.value)} placeholder="Não informado"/></label></>}<label>Data de início · opcional<input type="date" value={row.date} onChange={e=>update(row.id,'date',e.target.value)}/></label>{row.type==='fixed'&&<label>Vencimento · opcional<input type="date" value={row.maturity} onChange={e=>update(row.id,'maturity',e.target.value)}/></label>}</div></fieldset>)}
    <button type="button" className="import-add" disabled={busy} onClick={()=>setRows(old=>[...old,empty(type)])}><Plus size={16}/> Adicionar {type==='equity'?'ação':'renda fixa'} manualmente</button>
    {text&&<details className="import-raw"><summary>Ver texto reconhecido</summary><pre>{text}</pre></details>}
    {error&&<p className="import-error" role="alert">{error}</p>}
    <footer><p>Confira os valores e datas: a leitura de imagens pode conter erros.</p><button type="button" onClick={save} disabled={busy||!rows.length}>Salvar na carteira</button></footer>
  </section></div>;
}
