const num = n => n.toLocaleString('pt-BR', {maximumFractionDigits:2});

export function explain(ind) {
  const v = num(Math.abs(ind.value));
  const good = ind.rating === 100;
  switch (ind.key) {
    case 'pb': return ind.value < 1
      ? `O preço está ${num((1-ind.value)*100)}% abaixo do patrimônio contábil por ação.`
      : `A ação custa ${v} vezes o patrimônio por ação, um múltiplo ${good?'favorável':'alto'} pelo critério do Radar.`;
    case 'fairMargin': return `A cotação está ${v}% ${ind.value>0?'abaixo':'acima'} do valor estimado pela fórmula de Graham.`;
    case 'peVsSector': case 'peVsHistory': return `O preço em relação ao lucro está ${num(Math.abs(1-ind.value)*100)}% ${ind.value<1?'abaixo':'acima'} da referência ${ind.key==='peVsSector'?'do setor':'histórica'}.`;
    case 'maDistance': return `A cotação está ${v}% ${ind.value<0?'abaixo':'acima'} da média de 200 pregões, sinal de ${ind.value<0?'fraqueza':'força'} recente no preço.`;
    case 'currentRatio': return `Para cada R$ 1 de obrigações de curto prazo, a empresa tem R$ ${v} em ativos de curto prazo.`;
    case 'yield': return `Os proventos usados no cálculo equivalem a ${v}% do preço da ação.`;
    case 'lossYears': return ind.value===0?'A empresa registrou cinco exercícios sem prejuízo.':`A empresa teve prejuízo em ${v} dos últimos cinco exercícios.`;
    case 'netDebtEbitda': return ind.value<0?'O caixa supera a dívida financeira.':`A dívida líquida equivale a ${v} vezes o EBITDA, nível ${good?'confortável':'elevado'} pelo critério do Radar.`;
    case 'roe': return `O retorno sobre o patrimônio foi de ${num(ind.value)}%, ${good?'acima da referência mínima favorável':'na faixa de cautela'} do Radar.`;
    case 'dailyTurnover': return `A negociação média foi de R$ ${num(ind.value/1e6)} milhões por dia.`;
    case 'dividendYears': return `A empresa pagou proventos em ${v} dos últimos cinco anos.`;
    case 'volatility': return `A oscilação anualizada do preço foi de ${v}%, na faixa de ${good?'menor':'maior'} risco do Radar.`;
    default: return `${ind.label} ficou em ${num(ind.value)}, na faixa ${good?'favorável':'de cautela'} do Radar.`;
  }
}

export function purchaseReason(item) {
  const review=item.balance;
  if(review && review.guard!=='clear'){
    const concern=review.risks[0] || review.gaps[0];
    const price=item.requirements?.quoteUsable && item.pb>0 && item.pb<1
      ? 'O preço está '+num(100*(1-item.pb))+'% abaixo do patrimônio por ação. ' : '';
    const basis=review.period?' Balanço de '+review.period.split('-').reverse().join('/')+'.':'';
    return price+concern+basis+(review.guard==='severe'?' Esse risco justifica evitar a compra pelo Radar.':'');
  }
  if(item.research?.reason && (item.verdict==='NEUTRO'||item.preliminary?.status==='ACOMPANHAR'))return item.research.reason;
  if (item.score == null) {
    const p=item.preliminary;
    const reason=p?.status==='CAUTELA'?p.risks?.[0]:p?.status==='ACOMPANHAR'?p.neutral?.[0] || p.risks?.[0]:p?.positives?.[0];
    return [p?.status!=='INSUFICIENTE' && (reason || p?.purchase),item.missing].filter(Boolean).join(' ');
  }
  const factors=(item.pillars || []).flatMap(p=>p.indicators.filter(i=>Number.isFinite(i.value) && i.rating!==null)
    .map(i=>({...i,weight:p.percent / Math.max(1,p.available)}))).sort((a,b)=>b.weight-a.weight);
  const good=factors.filter(i=>i.rating===100);
  const bad=factors.filter(i=>i.rating===0);
  const priceKeys=['peVsSector','fairMargin','pb','peVsHistory','evEbitda'];
  const price=priceKeys.map(key=>good.find(i=>i.key===key)).find(Boolean);
  const negative=bad.find(i=>['fairMargin','peVsSector','maDistance'].includes(i.key)) || bad[0];
  const positive=price || good[0];
  const negativeWeight=Boolean(item.risk) || item.verdict==='EVITAR';
  const lines=[];
  if (negativeWeight && item.risk) lines.push(item.risk.replace(/[.!]?$/u,'.'));
  if (item.verdict!=='EVITAR' && positive) lines.push(explain(positive));
  if (negative) lines.push(explain(negative));
  else if (item.verdict==='COMPRA') {
    const other=good.find(i=>i.key!==positive?.key);
    if(other)lines.push(explain(other));
  }
  if (item.verdict==='NEUTRO' && !negative && !item.risk)
    lines.push(`O conjunto somou ${item.score} de 100 pontos. A faixa de compra começa em 75.`);
  if (!lines.length) lines.push(`O conjunto dos indicadores somou ${item.score} de 100 pontos.`);
  return lines.join(' ');
}
