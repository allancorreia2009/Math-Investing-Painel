/**
 * Math Investing - simulador educativo de renda fixa (pessoa física residente no Brasil).
 * Sem cotações fictícias de ofertas, sem marcação a mercado, sem come-cotas.
 * Fontes e premissas: docs/RENDA_FIXA_V4_7.md
 */
export const FIXED_PRODUCTS = Object.freeze({
  cdb_cdi: {label:'CDB · % do CDI',index:'cdi',taxable:true,treasury:false,summary:'Rendimento pós-fixado, sujeito ao CDI futuro e risco do emissor.'},
  cdb_ipca: {label:'CDB IPCA+',index:'ipca',taxable:true,treasury:false},
  deb_incentivada: {label:'Debênture incentivada IPCA+',index:'ipca',taxable:false,treasury:false},
  cdb_pre: {label:'CDB · prefixado',index:'fixed',taxable:true,treasury:false,summary:'Taxa contratada informada pelo usuário; emissor e liquidez dependem do produto.'},
  lci_cdi: {label:'LCI · % do CDI',index:'cdi',taxable:false,treasury:false,summary:'IR isento para pessoa física; observe carência, vencimento e condições da emissão.'},
  lca_cdi: {label:'LCA · % do CDI',index:'cdi',taxable:false,treasury:false,summary:'IR isento para pessoa física; observe carência, vencimento e condições da emissão.'},
  tesouro_selic: {label:'Tesouro Selic · aproximação',index:'selic',taxable:true,treasury:true,summary:'Meta Selic como referência, não remuneração garantida do título; custódia e preço efetivos podem diferir.'},
  tesouro_pre: {label:'Tesouro Prefixado · até o vencimento',index:'fixed',taxable:true,treasury:true,summary:'Apenas cenário de manutenção até o vencimento, sem cupons. Venda antecipada depende de preço de mercado.'},
  tesouro_ipca: {label:'Tesouro IPCA+ · até o vencimento',index:'ipca',taxable:true,treasury:true,summary:'Sem cupons; inflação futura hipotética. Venda antecipada sofre marcação a mercado.'}
});
export const TAX_SOURCES = Object.freeze({
  ir:'https://www.tesourodireto.com.br/sobre-o-tesouro/regras-e-regulamento',
  iof:'https://www.gov.br/investidor/pt-br/educacional/publicacoes-educacionais/livros-cvm/livro-top-planejamento-financeiro-pessoal/',
  isencao:'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/preenchimento/manual-mir/rendimentos/rendimentos-do-capital',
  custodia:'https://www.tesourodireto.com.br/sobre-o-tesouro/regras-e-regulamento',
  cdi:'https://dadosabertos.bcb.gov.br/dataset/4389-taxa-de-juros---cdi',
  selic:'https://dadosabertos.bcb.gov.br/dataset/432-taxa-de-juros---meta-selic-definida-pelo-copom',
  ipca:'https://dadosabertos.bcb.gov.br/dataset/433-indice-nacional-de-precos-ao-consumidor-amplo-ipca'
});
const IOF_TABLE=[0,96,93,90,86,83,80,76,73,70,66,63,60,56,53,50,46,43,40,36,33,30,26,23,20,16,13,10,6,3];
export const irRate = days => days<=180?22.5:days<=360?20:days<=720?17.5:15;
export const iofRate = days => days>=30?0:days<=0?100:IOF_TABLE[days];
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const round2 = n=>Math.round((n+Number.EPSILON)*100)/100;
const toFinite=(v,min,max)=>finite(v)&&v>=min&&v<=max;

/** Strict JSON/API validation: never coerce null, '', strings or stale percentages into market rates. */
export function validateFixedInput(raw){
  const errors=[];
  const p=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const product=Object.hasOwn(FIXED_PRODUCTS,p.product)?FIXED_PRODUCTS[p.product]:null;
  if(!product)errors.push('Produto inválido.');
  if(!toFinite(p.principal,1,100_000_000))errors.push('O valor aplicado deve estar entre R$ 1 e R$ 100 milhões.');
  if(!Number.isInteger(p.days)||p.days<1||p.days>7300)errors.push('Prazo entre 1 e 7300 dias.');
  if(product?.index==='cdi'&&!toFinite(p.percentCDI,0,300))errors.push('Percentual do CDI deve ser entre 0 e 300%.');
  if((product?.index==='fixed'||product?.index==='ipca')&&!toFinite(p.annualRate,0,60))errors.push('Informe uma taxa contratada entre 0% e 60% ao ano.');
  if(p.adminFeeAnnual!==undefined&&!toFinite(p.adminFeeAnnual,0,5))errors.push('Taxa administrativa deve estar entre 0% e 5% a.a.');
  if(p.otherSelicBalance!==undefined&&!toFinite(p.otherSelicBalance,0,100_000_000))errors.push('Saldo em outros títulos Tesouro Selic inválido.');
  if(p.manualReferences!==undefined){
    if(!p.manualReferences||typeof p.manualReferences!=='object'||Array.isArray(p.manualReferences)) errors.push('Referências manuais inválidas.');
    else for(const [key,value] of Object.entries(p.manualReferences)){
      if(!['cdiAnnual','selicAnnual','ipcaAnnual'].includes(key)||!toFinite(value,0,60))errors.push(`Referência manual ${key} inválida.`);
    }
  }
  return {ok:!errors.length,errors,value:{product:p.product,principal:p.principal,days:p.days,percentCDI:p.percentCDI,annualRate:p.annualRate,adminFeeAnnual:p.adminFeeAnnual??0,otherSelicBalance:p.otherSelicBalance??0,manualReferences:p.manualReferences??{}}};
}

export function referenceFor(product, input, references){
  const kind=product.index;
  if(kind==='fixed')return {annualRate:input.annualRate,assumption:'Taxa informada pelo usuário',source:'Entrada manual',asOf:null};
  if(kind==='ipca'){
    const v=input.manualReferences.ipcaAnnual??references?.ipcaAnnual?.value;
    if(!toFinite(v,0,60))throw new Error('IPCA de referência indisponível. Informe uma hipótese manual de inflação anual.');
    return {annualRate:((1+v/100)*(1+input.annualRate/100)-1)*100,assumption:`IPCA anual hipotético ${v}% + juro real ${input.annualRate}%`,source:input.manualReferences.ipcaAnnual!==undefined?'Entrada manual':references.ipcaAnnual.source,asOf:input.manualReferences.ipcaAnnual!==undefined?null:references.ipcaAnnual.asOf,benchmark:v};
  }
  const key=kind==='cdi'?'cdiAnnual':'selicAnnual';
  const value=input.manualReferences[key]??references?.[key]?.value;
  if(!toFinite(value,0,60))throw new Error(`${kind.toUpperCase()} indisponível. Informe uma taxa de referência manual para simular.`);
  const rate=kind==='cdi'?(Math.pow(1+(Math.pow(1+value/100,1/252)-1)*(input.percentCDI/100),252)-1)*100:value;
  return {annualRate:rate,assumption:kind==='cdi'?`${input.percentCDI}% do CDI, mantido constante no período`:'Meta Selic como aproximação constante, não taxa efetiva do título',source:input.manualReferences[key]!==undefined?'Entrada manual':references[key].source,asOf:input.manualReferences[key]!==undefined?null:references[key].asOf,benchmark:value};
}

/**
 * Juros acumulados no prazo (dias corridos / 365), usando taxa anual efetiva constante.
 * Custódia aproximada (provisionamento pro-rata sobre valor médio); cobrança real varia.
 * IR sobre rendimentos após IOF; taxas estimadas subtraídas após impostos.
 */
function computeAt(input, fixed, rate, days){
  const gross=input.principal*Math.pow(1+rate.annualRate/100,days/365);
  const profit=Math.max(0,gross-input.principal);
  const iof= fixed.taxable?profit*iofRate(days)/100:0;
  const ir= fixed.taxable?Math.max(0,profit-iof)*irRate(days)/100:0;
  const average=(input.principal+gross)/2;
  const years=days/365;
  let custody=0;
  if(fixed.treasury){
    const base=input.product==='tesouro_selic'?Math.max(0,input.otherSelicBalance+average-10_000)-Math.max(0,input.otherSelicBalance-10_000):average;
    custody=Math.max(0,base)*0.002*years;
  }
  const admin=average*(input.adminFeeAnnual/100)*years;
  const total=gross-iof-ir-custody-admin;
  return {days,principal:round2(input.principal),grossTotal:round2(gross),grossGain:round2(profit),iofRate:fixed.taxable?iofRate(days):0,iof:round2(iof),irRate:fixed.taxable?irRate(days):0,ir:round2(ir),custody:round2(custody),admin:round2(admin),netTotal:round2(total),netGain:round2(total-input.principal),netReturnPct:round2((total/input.principal-1)*100)};
}
export function simulateFixedIncome(input, references, {comparison=true}={}){
  const valid=validateFixedInput(input);
  if(!valid.ok)throw new RangeError(valid.errors.join(' '));
  const data=valid.value,product=FIXED_PRODUCTS[data.product];
  const rate=referenceFor(product,data,references);
  const total=computeAt(data,product,rate,data.days);
  const steps=new Set([0,data.days]);
  for(let i=1;i<=12;i++)steps.add(Math.min(data.days,Math.round(data.days*i/12)));
  const series=[...steps].sort((a,b)=>a-b).map(days=>days===0?{days,principal:data.principal,grossTotal:data.principal,netTotal:data.principal,netGain:0}:computeAt(data,product,rate,days)).map(r=>({days:r.days,gross:r.grossTotal,net:r.netTotal,invested:data.principal}));
  const notes=['Simulação, não oferta bancária ou cotação de título. Taxa de referência constante no horizonte, sujeita a mudança.',
    'Valores líquidos estimados para resgate no prazo escolhido. Taxas, cobrança e calendário efetivos podem ser diferentes.'];
  if(data.product==='lci_cdi'||data.product==='lca_cdi')notes.push('LCI/LCA: carência e vencimento variam por título; um resgate antes da carência pode não ser permitido. IR isento para pessoa física conforme regra vigente.');
  if(product.treasury)notes.push('Tesouro: custódia B3 estimada em 0,20% a.a. proporcional; Tesouro Selic isento nos primeiros R$ 10 mil por CPF. O saldo em outros títulos foi informado pelo usuário.');
  if(data.product==='tesouro_pre'||data.product==='tesouro_ipca')notes.push('Tesouro Prefixado e IPCA+: a trajetória do gráfico NÃO representa preço de mercado. Vale somente para manter até o vencimento hipotético, sem cupons.');
  if(data.product==='tesouro_selic')notes.push('Meta Selic não é retorno realizado de um Tesouro Selic específico; a cotação e o spread variam.');
  const report={product:data.product,label:product.label,principal:data.principal,days:data.days,assumption:rate.assumption,rateAnnual:round2(rate.annualRate),rateSource:rate.source,rateAsOf:rate.asOf,benchmark:rate.benchmark??null,totals:total,series,notes,method:'Juros compostos à taxa anual equivalente por dias/365; IR regressivo sobre rendimento após IOF; tarifas estimadas subtraídas em separado.',sources:TAX_SOURCES,generatedAt:new Date().toISOString()};
  if(comparison){
    const candidates=[{product:'cdb_cdi',percentCDI:100},...(data.days>=184?[{product:'lci_cdi',percentCDI:90}]:[]),{product:'tesouro_selic'}];
    report.comparison=candidates.map(candidate=>{
      try{
        const value=simulateFixedIncome({...data,...candidate},{...references},{comparison:false});
        return {product:candidate.product,label:candidate.product==='cdb_cdi'?'CDB 100% CDI · hipótese':candidate.product==='lci_cdi'?'LCI 90% CDI · hipótese':'Tesouro Selic · proxy',netGain:value.totals.netGain,netTotal:value.totals.netTotal,rateAnnual:value.rateAnnual,source:value.rateSource};
      }catch{return null;}
    }).filter(Boolean);
  }
  return report;
}
