import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newsTone} from '../src/lib/news-tone.js';

test('classifica apenas formulações explícitas e mantém títulos ambíguos neutros',()=>{
  assert.equal(newsTone('Lucro líquido cresce no trimestre'), 'positive');
  assert.equal(newsTone('Empresa registra prejuízo no trimestre'), 'negative');
  assert.equal(newsTone('Dólar abre em alta nesta segunda-feira'), 'neutral');
  assert.equal(newsTone('Empresa evita prejuízo no trimestre'), 'neutral');
  assert.equal(newsTone('Lucro cresce apesar da recessão'), 'neutral');
  assert.equal(newsTone('Inflação pode subir'), 'neutral');
});
