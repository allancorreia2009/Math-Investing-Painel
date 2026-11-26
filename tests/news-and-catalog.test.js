import test from 'node:test';
import assert from 'node:assert/strict';
import {safeHttpUrl,gdeltDate,normalizeGdeltNews,normalizeRssNews,mergeNews} from '../server/providers/news.js';
import {BRAZIL_STOCKS} from '../src/lib/market-catalog.js';
import {FORECAST_ASSETS,parseForecastQuestion} from '../src/lib/forecast-question.js';

test('50 ativos cadastrados sem duplicatas, incluindo ticker AXIA3 atual',()=>{
 assert.ok(BRAZIL_STOCKS.length>=50);
 assert.equal(new Set(BRAZIL_STOCKS.map(x=>x.symbol)).size,BRAZIL_STOCKS.length);
 assert.ok(BRAZIL_STOCKS.some(x=>x.symbol==='AXIA3'));
 assert.ok(!BRAZIL_STOCKS.some(x=>x.symbol==='ELET3'));
 for(const x of BRAZIL_STOCKS) assert.match(x.symbol,/^[A-Z0-9]{4}\d{1,2}$/);
});
test('todos os ativos do catálogo podem ser selecionados em previsões',()=>{
 for(const x of BRAZIL_STOCKS) assert.ok(FORECAST_ASSETS.some(y=>y.symbol===x.symbol),x.symbol);
 const parsed=parseForecastQuestion('Qual a previsão de VIVT3 em 12/12/2026?');
 assert.equal(parsed.symbol,'VIVT3');
});
test('imagens inseguras são rejeitadas',()=>{
 assert.equal(safeHttpUrl('javascript:alert(1)'),null);
 assert.equal(safeHttpUrl('data:image/svg+xml,<svg>'),null);
 assert.equal(safeHttpUrl('https://user:password@example.com/x.png'),null);
 assert.equal(safeHttpUrl('https://cdn.example.com/news.png'),'https://cdn.example.com/news.png');
});
test('matéria GDELT associa imagem ao mesmo registro de notícia',()=>{
 const result=normalizeGdeltNews({articles:[{
  title:'Selic e ações',url:'https://jornal.example.com/materia1',socialimage:'https://jornal.example.com/capa.jpg',
  seendate:'20261118T112000Z',domain:'jornal.example.com'
 }]},'brasil');
 assert.equal(result.length,1);
 assert.equal(result[0].imageUrl,'https://jornal.example.com/capa.jpg');
 assert.equal(result[0].url,'https://jornal.example.com/materia1');
 assert.equal(result[0].imageOrigin,'veículo');
 assert.equal(result[0].publishedAt,'2026-11-18T11:20:00Z');
});
test('matéria sem imagem fica marcada para fallback ilustrativo',()=>{
 const result=normalizeGdeltNews({articles:[{title:'Banco Central',url:'https://exemplo.org/news'}]},'all');
 assert.equal(result[0].imageUrl,null);assert.equal(result[0].imageOrigin,'ilustrativa');
});
test('RSS preserva manchete com imagem quando fornecida',()=>{
 const result=normalizeRssNews([{title:'Ibovespa',link:'https://news.example.com/a',pubDate:'Wed, 18 Nov 2026 12:00:00 GMT',enclosure:{url:'https://news.example.com/image.jpg'}}],'all');
 assert.equal(result[0].imageUrl,'https://news.example.com/image.jpg');
});
test('deduplicação protege notícias repetidas',()=>{
 const a={title:'Ações brasileiras sobem!',url:'https://news.example.com/a'};
 const b={title:'Ações brasileiras sobem!',url:'https://news.example.com/b'};
 const c={title:'Outra notícia',url:'https://news.example.com/c'};
 assert.deepEqual(mergeNews([a],[b,c]).map(x=>x.title),['Ações brasileiras sobem!','Outra notícia']);
});
test('GDELT falho e dado inválido não viram notícias falsas',()=>{
 assert.deepEqual(normalizeGdeltNews({articles:[{title:'',url:'https://news.test'}]},'all'),[]);
 assert.deepEqual(normalizeGdeltNews({},'all'),[]);
 assert.equal(gdeltDate('nota data'),null);
});
