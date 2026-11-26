import {CVM_ISSUERS,symbolsForCvmRow} from './cvm-issuers.js';
// Concilia apenas registros oficiais identificados por razão social, CNPJ, exercício e versão.
// A contabilidade de bancos não é convertida automaticamente em múltiplos industriais.
export const SOURCE_DFP='https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp';
export const SOURCE_ITR='https://dados.cvm.gov.br/dataset/cia_aberta-doc-itr';
const legalNames={
  PETR4:['PETROLEO BRASILEIRO SA PETROBRAS','PETROLEO BRASILEIRO SA'],
  PETR3:['PETROLEO BRASILEIRO SA PETROBRAS','PETROLEO BRASILEIRO SA'],
  VALE3:['VALE SA'],
  BBAS3:['BANCO DO BRASIL SA'],
  ITUB4:['ITAU UNIBANCO HOLDING SA'],
  TAEE11:['TRANSMISSORA ALIANCA DE ENERGIA ELETRICA SA']
};
const normalize=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').replace(/\bS A\b/g,'SA').replace(/\s+/g,' ').trim();
export function symbolsForIssuer(name){const s=normalize(name);return Object.entries(legalNames).filter(([,names])=>names.includes(s)).map(([symbol])=>symbol);}
const scale=v=>{const s=normalize(v);return s==='MIL'?1e3:s==='MILHAO'||s==='MILHOES'?1e6:s==='BILHAO'||s==='BILHOES'?1e9:s==='UNIDADE'||s==='UNIDADES'?1:null};
const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(String(v).replace(',','.')))?Number(String(v).replace(',','.')):null;
const allowedStatements=new Set(['DRE_con','BPP_con','BPA_con','DFC_MI_con','DFC_MD_con']);
const ACCOUNTS={
  DRE_con:{revenue:['3.01'],operatingProfit:['3.05'],netIncome:['3.11.01','3.11']},
  BPP_con:{equity:['2.03'],currentLiabilities:['2.01'],debtShort:['2.01.04'],debtLong:['2.02.01']},BPA_con:{cash:['1.01.01'],currentAssets:['1.01']},
  DFC_MI_con:{operatingCashFlow:['6.01']}, DFC_MD_con:{operatingCashFlow:['6.01']}
};
function resolveIssuer(row){
  const matched=symbolsForCvmRow(row);
  if(matched.length)return matched;
  const hasCompleteId=/^\d{14}$/.test(String(row.CNPJ_CIA||'').replace(/\D/g,''));
  return symbolsForIssuer(row.DENOM_CIA).filter(symbol=>!hasCompleteId||!CVM_ISSUERS[symbol]);
}
function supplementalAccount(account,description){
  if(account.startsWith('6.01') && /^DEPRECIACAO(?: .*AMORTIZACAO| E AMORTIZACAO)$/.test(description))return 'depreciation';
  if(account.startsWith('6.02') && /^AQUISIC(?:AO|OES) DE ATIVOS? IMOBILIZADOS? E INTANGIVEIS$/.test(description))return 'capex';
  if(account.startsWith('6.03') && /^(?:PAGAMENTO DE DIVIDENDOS|DIVIDENDOS PAGOS(?: A ACIONISTAS(?: DA .+)?)?)$/.test(description))return 'dividends';
  return null;
}
export function createCvmAccumulator({documentType='DFP'}={}){
  const docs=new Map();const meta=new Map();const rejected={unmapped:0,scale:0,period:0};
  const type=documentType.toUpperCase();
  function ingestMeta(row){
    const symbols=resolveIssuer(row);
    const period=row.DT_REFER,version=Number(row.VERSAO)||0;
    const received=String(row.DT_RECEB||'').slice(0,10);
    if(!period||!received||!symbols.length)return;
    const id=`${normalize(row.CNPJ_CIA)}|${period}`;
    const existing=meta.get(id);
    if(!existing||version>=existing.version)meta.set(id,{version,received});
  }
  function ingest(row, statement){
    if(!allowedStatements.has(statement))return;
    if(row.ORDEM_EXERC && normalize(row.ORDEM_EXERC)!=='ULTIMO')return;
    const symbols=resolveIssuer(row);
    if(!symbols.length){rejected.unmapped++;return;}
    const period=String(row.DT_REFER||'');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(period)){rejected.period++;return;}
    const s=scale(row.ESCALA_MOEDA);
    if(s===null){rejected.scale++;return;}
    let account=String(row.CD_CONTA||'').trim();
    const description=normalize(row.DS_CONTA);
    if(row.DT_FIM_EXERC && row.DT_FIM_EXERC!==period)return;
    if(description && statement==='BPP_con' && /^2\.\d{2}$/.test(account)){
      if(/^PATRIMONIO LIQUIDO( CONSOLIDADO)?$/.test(description))account='2.03';
      else if(account==='2.03' || (account==='2.01' && description!=='PASSIVO CIRCULANTE'))return;
    }
    if(description && statement==='DRE_con'){
      if(/^3\.\d{2}$/.test(account) && /^LUCRO (?:OU )?PREJUIZO (?:LIQUIDO )?(?:CONSOLIDADO )?DO PERIODO$/.test(description))account='3.11';
      else if(/^3\.\d{2}\.01$/.test(account) && /^ATRIBUIDO A(?:OS)? SOCIOS DA EMPRESA CONTROLADORA$/.test(description))account='3.11.01';
      else if(account==='3.11' || account==='3.11.01')return;
    }
    const cashFlow=statement.startsWith('DFC_');
    const supplemental=cashFlow && /^6\.0[123]\.\d{2}(\.\d{2})?$/.test(account) ? supplementalAccount(account,description) : null;
    if(!supplemental&&!Object.values(ACCOUNTS[statement]||{}).some(codes=>codes.includes(account)))return;
    const number=numeric(row.VL_CONTA);
    if(number===null)return;
    const cnpj=normalize(row.CNPJ_CIA);
    const version=Number(row.VERSAO)||0;
    const key=`${cnpj}|${period}|${statement}`;
    let current=docs.get(key);
    if(current && version<current.version)return;
    if(!current||version>current.version){
      current={period,cnpj,version,statement,symbols,accounts:new Map()};docs.set(key,current);
    }
    current.accounts.set(supplemental||account,number*s);
  }
  function summarize(){
    const grouped=new Map();
    for(const d of docs.values()){
      const key=`${d.cnpj}|${d.period}`;
      if(!grouped.has(key))grouped.set(key,{periodEnd:d.period,cnpj:d.cnpj,statements:{},symbols:d.symbols,documentType:type});
      const group=grouped.get(key);group.statements[d.statement]=d;
    }
    const rows=[];
    for(const group of grouped.values()){
      const {periodEnd,cnpj,statements}=group;
      const get=(statement,keys)=>{
        const record=statements[statement];
        if(!record)return null;
        for(const key of keys){if(record.accounts.has(key))return record.accounts.get(key)}
        return null;
      };
      const netIncome=get('DRE_con',ACCOUNTS.DRE_con.netIncome);
      const equity=get('BPP_con',ACCOUNTS.BPP_con.equity);
      const revenue=get('DRE_con',ACCOUNTS.DRE_con.revenue);
      const operatingProfit=get('DRE_con',ACCOUNTS.DRE_con.operatingProfit);
      const cash=get('BPA_con',ACCOUNTS.BPA_con.cash);
      const operatingCashFlow=get('DFC_MI_con',ACCOUNTS.DFC_MI_con.operatingCashFlow)??get('DFC_MD_con',ACCOUNTS.DFC_MD_con.operatingCashFlow);
      const cashItem=key=>get('DFC_MI_con',[key])??get('DFC_MD_con',[key]);
      const capex=cashItem('capex');
      const dividends=cashItem('dividends');
      const depreciation=cashItem('depreciation');
      const currentAssets=get('BPA_con',['1.01']), currentLiabilities=get('BPP_con',['2.01']);
      const debtShort=get('BPP_con',['2.01.04']), debtLong=get('BPP_con',['2.02.01']);
      const debt=debtShort!==null&&debtLong!==null?debtShort+debtLong:null;
      const m=meta.get(`${cnpj}|${periodEnd}`);
      const data={periodEnd,publicationDate:m?.received||null,documentType:type,cnpj,
        netIncome,equity,revenue,operatingProfit,cash,operatingCashFlow,currentAssets,currentLiabilities,debt,
        dividends:dividends!==null?Math.abs(dividends):null,
        ebitda:operatingProfit!==null&&depreciation>0?operatingProfit+depreciation:null,
        freeCashflow:operatingCashFlow!==null&&capex<0?operatingCashFlow+capex:null,
        roe:netIncome!==null && equity>0 ? 100*netIncome/equity:null,
        netMargin:netIncome!==null && revenue>0 ? 100*netIncome/revenue:null,
        operatingMargin:operatingProfit!==null && revenue>0?100*operatingProfit/revenue:null,
        source:type==='DFP'?SOURCE_DFP:SOURCE_ITR,
        note:type==='ITR'?'DRE e caixa do ITR podem ser acumulados no ano; não foram tratados como trimestres isolados.':'Dados anuais: ROE aproximado usa patrimônio do fim do período, não média.'};
      for(const symbol of group.symbols)rows.push({symbol,...data});
    }
    return {records:rows,documentType:type,rejected};
  }
  return {ingest,ingestMeta,summarize};
}
export function pickLatestCvm(snapshot,symbol){
  const options=(snapshot?.records||[]).filter(x=>x.symbol===symbol)
    .sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd)||((b.publicationDate||'').localeCompare(a.publicationDate||'')));
  return options[0]||null;
}
