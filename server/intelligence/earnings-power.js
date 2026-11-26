const finite=Number.isFinite;
const percent=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';

export function analyzeEarningsPower({annual,sector,quote,assessment,balance,today=Date.now()}) {
  const financial=['Bancos','Seguros','FIIs'].includes(sector);
  const basis=financial?'patrimônio líquido':'receita';
  const label=financial?'Retorno sobre o patrimônio final':'Margem líquida';
  const available=annual.filter(row=>Date.parse(row.publicationDate)<=today && Date.parse(row.periodEnd)<=today)
    .sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd)||b.publicationDate.localeCompare(a.publicationDate));
  const periods=[];
  for(const row of available){
    if(periods.length===5)break;
    const previous=periods.at(-1);
    if(previous && previous.periodEnd===row.periodEnd)continue;
    if(previous && (Number(previous.periodEnd.slice(0,4))-Number(row.periodEnd.slice(0,4))!==1 ||
      previous.periodEnd.slice(5)!==row.periodEnd.slice(5) || previous.scope!==row.statementScope))break;
    const denominator=financial?row.equity:row.revenue;
    if(!finite(denominator)||denominator<=0||!finite(row.netIncome))break;
    periods.push({periodEnd:row.periodEnd,scope:row.statementScope,source:row.source,denominator,
      returnPct:100*row.netIncome/denominator,netIncome:row.netIncome});
  }
  const latest=periods[0];
  const usable=periods.length>=3 && today-Date.parse(latest.periodEnd)<=550*864e5;
  const average=usable?periods.reduce((total,p)=>total+p.returnPct,0)/periods.length:null;
  const earnings=usable?average/100*latest.denominator:null;
  const cap=assessment.requirements.quoteUsable && finite(quote?.marketCap) && quote.marketCap>0?quote.marketCap:null;
  const multiple=cap && earnings>0?cap/earnings:null;
  const decline=usable && periods[0].returnPct<periods[1].returnPct && periods[1].returnPct<periods[2].returnPct;
  const weak=usable && average<=0;
  const valuation=assessment.pillars.find(p=>p.key==='valuation');
  const priceSupport=valuation.indicators.some(i=>['peVsSector','peVsHistory','pb','evEbitda','peg','fairMargin','cyclePe'].includes(i.key)&&i.rating===100);
  const reason=weak?'A rentabilidade média dos exercícios comparáveis é nula ou negativa. O desconto exige evidência de recuperação.'
    :decline && !priceSupport?'A rentabilidade recuou por dois exercícios seguidos e os múltiplos avaliados não indicam desconto.'
    :!priceSupport?'Nenhum múltiplo de preço disponível atingiu a faixa favorável do Radar.':null;
  const count=assessment.pillars.filter(p=>p.score!==null).length;
  const coverage=assessment.score===null || balance.gaps.length || !usable?'Parcial':'Ampla';
  const range=usable?periods.at(-1).periodEnd.slice(0,4)+'–'+latest.periodEnd.slice(0,4):null;
  const benchmark=usable?percent(average):null;
  const monitor=usable?`No próximo exercício anual comparável, confira se ${financial?'o retorno sobre o patrimônio':'a margem líquida'} supera a média de ${benchmark} de ${range}. Uma melhora acompanhada de lucro positivo fortalece a tese; uma queda abaixo da média enfraquece a recuperação.`:null;
  return {label,basis,periods,range,average,earnings,multiple,decline,reason,coverage,count,monitor};
}
