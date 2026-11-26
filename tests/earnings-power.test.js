import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeEarningsPower} from '../server/intelligence/earnings-power.js';
const annual=[2023,2025,2024].map((year,i)=>({periodEnd:year+'-12-31',publicationDate:(year+1)+'-03-01',
  revenue:100,equity:50,netIncome:[-20,10,4][i],statementScope:'consolidado'}));
const base={annual,sector:'Varejo',quote:{marketCap:150},balance:{gaps:[]},today:Date.parse('2026-11-23'),
  assessment:{score:80,requirements:{quoteUsable:true},pillars:[{key:'valuation',score:80,indicators:[{key:'pb',rating:100}]}]}};
test('perdas históricas entram na normalização mesmo com desconto patrimonial',()=>{
  const report=analyzeEarningsPower(base);
  assert.equal(report.average,-2);assert.equal(report.earnings,-2);assert.equal(report.multiple,null);
  assert.match(report.reason,/negativa/);
});
test('bancos usam patrimônio e preço depende de cotação utilizável',()=>{
  const profitable=annual.map(r=>({...r,netIncome:10}));
  const bank=analyzeEarningsPower({...base,annual:profitable,sector:'Bancos'});
  assert.equal(bank.average,20);assert.equal(bank.multiple,15);
  assert.equal(analyzeEarningsPower({...base,annual:profitable,assessment:{...base.assessment,requirements:{quoteUsable:false}}}).multiple,null);
});
test('lacuna, publicação futura e mudança de escopo interrompem a comparação',()=>{
  for(const update of [{periodEnd:'2020-12-31'},{publicationDate:'2027-01-01'},{statementScope:'individual'}]){
    assert.equal(analyzeEarningsPower({...base,annual:annual.map((r,i)=>i===2?{...r,...update}:r)}).average,null);
  }
});
