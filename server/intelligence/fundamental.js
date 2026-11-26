// Motor determinístico. Dados provenientes de fontes verificadas, sem inferir valores ausentes.
// Os limiares abaixo são hipóteses educativas, NÃO modelos de valor justo certificados.
const numeric=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const percentDiff=(a,b)=>b>0?(a/b-1)*100:null;
const make=(name,value,rating,explanation)=>({nome:name,valor:value,avaliacao:rating,explicacao:explanation});
const unavailable=name=>make(name,null,'indisponível','Dado não disponível; não entra no cálculo.');
const sectorOf=(sector='')=>/banco|financeir|bank/i.test(sector)?'bancos':/energia|elétric|utility|transmiss/i.test(sector)?'energia':'geral';
export function assessFundamentals({symbol,sector,price,metrics={},historical={},sectorAverages={},sources=[],asOf,now=new Date()}={}){
  const group=sectorOf(sector);
  const indicators=[];const evidence=[];const missing=[];
  const required=group==='bancos'?['pe','pb','roe','basel','npl','efficiency']:['pe','roe','netDebtEbitda','operatingMargin','fcf'];
  const histKeys=['pe','pb'];
  for(const key of required){
    const value=numeric(metrics[key]);
    if(value===null){indicators.push(unavailable(key));missing.push(key);continue}
    let rating='neutro',note='Indicador deve ser interpretado em conjunto com os demais.';
    if(key==='roe'){rating=value>=15?'bom':value<8?'atenção':'neutro';note='Retorno sobre o patrimônio: valores altos devem ser sustentáveis.'}
    if(key==='npl'){rating=value<=3?'bom':value>5?'atenção':'neutro';note='Percentual de créditos inadimplentes; menor pode indicar melhor qualidade.'}
    if(key==='basel'){rating=value>=13?'bom':value<11?'atenção':'neutro';note='Índice de capital regulatório; limite aplicável depende do banco.'}
    if(key==='efficiency'){rating=value<=45?'bom':value>60?'atenção':'neutro';note='Despesas em relação às receitas operacionais; menor costuma ser melhor.'}
    if(key==='netDebtEbitda'){rating=value<=2?'bom':value>4?'atenção':'neutro';note='Relação dívida líquida / EBITDA; não aplicável a bancos.'}
    if(key==='operatingMargin'){note='Lucro operacional em relação à receita; comparar com o setor.'}
    if(key==='fcf'){note='Caixa livre após investimentos; avaliar consistência em vários períodos.'}
    if(['pe','pb'].includes(key)){
      const h=numeric(historical[key]),s=numeric(sectorAverages[key]);
      if(h===null||s===null){missing.push(`${key}: histórico/setor`);note='Exige comparação histórica e setorial para concluir sobre preço.'}
      else {const dh=percentDiff(value,h),ds=percentDiff(value,s);rating=dh<=-15&&ds<=-15?'bom':dh>=20&&ds>=20?'atenção':'neutro';note=`Histórico ${h.toFixed(2)} e setor ${s.toFixed(2)}; diferença de ${dh.toFixed(1)}% e ${ds.toFixed(1)}%.`}
    }
    indicators.push(make(key,value,rating,note));
  }
  const timestamp=asOf?new Date(asOf):null;
  const ageDays=timestamp&&!Number.isNaN(timestamp.valueOf())?(now.getTime()-timestamp.getTime())/86400000:null;
  const validDate=ageDays!==null&&ageDays>=0&&ageDays<=150;
  if(!validDate)missing.push('data recente de divulgação dos fundamentos');
  if(!Number.isFinite(price)||price<=0)missing.push('cotação válida');
  const verified=sources.length>0&&sources.every(s=>s?.url&&s?.publishedAt&&s?.provider&&s.verified===true);
  if(!verified)missing.push('fontes auditáveis dos fundamentos');
  const multiples=group==='bancos'?['pe','pb']:['pe'];
  const comparable=multiples.every(k=>numeric(metrics[k])!==null&&numeric(historical[k])!==null&&numeric(sectorAverages[k])!==null&&historical[k]>0&&sectorAverages[k]>0);
  if(!comparable)missing.push('múltiplos comparáveis histórico/setor');
  let verdict='Dado não disponível',signal='INCONCLUSIVO',confidence='baixa',summary='Dados insuficientes para classificar o preço ou sugerir ação.';
  const positives=indicators.filter(i=>i.avaliacao==='bom').map(i=>`${i.nome}: ${i.explicacao}`).slice(0,3);
  const risks=indicators.filter(i=>i.avaliacao==='atenção').map(i=>`${i.nome}: ${i.explicacao}`).slice(0,3);
  if(missing.length===0&&validDate&&verified&&comparable){
    const discounts=multiples.map(k=>Math.max(percentDiff(metrics[k],historical[k]),percentDiff(metrics[k],sectorAverages[k])));
    const premiums=multiples.map(k=>Math.min(percentDiff(metrics[k],historical[k]),percentDiff(metrics[k],sectorAverages[k])));
    verdict=discounts.every(x=>x<=-15)?'Barata':premiums.every(x=>x>=20)?'Cara':'Preço justo';
    const deterioration=risks.length>=2;
    signal=deterioration?'EVITAR':verdict==='Barata'&&positives.length>=2?'COMPRAR':verdict==='Cara'?'EVITAR':'AGUARDAR';
    confidence='média'; // Sem validação estatística não elevar para alta
    summary=`Preço classificado como ${verdict.toLowerCase()} frente aos múltiplos históricos e do setor. ${deterioration?'Os riscos observados requerem cautela.':'A avaliação depende da persistência dos fundamentos.'}`;
  }
  return {symbol,sector:group,veredito_preco:verdict,sinal:signal,confianca:confidence,motivo_resumo:summary,indicadores:indicators,positivos:positives,riscos:risks,pendencias:[...new Set(missing)],fontes:sources,asOf:asOf||null,criterios:'Hipóteses educativas: desconto conjunto de 15% para barato, prêmio conjunto de 20% para caro; requer dados verificáveis.',aviso:'Análise educativa, não é recomendação de investimento.'};
}
