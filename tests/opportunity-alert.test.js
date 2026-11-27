import {test} from 'node:test';
import assert from 'node:assert/strict';
import {opportunityAlert} from '../server/intelligence/opportunity-alert.js';

const now=Date.parse('2026-11-27T12:00:00Z');
const base={symbol:'PETR4',verdict:'COMPRA',score:80,requirements:{quoteUsable:true,accountingUsable:true},
  balance:{guard:'clear'},quote:{price:30,asOf:'2026-11-27T11:00:00Z',source:'brapi'},
  factors:[{label:'ROE',value:20,rating:100,source:'CVM'}]};
test('alerta traz critérios verificáveis e ressalva de estudo',()=>{
  const alert=opportunityAlert(base,now);
  assert.equal(alert.symbol,'PETR4');
  assert.equal(alert.factors[0].source,'CVM');
  assert.match(alert.message,/PETR4 atingiu 80\/100 no Radar\. Destaque: ROE/);
  assert.match(alert.message,/não é recomendação/i);
});
test('não alerta com dados insuficientes, vencidos ou ressalva de balanço',()=>{
  for(const record of [
    {...base,verdict:'SEM DADOS'}, {...base,quote:{...base.quote,stale:true}},
    {...base,quote:{...base.quote,asOf:'2026-11-25T12:00:00Z'}},
    {...base,requirements:{quoteUsable:true,accountingUsable:false}},
    {...base,balance:{guard:'severe'}}, {...base,research:{reason:'Dados insuficientes'}},
    {...base,factors:[]}
  ])assert.equal(opportunityAlert(record,now),null);
});
