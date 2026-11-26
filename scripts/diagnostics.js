// Diagnóstico sem exibir chaves privadas.
// npm run diagnostico          -> status das últimas chamadas (não consome cota externa)
// npm run diagnostico -- --live -> verifica fontes agora (consome chamadas; resultados em cache por 5 min)
const origin=process.env.MATH_API_URL||'http://localhost:3001';
const live=process.argv.includes('--live');
async function getJson(path,options){
  const res=await fetch(origin+path,{signal:AbortSignal.timeout(60_000),...options});
  const body=await res.json();
  if(!res.ok)throw new Error(body.error||`HTTP ${res.status}`);
  return body;
}
try{
  const health=await getJson('/api/health');
  console.log(`[Math Investing] Servidor online · ${health.time}`);
  if(live){
    console.log('Testando fontes (consultas podem contar no limite do plano)...');
    const result=await getJson('/api/providers/check',{method:'POST'});
    for(const item of result.checks)console.log(`Teste ${item.id}: ${item.state} · ${item.message}`);
    if(result.cachedCheck)console.log('Resultados reutilizados de verificação recente (5 min).');
  }
  const report=await getJson('/api/providers/status');
  console.log('\nEstado das fontes:');
  for(const item of report.providers){
    console.log(`- ${item.name}: ${item.state} · última consulta: ${item.lastCheckedAt||'não testada'}${item.lastHttpStatus?' · HTTP '+item.lastHttpStatus:''}`);
    if(item.warning)console.log(`  Aviso: ${item.warning}`);
  }
  console.log(`CVM: ${report.cvm.state} · Cache: ${report.cache.entries} entradas`);
  console.log('Não exibe credenciais nem garante cotações em tempo real.');
}catch(error){
  console.error('Falha ao consultar o servidor local:',error.message);
  console.error('Inicie o aplicativo com npm run dev antes de executar o diagnóstico.');
  process.exitCode=1;
}
