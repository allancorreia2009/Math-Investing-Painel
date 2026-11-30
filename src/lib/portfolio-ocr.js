const tickerPattern=/\b[A-Z]{4}\d{1,2}\b/g;
export function parseBrazilianNumber(value){
  if(typeof value!=='string')return null;
  const text=value.replace(/\s/g,'').replace(/^R\$/i,'');
  if(!/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^\d+(?:[.,]\d+)?$/.test(text))return null;
  const number=Number(text.includes(',')?text.replace(/\./g,'').replace(',','.'):/^\d{1,3}(?:\.\d{3})+$/.test(text)?text.replace(/\./g,''):text);
  return Number.isFinite(number)&&number>0?number:null;
}
function labeledNumber(text,pattern){
  const match=text.match(new RegExp(`${pattern}\\s*[:\\-]?\\s*(?:R\\$\\s*)?([0-9][0-9.,]*)`,'i'));
  return match?parseBrazilianNumber(match[1]):null;
}
function labeledDate(text){
  const m=text.match(/(?:data\s*(?:de\s*)?(?:in[ií]cio|aplica[çc][ãa]o|compra))\s*[:\-]?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  if(!m)return '';
  const iso=`${m[3]}-${m[2]}-${m[1]}`;
  const d=new Date(`${iso}T12:00:00Z`);
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso?iso:'';
}
export function parseEquityText(text){
  const upper=String(text||'').toUpperCase();
  const matches=[...upper.matchAll(tickerPattern)];
  return matches.map((match,i)=>{
    const block=String(text).slice(match.index,matches[i+1]?.index??undefined);
    return {symbol:match[0],quantity:labeledNumber(block,'(?:quantidade|qtd\\.?|cotas?)'),price:labeledNumber(block,'(?:pre[çc]o\\s*m[eé]dio|p\\.?\\s*m[eé]dio|p\\.?m\\.?)'),date:labeledDate(block)};
  });
}
export function parseFixedText(text){
  const source=String(text||'');
  const type=source.match(/\b(CDB|LCI|LCA|LC|CRI|CRA|TESOURO\s+(?:SELIC|IPCA\+?|PREFIXADO))\b/i)?.[0]||'';
  return {name:type.toUpperCase(),amount:labeledNumber(source,'(?:valor\\s*(?:aplicado|investido)|aplica[çc][ãa]o\\s*inicial|principal)'),date:labeledDate(source)};
}
