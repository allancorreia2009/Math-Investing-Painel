import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRadarRecord} from '../server/intelligence/radar-record.js';
const now=new Date().toISOString().slice(0,10);
function analyze(changes,sector='Varejo') {
  const latest={periodEnd:now,publicationDate:now,documentType:'ITR',netIncome:30,equity:1000,
    cash:90,debt:100,operatingCashFlow:40,currentAssets:200,currentLiabilities:100,...changes};
  return buildRadarRecord({symbol:'TEST3',sector},{metrics:{pb:.4},preliminary:{status:'POTENCIAL'},
    cvm:{records:[latest]}},null,{price:1,asOf:now});
}
test('desconto não supera perda e consumo de caixa em triagem parcial',()=>{
  const item=analyze({netIncome:-20,operatingCashFlow:-10});
  assert.equal(item.balance.guard,'severe');
  assert.equal(item.preliminary.status,'CAUTELA');
  assert.equal(item.balance.risks.length,2);
});
test('ausência de patrimônio impede triagem favorável',()=>{
  assert.equal(analyze({equity:null}).preliminary.status,'INSUFICIENTE');
});
test('fluxo operacional bancário não recebe regra do varejo',()=>{
  assert.equal(analyze({operatingCashFlow:-10},'Bancos').balance.guard,'clear');
});
