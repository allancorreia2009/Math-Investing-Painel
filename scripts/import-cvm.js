#!/usr/bin/env node
// Importação REAL de DFP/ITR da CVM. Execute manualmente (arquivos volumosos).
// Não depende de scraping; arquivos abertos oficiais, URL e período explicitados.
import {createWriteStream,existsSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import unzipper from 'unzipper';
import iconv from 'iconv-lite';
import {parse} from 'csv-parse';
import {createCvmAccumulator} from '../server/providers/cvm-model.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dbDir=path.join(root,'data','cvm');
mkdirSync(dbDir,{recursive:true});
const year=Number(process.argv.find(arg=>/^20\d{2}$/.test(arg))||new Date().getFullYear());
const type=(process.argv.find(arg=>/^--(?:dfp|itr)$/i.test(arg))||'--dfp').slice(2).toUpperCase();
if(year<2019||year>new Date().getFullYear()||!['DFP','ITR'].includes(type))throw new Error('Uso: npm run cvm:import -- 2025 --dfp (ou 2026 --itr)');
const lower=type.toLowerCase();
const url=`https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/${type}/DADOS/${lower}_cia_aberta_${year}.zip`;
const dest=path.join(dbDir,`${lower}_cia_aberta_${year}.zip`);
const output=path.join(dbDir,`${lower}_${year}.json`);
const MAX_ZIP_SIZE=450*1024*1024;
if(process.argv.includes('--refresh') && existsSync(dest))rmSync(dest);
async function download(){
  if(existsSync(dest)){console.log(`[CVM] Usando ZIP local ${path.basename(dest)}; remova-o para baixar atualização`);return;}
  console.log(`[CVM] Baixando arquivo oficial ${url}`);
  const r=await fetch(url,{signal:AbortSignal.timeout(240_000),headers:{'User-Agent':'MathInvesting/4.0 (research terminal)'}});
  if(!r.ok)throw new Error(`CVM HTTP ${r.status}: ${url}`);
  const size=Number(r.headers.get('content-length'));
  if(size>MAX_ZIP_SIZE)throw new Error('ZIP excede o tamanho máximo de segurança');
  let received=0;
  const checked=Readable.fromWeb(r.body).on('data',chunk=>{received+=chunk.length;if(received>MAX_ZIP_SIZE)checked.destroy(new Error('Limite do ZIP excedido'))});
  await pipeline(checked,createWriteStream(dest));
  console.log(`[CVM] Download concluído (${(received/1024/1024).toFixed(1)} MB)`);
}
const CONSOLIDATED=['DRE_con','BPP_con','BPA_con','DFC_MI_con','DFC_MD_con'];
const STATEMENTS=[...CONSOLIDATED,...CONSOLIDATED.map(statement=>statement.replace('_con','_ind'))];
function kind(file){
  const name=path.basename(file);
  if(name.toLowerCase()===`${lower}_cia_aberta_${year}.csv`)return 'META';
  return STATEMENTS.find(s=>name.toLowerCase()===`${lower}_cia_aberta_${s.toLowerCase()}_${year}.csv`) || null;
}
async function processEntry(entry,kindName,acc){
  // CSV da CVM é separado por ';' e possui texto Windows-1252 (latin1).
  const content=entry.stream().pipe(iconv.decodeStream('windows-1252'))
    .pipe(parse({columns:true,delimiter:';',bom:true,relax_quotes:true,relax_column_count:true,skip_empty_lines:true}));
  let count=0;
  for await(const row of content){kindName==='META'?acc.ingestMeta(row):acc.ingest(row,kindName);count++;}
  console.log(`[CVM] ${entry.path}: ${count} linhas examinadas`);
}
await download();
const archive=await unzipper.Open.file(dest);
const files=archive.files.map(entry=>({entry,kind:kind(entry.path)})).filter(x=>x.kind&&x.entry.type==='File');
if(!files.some(x=>x.kind==='DRE_con'))throw new Error('ZIP não contém DRE consolidada esperada; esquema mudou. Importação interrompida.');
const accumulator=createCvmAccumulator({documentType:type});
const individual=createCvmAccumulator({documentType:type});
// Metadados primeiro, para preservar datas originais de recebimento dos demonstrativos.
for(const {entry,kind:k} of files.sort((a,b)=>(a.kind==='META'?-1:1)-(b.kind==='META'?-1:1))){
  if(k==='META'){
    await processEntry(entry,k,accumulator);
    await processEntry(entry,k,individual);
  }else if(k.endsWith('_ind')){
    await processEntry(entry,k.replace('_ind','_con'),individual);
  }else{
    await processEntry(entry,k,accumulator);
  }
}
const result=accumulator.summarize();
const key=row=>row.symbol+'|'+row.periodEnd;
const consolidated=new Set(result.records.map(key));
result.records=result.records.map(row=>({...row,statementScope:'consolidado'}));
result.records.push(...individual.summarize().records.filter(row=>!consolidated.has(key(row)))
  .map(row=>({...row,statementScope:'individual'})));
if(!result.records.length)throw new Error('Nenhuma companhia monitorada identificada nos arquivos; verifique denominações/CNPJ antes de importar.');
const full={...result,sourceUrl:url,importedAt:new Date().toISOString(),year,
  coverage:'Escopo consolidado por exercício quando disponível; individual sinalizado quando não houver consolidado. Contas obtidas por códigos e rubricas explícitas.'};
writeFileSync(output,JSON.stringify(full,null,2));
console.log(`[CVM] ${result.records.length} registros empresa/exercício armazenados em ${output}`);
console.log('[CVM] Conta anual, fluxo e patrimônio são dados contábeis; análises de preço requerem séries e comparáveis verificáveis.');
