import test from 'node:test';
import assert from 'node:assert/strict';
import {createIfDataProvider} from '../server/providers/ifdata.js';
import {currentBankingObservations,issuerBankingObservations} from '../server/providers/banking-observations.js';

test('IF.data usa conglomerado prudencial e encontra a última data publicada',async()=>{
  const request=async href=>{
    const p=new URL(href).searchParams;
    assert.equal(p.get('@TipoInstituicao'),'1');
    assert.match(p.get('$filter'),/C0080329/);
    const month=p.get('@AnoMes');
    if(month==='202609')return {value:[]};
    assert.equal(month,'202606');
    const report=p.get('@Relatorio').replaceAll("'",'');
    const row=(Conta,Saldo,CodInst='C0080329')=>({CodInst,AnoMes:month,TipoInstituicao:1,NumeroRelatorio:report,Conta,Saldo});
    return {value:report==='1'?[row('79664',0.1391),row('79664',0.167,'OUTRO')]
      :[row('148834',58),row('24454',1000)]};
  };
  const now=Date.parse('2026-11-23');
  const data=await createIfDataProvider(request,(_key,_time,fn)=>fn(),()=>now)('BBAS3');
  assert.equal(data.basel.value,13.91);
  assert.equal(data.basel.asOf,'2026-06-30');
  assert.equal(data.regulatoryDelinquency.value,5.8);
  assert.equal(data.npl,undefined);
});

test('RI recente preserva a metodologia de INAD 90+ e eficiência',()=>{
  const ri=issuerBankingObservations('BBAS3');
  const older={basel:{value:13.91,asOf:'2026-06-30'},regulatoryDelinquency:{value:5.8,asOf:'2026-06-30'}};
  const selected=currentBankingObservations(ri,older,Date.parse('2026-11-23'));
  assert.equal(selected.basel.value,13.45);
  assert.equal(selected.npl.value,6.08);
  assert.equal(selected.efficiency.value,30.3);
  assert.deepEqual(currentBankingObservations(ri,older,Date.parse('2027-05-01')),{});
});

