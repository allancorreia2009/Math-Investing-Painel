import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortfolioSnapshot,portfolioCSV,portfolioXLSX,portfolioPrintHTML,createPortfolioBackup,parsePortfolioBackup,portfolioFilename} from '../src/lib/portfolio-export.js';

const positions=[
  {id:'p1',symbol:'PETR4',quantity:10,price:32,date:'2026-05-01T12:00:00.000Z'},
  {id:'p2',symbol:'BBAS3',quantity:5,price:24,date:'2026-10-01T12:00:00.000Z'},
];
const quotes=[{symbol:'PETR4',price:36,name:'Petrobras PN',sector:'Energia',source:'brapi',asOf:'2026-11-18T12:00:00.000Z',delayed:true}];
const snap=buildPortfolioSnapshot(positions,quotes,'2026-11-18T13:00:00.000Z');

test('relatório soma capital e não inventa patrimônio com cotação ausente',()=>{
  assert.equal(snap.totals.totalInvested,440);
  assert.equal(snap.totals.quoted,1);
  assert.equal(snap.totals.missing,1);
  assert.equal(snap.totals.totalCurrent,null);
  assert.equal(snap.totals.returnPct,null);
  assert.equal(snap.positions[0].pnl,40);
  assert.equal(snap.positions[1].pnl,null);
  assert.equal(snap.positions[0].quoteSource,'brapi');
});

test('com todas as cotações calcula retorno e total',()=>{
  const full=buildPortfolioSnapshot(positions,[...quotes,{symbol:'BBAS3',price:28,source:'brapi'}]);
  assert.equal(full.totals.totalCurrent,500);
  assert.equal(full.totals.totalResult,60);
  assert.ok(Math.abs(full.totals.returnPct-60/440*100)<1e-7);
});

test('CSV usa BOM, separador e campos em branco quando preço indisponível',()=>{
  const csv=portfolioCSV(snap);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv,/PETR4/);
  assert.match(csv,/BBAS3/);
  const bb=csv.split('\r\n').find(r=>r.includes('BBAS3'));
  assert.ok(bb.includes(';;;;;'));
  assert.equal(csv.split('\r\n').length,4);
});

test('JSON salva só posições; restauração não permite tokens nem estruturas desconhecidas',()=>{
  const back=createPortfolioBackup(positions);
  assert.deepEqual(parsePortfolioBackup(back),positions);
  assert.doesNotMatch(back,/BRAPI_API_KEY|AWESOME_API_KEY/);
  assert.throws(()=>parsePortfolioBackup('{}'),/backup Math Investing/);
  assert.throws(()=>parsePortfolioBackup(JSON.stringify({type:'math-investing-portfolio',version:1,positions:[{symbol:'BBAS3',quantity:-1,price:2,date:'2026-01-01'}]})),/inválido/);
});

test('PDF mostra avisos e não contém markup fornecido em nome de empresa',()=>{
  const data=buildPortfolioSnapshot(positions,[{symbol:'PETR4',price:35,name:'<script>alert(1)</script>'}]);
  const html=portfolioPrintHTML(data);
  assert.match(html,/Salvar como PDF/);
  assert.match(html,/sem dividendos, impostos/i);
  assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
  assert.match(html,/&lt;script&gt;/);
});

test('XLSX é arquivo ZIP com três abas e fórmulas de valor investido',async()=>{
  const blob=portfolioXLSX(snap);
  assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const buffer=new Uint8Array(await blob.arrayBuffer());
  const view=new DataView(buffer.buffer);
  assert.equal(view.getUint32(0,true),0x04034b50);
  const xml=[];let pos=0;
  while(pos+30<=buffer.length && view.getUint32(pos,true)===0x04034b50){
    const size=view.getUint32(pos+18,true),nameLen=view.getUint16(pos+26,true),extraLen=view.getUint16(pos+28,true);
    const name=new TextDecoder().decode(buffer.slice(pos+30,pos+30+nameLen));
    const content=new TextDecoder().decode(buffer.slice(pos+30+nameLen+extraLen,pos+30+nameLen+extraLen+size));
    xml.push([name,content]);pos+=30+nameLen+extraLen+size;
  }
  assert.equal(xml.filter(([k])=>k.includes('/sheet')&&k.endsWith('.xml')).length,3);
  assert.match(xml.find(([k])=>k==='xl/workbook.xml')[1],/Posicoes/);
  assert.match(xml.find(([k])=>k==='xl/worksheets/sheet2.xml')[1],/<f>D2\*E2<\/f>/);
  assert.match(xml.find(([k])=>k==='xl/worksheets/sheet2.xml')[1],/<c r="G3" s="2"\/>/);
});

test('nome de arquivo padronizado por data',()=>assert.equal(portfolioFilename('xlsx','2026-11-18T10:00:00Z'),'Math_Investing_Carteira_2026-11-18.xlsx'));

test('restauração rejeita ID duplicado e valores inválidos sem alteração parcial',()=>{
  const duplicate={type:'math-investing-portfolio',version:1,positions:[positions[0],positions[0]]};
  assert.throws(()=>parsePortfolioBackup(JSON.stringify(duplicate)),/duplicados/);
  const forbidden={type:'math-investing-portfolio',version:1,positions:[{...positions[0],symbol:'<script>'}]};
  assert.throws(()=>parsePortfolioBackup(JSON.stringify(forbidden)),/inválido/);
});

test('snapshot não confunde custo com preço observado',()=>{
  const data=buildPortfolioSnapshot([{id:'a',symbol:'PETR4',price:23,quantity:2,date:'2026-11-18'}],[]);
  assert.equal(data.positions[0].currentPrice,null);
  assert.equal(data.positions[0].currentValue,null);
  assert.equal(data.totals.totalInvested,46);
  assert.equal(data.totals.totalCurrent,null);
});
