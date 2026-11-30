import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBrazilianNumber,parseEquityText,parseFixedText} from '../src/lib/portfolio-ocr.js';
import {createPortfolioBackup,parsePortfolioBackup} from '../src/lib/portfolio-export.js';
test('reconhece quantias brasileiras',()=>{assert.equal(parseBrazilianNumber('1.234,56'),1234.56);assert.equal(parseBrazilianNumber('1.234'),1234);assert.equal(parseBrazilianNumber('25,30'),25.3)});
test('extrai apenas dados identificados para cada ação',()=>{assert.deepEqual(parseEquityText('PETR4\nQuantidade: 10\nPreço médio: R$ 35,10\nData de compra: 15/03/2024\nVALE3\nQuantidade: 5'),[{symbol:'PETR4',quantity:10,price:35.1,date:'2024-03-15'},{symbol:'VALE3',quantity:5,price:null,date:''}])});
test('renda fixa reconhece dados identificados e não inventa data',()=>{assert.deepEqual(parseFixedText('CDB\nValor aplicado: R$ 1.000,00'),{name:'CDB',amount:1000,date:''})});
test('backup de ação sem data pode ser restaurado',()=>{const rows=[{id:'1',symbol:'PETR4',quantity:2,price:30,date:null}];assert.deepEqual(parsePortfolioBackup(createPortfolioBackup(rows)),rows)});
