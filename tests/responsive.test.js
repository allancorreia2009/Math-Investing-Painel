import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/responsive.css',import.meta.url),'utf8');

test('camada responsiva é importada após a identidade visual',()=>{
  assert.ok(main.indexOf("'./responsive.css'")>main.indexOf("'./clean-ui.css'"));
});
test('menu móvel abre, fecha e devolve rolagem ao sair',()=>{
  assert.match(app,/mobile-sidebar-close/);
  assert.match(app,/closeOnEscape/);
  assert.match(app,/document\.body\.style\.overflow=previousOverflow/);
  assert.match(css,/\.sidebar\.sidebar-open/);
});
test('tabelas de ações e carteira recebem legendas para o layout em cartões',()=>{
  for(const label of ['Ativo','Preço','Variação','Setor','Quantidade','Preço médio','Preço atual','Resultado']){
    assert.ok(app.includes(`data-label="${label}"`),`Falta legenda ${label}`);
  }
  assert.match(css,/\.asset-table tbody tr \{ position: relative; display: grid/);
});
test('possui limites para tablet, telefone e telefone estreito',()=>{
  for(const width of [800,640,420,360]) assert.ok(css.includes(`max-width: ${width}px`));
});
