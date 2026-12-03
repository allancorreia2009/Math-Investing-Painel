import {currentBankingObservations,issuerBankingObservations} from './banking-observations.js';
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pickLatestCvm} from './cvm-model.js';
import {assessFundamentals} from '../intelligence/fundamental.js';
import {assessPreliminary} from '../intelligence/preliminary.js';
const root=process.env.MATH_SERVERLESS==='true'?process.cwd():path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const dataDir=path.join(root,'data','cvm');
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const safeError=e=>String(e?.message||'Fonte indisponível').replace(/([?&](?:token|api_key)=)[^&\s]+/gi,'$1[oculto]').slice(0,130);
let local={ts:0,snapshots:[]};
export function loadCvmSnapshots(){
  if(Date.now()-local.ts<5_000)return local.snapshots;
  const snapshots=[];
  if(existsSync(dataDir))for(const name of readdirSync(dataDir).filter(x=>/^(?:dfp|itr)_20\d{2}\.json$/.test(x))){
    const loc=path.join(dataDir,name);
    try {if(statSync(loc).size<15*1024*1024)snapshots.push(JSON.parse(readFileSync(loc,'utf8')))}catch{}
  }
  local={ts:Date.now(),snapshots};
  return snapshots;
}
export function createFundamentalService({getStock,getFinancial,remember,loadSnapshots=loadCvmSnapshots,getRegulatoryBanking=async()=>({})}){
  async function get(symbol,quoteArg=null){
    const fingerprint=loadSnapshots().map(s=>`${s.year}:${s.importedAt}`).sort().join("|");
    return remember(`fundamentals:v5:${symbol}:${fingerprint}`,24*60*60e3,async()=>{
      const [q,f,b]=await Promise.allSettled([quoteArg?Promise.resolve(quoteArg):getStock(symbol),getFinancial(symbol),getRegulatoryBanking(symbol)]);
      const quote=q.status==='fulfilled'?q.value:null;
      const paid=f.status==='fulfilled'?f.value:null;
      const snapshots=loadSnapshots();
      const options=snapshots.map(s=>({...s,records:(s.records||[]).filter(r=>r.symbol===symbol)}));
      const records=options.flatMap(s=>s.records.map(r=>({...r,importedAt:s.importedAt,zipUrl:s.sourceUrl})));
      const cvm=pickLatestCvm({records},symbol);
      const metrics={...(paid?.metrics||{})};
      const observations={};
      for(const [key,value] of Object.entries(metrics))if(value!==null)observations[key]={value,source:paid.source,sourceUrl:paid.sourceUrl,asOf:null,method:'API financeira; data contábil não fornecida'};
      const issuerBanking=issuerBankingObservations(symbol);
      const regulatoryBanking=b.value || {};
      const banking=currentBankingObservations(issuerBanking,regulatoryBanking);
      for(const [key,observation] of Object.entries(banking)){
        metrics[key]=observation.value;
        observations[key]=observation;
      }
      const cvmFields={revenue:'revenue',netIncome:'netIncome',equity:'equity',cash:'cash',operatingCashFlow:'operatingCashFlow',operatingMargin:'operatingMargin',netMargin:'netMargin',roe:'roe'};
      if(cvm){for(const [dest,src] of Object.entries(cvmFields)){
        const value=finite(cvm[src]);
        if(value===null)continue;
        // Prioriza a demonstração da CVM para patrimônio e lucro; separa cálculo anual/simplificado.
        if(dest==='roe'&&cvm.documentType==='ITR')continue; // ROE de 9 meses não é ROE anual
        metrics[dest]=value;
        observations[dest]={value,source:`CVM · ${cvm.documentType}`,sourceUrl:cvm.source,asOf:cvm.periodEnd,
          publishedAt:cvm.publicationDate,method:cvm.note};
      }}
      const verifiedSources=cvm?.publicationDate?[{provider:`CVM · ${cvm.documentType}`,url:cvm.source,
        publishedAt:cvm.publicationDate,periodEnd:cvm.periodEnd,verified:true}]:[];
      const missing=[];
      if(f.status==='rejected')missing.push(`brapi fundamentos: ${safeError(f.reason)}`);
      else if(!paid?.available?.length)missing.push('brapi: módulos fundamentalistas vazios para este ativo; conferir plano, token e cobertura do provedor');
      if(!cvm)missing.push('CVM: faça a importação oficial DFP/ITR (npm run cvm:import)');
      else if(!cvm.publicationDate)missing.push('CVM: documento sem data de recebimento auditável');
      if(q.status==='rejected')missing.push(`cotação: ${safeError(q.reason)}`);
      // Não inventa médias históricas de P/L/P/VP e média setorial a partir de uma única ação.
      const sector=quote?.sector||(['BBAS3','ITUB4','BBDC4','SANB11','BPAC11'].includes(symbol)?'Bancos':symbol==='TAEE11'?'Energia':'Geral');
      // Métricas brapi sem data contábil são informativas; NÃO entram na decisão auditável.
      const verifiedMetrics=Object.fromEntries(Object.entries(observations)
        .filter(([,obs])=>obs.source.startsWith('CVM')&&Boolean(obs.publishedAt))
        .map(([key,obs])=>[key,obs.value]));
      const fundamental=assessFundamentals({symbol,sector,price:quote?.price,
        metrics:verifiedMetrics,asOf:cvm?.publicationDate||null,sources:verifiedSources});
      fundamental.pendencias=[...new Set([...fundamental.pendencias,...missing])];
      fundamental.indicadores.push(...Object.entries(observations)
        .filter(([name])=>!fundamental.indicadores.some(ind=>ind.nome===name))
        .map(([name,item])=>({nome:name,valor:item.value,avaliacao:'informativo',explicacao:item.method})));
      const preliminary=assessPreliminary({symbol,sector,quote,metrics,observations});
      const evidenced=Object.entries(observations).length;
      const verifiedCount=Object.values(observations).filter(obs=>obs.source?.startsWith('CVM')&&Boolean(obs.publishedAt)).length;
      const informativeCount=evidenced-verifiedCount;
      // Contagem observada e contagem auditada são coisas diferentes.
      // Ex.: 13 indicadores brapi disponíveis e 0 CVM validados não é '0 indicadores'.
      const total=sector==='Bancos'?10:12;
      const coverage=Math.round(100*verifiedCount/total);
      return {symbol,quote,regulatoryBanking,cvm:{current:cvm,records:records.map(r=>({periodEnd:r.periodEnd,
        publicationDate:r.publicationDate,documentType:r.documentType,statementScope:r.statementScope,netIncome:r.netIncome,equity:r.equity,
        revenue:r.revenue,operatingCashFlow:r.operatingCashFlow,source:r.source,dividends:r.dividends,ebitda:r.ebitda,freeCashflow:r.freeCashflow,cash:r.cash,debt:r.debt,currentAssets:r.currentAssets,currentLiabilities:r.currentLiabilities})).sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd))},
        preliminary,financialApi:{status:paid?.available?.length?'ok':paid?'sem cobertura':f.status==='rejected'?'indisponível':'sem dados',reason:f.status==='rejected'?safeError(f.reason):!paid?.available?.length?'A API não retornou os módulos fundamentalistas. Verifique cobertura para o ticker e acesso no plano da brapi.':null,
          source:paid?.source||null,available:paid?.available||[]},metrics,observations,fundamental,
        confidenceQuality:{coveragePercent:Math.min(100,coverage),
          basis:'Percentual somente de campos contábeis verificados pela CVM. Indicadores brapi sem data-base original não formam cobertura auditada.',
          sampleCount:evidenced,availableCount:evidenced,verifiedSampleCount:verifiedCount,verifiedCount,informativeCount,
          cvmImportedForAsset:Boolean(cvm),expectedVerifiedFields:total},
        limitations:missing,updatedAt:new Date().toISOString()};
    });
  }
  return {get};
}
