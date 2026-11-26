import {FIXED_PRODUCTS,simulateFixedIncome} from './fixed-income.js';

export const FIXED_SCENARIOS={
  cdb_cdi:{rate:100,minimum:1,liquidity:'confirmar',fgc:true},
  cdb_pre:{rate:12,minimum:1,liquidity:'vencimento',fgc:true},
  cdb_ipca:{rate:6,minimum:1,liquidity:'vencimento',fgc:true},
  lci_cdi:{rate:90,minimum:184,liquidity:'vencimento',fgc:true},
  lca_cdi:{rate:90,minimum:184,liquidity:'vencimento',fgc:true},
  tesouro_selic:{rate:null,minimum:1,liquidity:'diária',fgc:false},
  tesouro_pre:{rate:12,minimum:1,liquidity:'vencimento',fgc:false},
  tesouro_ipca:{rate:6,minimum:1,liquidity:'vencimento',fgc:false},
  deb_incentivada:{rate:6,minimum:1,liquidity:'vencimento',fgc:false},
};

export function compareFixedIncome(input, references) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RangeError('Entrada inválida.');
  const {principal,days,product,rate,liquidOnly,longTerm,scenarios={}}=input;
  if(product!==undefined&&!Object.hasOwn(FIXED_PRODUCTS,product))throw new RangeError('Produto inválido.');
  if(typeof principal!=='number'||!Number.isFinite(principal)||principal<1||principal>100_000_000)throw new RangeError('Informe o valor entre R$ 1 e R$ 100 milhões.');
  if(!longTerm&&(!Number.isInteger(days)||days<1||days>7300))throw new RangeError('Prazo entre 1 e 7.300 dias.');
  if(!scenarios||typeof scenarios!=='object'||Array.isArray(scenarios))throw new RangeError('Taxas inválidas.');

  function project(id,term) {
    const config=FIXED_SCENARIOS[id];
    const kind=FIXED_PRODUCTS[id].index;
    const amount=id===product&&rate!=null?rate:scenarios[id]??config.rate;
    return simulateFixedIncome({product:id,principal,days:term,
      percentCDI:kind==='cdi'?amount:undefined,annualRate:kind==='fixed'||kind==='ipca'?amount:undefined,
      manualReferences:input.manualReferences},references,{comparison:false});
  }
  const term=longTerm?7300:days;
  const eligible=Object.entries(FIXED_SCENARIOS).filter(([id,config])=>term>=config.minimum
    && (!liquidOnly||config.liquidity==='diária') && (!longTerm||['tesouro_selic','tesouro_ipca'].includes(id)));
  const unavailable=[];
  const ranking=eligible.flatMap(([id,config])=>{
    try {
      const report=project(id,term);
      return [{product:id,label:report.label,grossTotal:report.totals.grossTotal,grossGain:report.totals.grossGain,netTotal:report.totals.netTotal,netGain:report.totals.netGain,
        liquidity:config.liquidity,fgc:config.fgc}];
    } catch(error) {
      unavailable.push({product:id,reason:error.message});
      return [];
    }
  }).sort((a,b)=>b.netGain-a.netGain);
  const selectedProduct=product??ranking[0]?.product;
  const chosen=FIXED_SCENARIOS[selectedProduct];
  let selected=null;
  let selectedIssue=null;
  let evolution=[];
  if(!chosen)selectedIssue=null;
  else if(term<chosen.minimum)selectedIssue='Prazo inferior à carência adotada para o cenário.';
  else {
    try {
      selected=project(selectedProduct,term);
      const annual=(Math.pow(selected.totals.netTotal/principal,365/term)-1)*100;
      const cdi=input.manualReferences?.cdiAnnual??references?.cdiAnnual?.value;
      const dayRate=annual>-100?Math.expm1(Math.log1p(annual/100)/252):null;
      const cdiDaily=cdi>0?Math.expm1(Math.log1p(cdi/100)/252):null;
      const inflation=input.manualReferences?.ipcaAnnual??references?.ipcaAnnual?.value;
      selected.summary={annual,netCdi:cdiDaily&&dayRate!==null?100*dayRate/cdiDaily:null,
        realGain:FIXED_PRODUCTS[selectedProduct].index==='ipca'&&Number.isFinite(inflation)
          ? selected.totals.netTotal/Math.pow(1+inflation/100,term/365)-principal:null};
      if(longTerm)evolution=[1,5,10,20].filter(year=>year*365>=chosen.minimum)
        .map(year=>({year,net:project(selectedProduct,year*365).totals.netTotal}));
    } catch(error){selectedIssue=error.message;}
  }
  return {principal,days:term,selected,selectedIssue,evolution,ranking,unavailable,
    difference:ranking.length>=2?Math.round((ranking[0].netTotal-ranking[1].netTotal)*100)/100:null};
}

