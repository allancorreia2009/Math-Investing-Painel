export const finite = n => n !== null && n !== undefined && Number.isFinite(Number(n));
export function brl(n, digits=2) { return finite(n) ? new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:digits,maximumFractionDigits:digits}).format(Number(n)) : '—'; }
export function decimal(n, digits=2) { return finite(n) ? new Intl.NumberFormat('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(Number(n)) : '—'; }
export function compact(n) { return finite(n) ? new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(Number(n)) : '—'; }
export function pct(n, withSign=true) { return finite(n) ? `${withSign && Number(n)>0?'+':''}${decimal(n,2)}%` : '—'; }
export function money(n, currency='BRL') { return currency==='BRL'?brl(n):currency==='PTS'?decimal(n,2):finite(n)?new Intl.NumberFormat('en-US',{style:'currency',currency: currency==='USD'?'USD':'BRL',maximumFractionDigits:2}).format(n):'—'; }
export function when(date, opts={hour:'2-digit',minute:'2-digit'}) { try{return date?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',...opts}).format(new Date(date)):'—'} catch{return '—'} }
export function isPositive(n) { return finite(n) && Number(n)>=0; }
export function freshness(item) { if(!item?.asOf) return 'Sem horário confirmado'; return `Cotação de ${when(item.asOf,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}`; }
