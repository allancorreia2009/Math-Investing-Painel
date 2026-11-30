/**
 * Math Investing — exportação local de carteira.
 * Sem chamadas de rede, sem chaves e sem resultados presumidos.
 * Datas e cotações do snapshot ficam identificadas como observações externas.
 */
const isoDate = value => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};
const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
const round = value => Math.round((Number(value) + Number.EPSILON) * 1e8) / 1e8;
const money = value => finite(value) ? new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(value)) : 'Não disponível';
const percentage = value => finite(value) ? `${new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2,minimumFractionDigits:2}).format(Number(value))}%` : 'Não disponível';
const dateTime = value => value ? new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(value)) : 'Não disponível';
const tickerRE = /^[A-Z0-9]{4,10}$/;

export function buildPortfolioSnapshot(positions, quotes, at = new Date().toISOString()) {
  if (!Array.isArray(positions)) throw new Error('Posições inválidas');
  const market = new Map((Array.isArray(quotes) ? quotes : []).map(item => [item.symbol, item]));
  const rows = positions.map((pos, index) => {
    const ticker = String(pos?.symbol || '').toUpperCase();
    const quantity = Number(pos?.quantity);
    const buyPrice = Number(pos?.price);
    if (!tickerRE.test(ticker) || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(buyPrice) || buyPrice <= 0) {
      throw new Error(`Posição ${index + 1} possui dados inválidos`);
    }
    const quote = market.get(ticker) || {};
    const observed = finite(quote.price) && Number(quote.price) > 0;
    const currentPrice = observed ? Number(quote.price) : null;
    const invested = round(quantity * buyPrice);
    const currentValue = observed ? round(quantity * currentPrice) : null;
    const pnl = observed ? round(currentValue - invested) : null;
    return {
      id: String(pos.id || `${ticker}-${index}`), symbol: ticker,
      name: String(quote.name || ticker).slice(0,150), sector: String(quote.sector || 'Não informado').slice(0,120),
      quantity, buyPrice, invested, currentPrice, currentValue, pnl,
      returnPct: observed ? round(pnl / invested * 100) : null,
      purchaseDate: isoDate(pos.date),
      quoteAt: observed ? isoDate(quote.asOf) : null,
      quoteSource: observed ? String(quote.source || 'Não informada').slice(0,100) : null,
      delayed: observed ? Boolean(quote.delayed) : null,
    };
  });
  const totalInvested = round(rows.reduce((sum, row) => sum + row.invested, 0));
  const completeQuotes = rows.every(row => row.currentValue !== null);
  const totalCurrent = rows.length && completeQuotes ? round(rows.reduce((sum, row) => sum + row.currentValue, 0)) : null;
  const totalResult = totalCurrent === null ? null : round(totalCurrent - totalInvested);
  return {
    type: 'math-investing-portfolio-snapshot', version: 1,
    generatedAt: isoDate(at) || new Date().toISOString(),
    positions: rows.map(row => ({...row, investedPct: totalInvested > 0 ? round(row.invested / totalInvested * 100) : 0})),
    totals: {count: rows.length, totalInvested, totalCurrent, totalResult, returnPct: totalInvested > 0 && totalResult !== null ? round(totalResult / totalInvested * 100) : null,
      quoted: rows.filter(row => row.currentPrice !== null).length, missing: rows.filter(row => row.currentPrice === null).length},
    note: 'Carteira simulada. Retorno sem dividendos, impostos, corretagens ou demais custos. Sem cotação, valor atual e resultado consolidados indisponíveis.'
  };
}

function guardCSV(value) {
  if (value === null || value === undefined) return '';
  const raw = typeof value === 'number' ? String(value).replace('.', ',') : String(value);
  // Previne execução de fórmulas quando o CSV é aberto em um editor de planilhas.
  const protectedValue = /^[\s]*[=+@\-\t\r]/.test(raw) && typeof value !== 'number' ? `'${raw}` : raw;
  return `"${protectedValue.replaceAll('"','""')}"`;
}
export function portfolioCSV(snapshot) {
  const cols=['Ticker','Empresa','Setor','Quantidade','Preço médio (R$)','Capital investido (R$)','Cotação (R$)','Valor atual (R$)','Resultado (R$)','Retorno (%)','Participação pelo custo (%)','Data de compra','Data da cotação','Fonte da cotação','Cotação atrasada'];
  const lines = snapshot.positions.map(row => [row.symbol,row.name,row.sector,row.quantity,row.buyPrice,row.invested,row.currentPrice,row.currentValue,row.pnl,row.returnPct,row.investedPct,row.purchaseDate?.slice(0,10)??'',row.quoteAt??'',row.quoteSource??'',row.delayed===null?'':row.delayed?'Sim':'Não'].map(guardCSV).join(';'));
  return '\uFEFF' + [cols.map(guardCSV).join(';'), ...lines].join('\r\n') + '\r\n';
}

export function createPortfolioBackup(positions, exportedAt = new Date().toISOString()) {
  return JSON.stringify({type:'math-investing-portfolio',version:1,exportedAt,positions:positions.map(p=>({id:p.id,symbol:p.symbol,quantity:p.quantity,price:p.price,date:p.date}))},null,2);
}
export function parsePortfolioBackup(text) {
  if (typeof text !== 'string' || text.length > 1024 * 1024) throw new Error('Arquivo de backup muito grande ou inválido (máximo 1 MB).');
  let data;
  try { data=JSON.parse(text) } catch { throw new Error('O arquivo não é um JSON válido.'); }
  if (data?.type !== 'math-investing-portfolio' || data.version !== 1 || !Array.isArray(data.positions)) throw new Error('Arquivo não é um backup Math Investing compatível.');
  if (data.positions.length > 2000) throw new Error('Backup excede o limite de 2.000 posições.');
  const ids = new Set();
  return data.positions.map((p,i)=>{
    const symbol=String(p?.symbol||'').toUpperCase();
    const quantity=Number(p?.quantity), price=Number(p?.price);
    const date = isoDate(p?.date);
    if(!tickerRE.test(symbol) || !Number.isFinite(quantity) || quantity<=0 || quantity>1e12 || !Number.isFinite(price) || price<=0 || price>1e12 || (p?.date && !date)) throw new Error(`Registro ${i+1} inválido. A carteira não foi alterada.`);
    const id = typeof p.id === 'string' && p.id.length < 130 ? p.id : `${symbol}-${i}-${date}`;
    if(ids.has(id)) throw new Error('O backup contém identificadores duplicados.');
    ids.add(id);
    return {id,symbol,quantity,price,date};
  });
}

// Planilha Excel Office Open XML sem dependência adicional. ZIP usa método STORE.
const encoder = new TextEncoder();
const xml = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const column = n => {let out='';for(let x=n+1;x>0;x=Math.floor((x-1)/26))out=String.fromCharCode(65+(x-1)%26)+out;return out;};
function cell(ref, value, style=0, formula=null){
  if(value===null || value===undefined || value==='')return `<c r="${ref}" s="${style}"/>`;
  if(typeof value==='number' && Number.isFinite(value))return `<c r="${ref}" s="${style}">${formula?`<f>${xml(formula)}</f>`:''}<v>${value}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t>${xml(value)}</t></is></c>`;
}
function sheet(rows, widths={}){
  const cols=Object.entries(widths).map(([n,w])=>`<col min="${Number(n)+1}" max="${Number(n)+1}" width="${w}" customWidth="1"/>`).join('');
  const content=rows.map((r,index)=>`<row r="${index+1}"${index===0?' ht="30" customHeight="1"':''}>${r.map((item,j)=>{
    const v=item && typeof item==='object' && !Array.isArray(item)?item:{value:item};
    return cell(`${column(j)}${index+1}`,v.value,v.style??(index===0?1:0),v.formula);
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${content}</sheetData></worksheet>`;
}
const num=(value,style=2,formula=null)=>({value,style,formula});
function createZip(files){
  const crcTable=new Uint32Array(256);
  for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crcTable[n]=c>>>0;}
  const crc32=buffer=>{let crc=0xFFFFFFFF;for(const b of buffer)crc=crcTable[(crc^b)&255]^(crc>>>8);return(crc^0xFFFFFFFF)>>>0;};
  const parts=[],central=[];let offset=0;
  for(const [name,source] of Object.entries(files)){
    const n=encoder.encode(name),data=encoder.encode(source),crc=crc32(data);
    const local=new Uint8Array(30+n.length),view=new DataView(local.buffer);
    view.setUint32(0,0x04034b50,true);view.setUint16(4,20,true);view.setUint16(6,0x800,true);view.setUint16(8,0,true);
    view.setUint32(14,crc,true);view.setUint32(18,data.length,true);view.setUint32(22,data.length,true);view.setUint16(26,n.length,true);local.set(n,30);
    parts.push(local,data);
    const directory=new Uint8Array(46+n.length),dir=new DataView(directory.buffer);
    dir.setUint32(0,0x02014b50,true);dir.setUint16(4,20,true);dir.setUint16(6,20,true);dir.setUint16(8,0x800,true);
    dir.setUint32(16,crc,true);dir.setUint32(20,data.length,true);dir.setUint32(24,data.length,true);dir.setUint16(28,n.length,true);dir.setUint32(42,offset,true);
    directory.set(n,46);central.push(directory);
    offset+=local.length+data.length;
  }
  const dirSize=central.reduce((s,b)=>s+b.length,0),end=new Uint8Array(22),view=new DataView(end.buffer);
  view.setUint32(0,0x06054b50,true);view.setUint16(8,central.length,true);view.setUint16(10,central.length,true);view.setUint32(12,dirSize,true);view.setUint32(16,offset,true);
  return new Blob([...parts,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function portfolioXLSX(snapshot){
  const count=snapshot.positions.length;
  const summary=[
    ['MATH INVESTING | RELATÓRIO DA CARTEIRA'],
    ['Gerado em',dateTime(snapshot.generatedAt)],
    ['Modalidade','Posições simuladas, sem ordens de compra'],
    ['Capital investido (R$)',num(snapshot.totals.totalInvested,2)],
    ['Valor atual (R$)',num(snapshot.totals.totalCurrent,2)],
    ['Resultado (R$)',num(snapshot.totals.totalResult,2)],
    ['Retorno (%)',num(snapshot.totals.returnPct===null?null:snapshot.totals.returnPct/100,3)],
    ['Quantidade de posições',num(count,0)],
    ['Posições com cotação',num(snapshot.totals.quoted,0)],
    ['Cotações indisponíveis',num(snapshot.totals.missing,0)],
    [],['IMPORTANTE'],[snapshot.note],
  ];
  const cols=['Ticker','Empresa','Setor','Quantidade','Preço médio (R$)','Capital investido (R$)','Cotação (R$)','Valor atual (R$)','Resultado (R$)','Retorno (%)','Alocação custo (%)','Compra','Cotação em','Fonte','Atraso'];
  const rows=[cols,...snapshot.positions.map((r,i)=>{
    const line=i+2;
    return [r.symbol,r.name,r.sector,num(r.quantity,4),num(r.buyPrice,2),num(r.invested,2,`D${line}*E${line}`),num(r.currentPrice,2),num(r.currentValue,2,r.currentPrice===null?null:`D${line}*G${line}`),num(r.pnl,2,r.currentPrice===null?null:`H${line}-F${line}`),num(r.returnPct===null?null:r.returnPct/100,3,r.currentPrice===null?null:`IFERROR(I${line}/F${line},0)`),num(r.investedPct/100,3),r.purchaseDate?.slice(0,10)||'Não informada',r.quoteAt?dateTime(r.quoteAt):'Não disponível',r.quoteSource||'Não disponível',r.delayed===null?'Sem dado':r.delayed?'Sim':'Não'];
  })];
  const notes=[['METODOLOGIA E LIMITAÇÕES'],['Carteira','As posições são simulações preenchidas pelo usuário e armazenadas neste navegador.'],['Valor investido','Quantidade x preço médio informado.'],['Valor atual','Quantidade x última cotação disponível; sem cotação fica vazio.'],['Resultado','Valor atual menos capital investido; não inclui proventos, impostos ou custos.'],['Alocação','Percentual calculado sobre o capital investido, para não misturar valores sem cotação.'],['Data e fontes','Horários individuais indicados na aba Posições; dados podem estar atrasados.'],['Uso','Relatório educativo, não é extrato de corretora ou declaração fiscal.'],['Dados pessoais','Este arquivo não contém tokens ou chaves de APIs.']];
  const files={
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Resumo" sheetId="1" r:id="rId1"/><sheet name="Posicoes" sheetId="2" r:id="rId2"/><sheet name="Metodologia" sheetId="3" r:id="rId3"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1" calcMode="auto"/></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$ &quot;#,##0.00;[Red](&quot;R$ &quot;#,##0.00)"/><numFmt numFmtId="165" formatCode="0.00%"/></numFmts><fonts count="2"><font><sz val="11"/><color rgb="FF1E1E1E"/><name val="Aptos"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Aptos"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF171717"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="1" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':sheet(summary,{0:38,1:62}),
    'xl/worksheets/sheet2.xml':sheet(rows,{0:13,1:26,2:23,3:15,4:22,5:24,6:20,7:24,8:20,9:19,10:22,11:18,12:22,13:20,14:13}),
    'xl/worksheets/sheet3.xml':sheet(notes,{0:25,1:110}),
  };
  return createZip(files);
}

const escapeHTML = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function portfolioPrintHTML(snapshot){
  const t=snapshot.totals;
  const rows=snapshot.positions.map(p=>`<tr><td><strong>${escapeHTML(p.symbol)}</strong><small>${escapeHTML(p.name)}</small></td><td>${escapeHTML(String(p.quantity))}</td><td>${money(p.buyPrice)}</td><td>${money(p.invested)}</td><td>${money(p.currentPrice)}</td><td>${money(p.currentValue)}</td><td>${money(p.pnl)}</td><td>${percentage(p.returnPct)}</td></tr>`).join('');
  const alloc=snapshot.positions.map(p=>`<div class="allocation"><span>${escapeHTML(p.symbol)}</span><div><i style="width:${Math.max(0,Math.min(100,p.investedPct))}%"></i></div><strong>${percentage(p.investedPct)}</strong></div>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Math Investing | Carteira ${escapeHTML(snapshot.generatedAt.slice(0,10))}</title><style>
  *{box-sizing:border-box}body{font:12px system-ui,-apple-system,'Segoe UI',Arial,sans-serif;color:#191919;background:#eee;margin:0}main{width:min(100%,1080px);margin:30px auto;background:white;padding:45px 46px;box-shadow:0 12px 50px #0001}.overline{letter-spacing:2.5px;font-size:10px;font-weight:800;color:#666}header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #141414;padding-bottom:22px;margin-bottom:26px}h1{margin:7px 0 6px;font-size:29px;letter-spacing:-1.3px}p{color:#555;line-height:1.55}header p{margin:0}header aside{text-align:right;color:#555;font-size:11px}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:28px}.metric{border:1px solid #d8d8d8;padding:15px;border-radius:5px}.metric span{display:block;text-transform:uppercase;font-size:9px;letter-spacing:1px;color:#6b6b6b;margin-bottom:8px}.metric strong{font-size:17px}h2{font-size:15px;margin:29px 0 12px}table{width:100%;border-collapse:collapse;font-size:10px}th{text-align:left;background:#191919;color:white;padding:10px 7px;font-weight:600}td{padding:10px 7px;border-bottom:1px solid #e7e7e7;white-space:nowrap}td:first-child{white-space:normal}td strong{display:block}td small{display:block;font-size:9px;color:#666;margin-top:3px}.allocation{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #eee}.allocation span{width:75px}.allocation>div{flex:1;background:#eee;height:8px}.allocation i{display:block;background:#171717;height:100%}.allocation strong{width:70px;text-align:right}.note{margin-top:24px;background:#f3f3f3;padding:16px;border-left:3px solid #333;color:#555;font-size:11px;line-height:1.6}.foot{font-size:10px;margin-top:20px;color:#777}.screen-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}.screen-actions button{background:#181818;color:white;border:0;border-radius:5px;padding:12px 20px;font-weight:700;cursor:pointer}@media(max-width:680px){main{padding:20px;margin:0}.metrics{grid-template-columns:1fr 1fr}table{display:block;overflow:auto}header{gap:12px}}@page{size:A4 landscape;margin:12mm}@media print{body{background:white}main{box-shadow:none;margin:0;padding:0;width:auto}.screen-actions{display:none}h2,header,.metrics,.note{break-inside:avoid}tr{break-inside:avoid}}
  </style></head><body><main><header><div><span class="overline">MATH INVESTING · RELATÓRIO</span><h1>Minha carteira</h1><p>Posições simuladas · Data de geração ${dateTime(snapshot.generatedAt)}</p></div><aside>Dados sujeitos a atraso<br>Sem integração com corretora</aside></header><section class="metrics"><div class="metric"><span>Capital investido</span><strong>${money(t.totalInvested)}</strong></div><div class="metric"><span>Valor atual</span><strong>${money(t.totalCurrent)}</strong></div><div class="metric"><span>Resultado</span><strong>${money(t.totalResult)}</strong></div><div class="metric"><span>Rentabilidade</span><strong>${percentage(t.returnPct)}</strong></div></section><h2>Posições (${t.count})</h2><table><thead><tr><th>Ativo</th><th>Qtd.</th><th>Preço médio</th><th>Investido</th><th>Cotação</th><th>Valor atual</th><th>Resultado</th><th>Retorno</th></tr></thead><tbody>${rows}</tbody></table><h2>Distribuição do capital investido</h2>${alloc}<div class="note"><strong>Observações e metodologia</strong><br>${escapeHTML(snapshot.note)}<br>Há ${t.quoted} posição(ões) com cotação e ${t.missing} sem cotação. Datas e fontes por ativo estão disponíveis na exportação Excel/CSV. A distribuição usa o capital originalmente investido.</div><p class="foot">Relatório gerado localmente no navegador. Não equivale a extrato de corretora, informe de rendimentos ou documento para declaração de IR.</p><div class="screen-actions"><button onclick="window.print()">Imprimir / Salvar como PDF</button></div></main></body></html>`;
}

export function downloadBlob(blob, filename){
  const href=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=href;link.download=filename;document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30_000);
}
export const portfolioFilename = (ext, date=new Date().toISOString()) => `Math_Investing_Carteira_${String(date).slice(0,10)}.${ext}`;
