// Só gera um candidato para estudo quando a avaliação completa e recente do Radar permite.
export function opportunityAlert(record, now=Date.now()) {
  const quote=record?.quote;
  const quoteTime=Date.parse(quote?.asOf);
  const age=now-quoteTime;
  if(record?.verdict!=='COMPRA'||!Number.isFinite(record?.score)||record.score<75||
    !record.requirements?.quoteUsable||!record.requirements?.accountingUsable||
    record.balance?.guard!=='clear'||record.research?.reason||quote?.stale||
    !(quote?.price>0)||!Number.isFinite(quoteTime)||age<0||age>24*60*60*1000)return null;
  const positive=(record.factors||[]).filter(f=>f.rating===100&&f.label&&Number.isFinite(f.value)).slice(0,3)
    .map(f=>({label:f.label,value:f.value,source:f.source||null,asOf:f.asOf||null}));
  if(!positive.length)return null;
  return {symbol:record.symbol,score:record.score,quote:{price:quote.price,source:quote.source||null,asOf:quote.asOf},
    factors:positive,risk:record.risk||null,
    message:`${record.symbol} atingiu ${record.score}/100 no Radar. Destaque: ${positive[0].label}. Confira a análise, os riscos e a cotação atual antes de decidir. Não é recomendação de compra.`};
}
