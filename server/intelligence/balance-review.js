const amount = value => value.toLocaleString('pt-BR',{style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:2});
const finite = Number.isFinite;

export function reviewBalance(records, sector, today=Date.now()) {
  const financial = ['Bancos','Seguros','FIIs'].includes(sector);
  const latest = [...records].filter(row=>['DFP','ITR'].includes(row.documentType)
    && Date.parse(row.periodEnd)<=today && Date.parse(row.publicationDate)<=today)
    .sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd)||b.publicationDate.localeCompare(a.publicationDate))[0];
  const strengths=[], risks=[], gaps=[];
  const base={strengths,risks,gaps,period:latest?.periodEnd,source:latest?.source,type:latest?.documentType};
  if(!latest || today-Date.parse(latest.periodEnd)> (latest.documentType==='ITR'?210:550)*864e5){
    gaps.push('Falta um demonstrativo recente da CVM para verificar o risco financeiro.');
    return {...base,guard:'incomplete',watch:'Conferir o próximo balanço e a evolução do lucro antes de avaliar uma recuperação.'};
  }
  const {netIncome,operatingCashFlow,equity,currentAssets,currentLiabilities}=latest;
  let guard='clear';
  if(!finite(netIncome))gaps.push('Lucro líquido indisponível no demonstrativo.');
  else if(netIncome<=0)risks.push(netIncome<0?'Prejuízo líquido de '+amount(-netIncome)+' no período.':'O resultado líquido foi zero no período.');
  else strengths.push('Lucro líquido de '+amount(netIncome)+' no período.');
  if(!finite(equity))gaps.push('Patrimônio líquido indisponível.');
  else if(equity<=0)risks.push('O patrimônio líquido está zerado ou negativo.');
  if(!financial){
    if(!finite(operatingCashFlow))gaps.push('Geração operacional de caixa indisponível.');
    else if(operatingCashFlow<=0)risks.push('A operação '+(operatingCashFlow<0?'consumiu '+amount(-operatingCashFlow):'gerou caixa zero')+' no período.');
    else strengths.push('A operação gerou '+amount(operatingCashFlow)+' de caixa antes de investimentos.');
    if(finite(currentAssets)&&currentLiabilities>0&&currentAssets<currentLiabilities)
      risks.push('Os ativos de curto prazo cobrem apenas '+Math.round(100*currentAssets/currentLiabilities)+'% das obrigações de curto prazo.');
    if(!finite(latest.debt)||!finite(latest.cash))gaps.push('Dados incompletos para conferir a dívida líquida.');
  }
  if((finite(equity)&&equity<=0)||(!financial && netIncome<0 && operatingCashFlow<0))guard='severe';
  else if(risks.length)guard='caution';
  else if(gaps.length)guard='incomplete';
  const watch=netIncome<=0 && finite(netIncome)?'Uma volta ao lucro nos próximos balanços poderia sustentar uma recuperação. Novos prejuízos podem prolongar o desconto.'
    :!financial && operatingCashFlow<=0 && finite(operatingCashFlow)?'Uma retomada da geração de caixa reforçaria a tese. Consumo persistente de caixa pode aumentar a necessidade de financiamento.'
    :financial?'A manutenção do lucro e do capital pode sustentar a valorização. Perdas que consumam capital enfraquecem a tese.'
    :'Crescimento sustentável do lucro com geração de caixa pode favorecer a valorização. Queda das margens ou aumento da dívida enfraqueceria a tese.';
  return {...base,guard,watch};
}
