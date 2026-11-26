#!/usr/bin/env node
// Diagnóstico local de cobertura do Radar. Não consulta chaves nem imprime credenciais.
const origin=process.env.MATH_API_URL||'http://localhost:3001';
try{
  const response=await fetch(origin+'/api/intelligence',{signal:AbortSignal.timeout(90_000),headers:{'Cache-Control':'no-cache'}});
  if(!response.ok)throw new Error(`API HTTP ${response.status}`);
  const data=await response.json();
  if(!Array.isArray(data?.items))throw new Error('Formato inválido: propriedade items ausente.');
  console.log('\n=== MATH INVESTING · DIAGNÓSTICO DO RADAR ===');
  console.log(`Atualização da API: ${data.updatedAt||'não informada'}`);
  for(const item of data.items){
    const observations=Object.values(item.observations||{}).filter(o=>typeof o?.value==='number'&&Number.isFinite(o.value));
    const audited=observations.filter(o=>o.source?.startsWith('CVM')&&Boolean(o.publishedAt));
    const sources=new Set(observations.map(o=>o.source).filter(Boolean));
    console.log(`\n${item.symbol}: ${observations.length} indicadores disponíveis; ${audited.length} com fonte CVM datada.`);
    console.log(`  Cotação: ${item.price===null||item.price===undefined?'indisponível':'disponível'} · Fonte(s): ${[...sources].join('; ')||'nenhuma'}`);
    console.log(`  Triagem preliminar: ${item.preliminary?.label||'dados insuficientes'} (${item.preliminary?.status||'sem avaliação'})`);
    console.log(`  Leitura para compra: ${item.preliminary?.purchase||'indefinida'}`);
    if(item.preliminary?.positives?.length)console.log(`  Ponto favorável: ${item.preliminary.positives[0]}`);
    if(item.preliminary?.risks?.length)console.log(`  Risco: ${item.preliminary.risks[0]}`);
    console.log(`  Modelo auditado: ${item.fundamental?.sinal||'sem análise'} · CVM: ${item.cvm?.current?'localizada':'não localizada para este ativo'}`);
    console.log(`  brapi: ${item.financialApi?.status||'não informada'}`);
    const p=item.fundamental?.pendencias||[];
    if(p.length)console.log(`  Pendências principais: ${p.slice(0,4).join(' | ')}`);
    if(item.warnings?.length)console.log(`  Avisos: ${item.warnings.join(' | ')}`);
  }
  console.log('\n200 e 304 no DevTools não são erros por si só. O sinal verificado requer fontes auditáveis e comparativos; a triagem é indicativa.');
}catch(error){
  console.error('Não foi possível consultar a API local:',String(error.message||error));
  console.error('Inicie INICIAR_WINDOWS.bat e abra http://localhost:3001/api/status para verificar o servidor.');
  process.exitCode=1;
}
