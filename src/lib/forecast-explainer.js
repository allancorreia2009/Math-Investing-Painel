// Motor determinístico de explicações. NÃO cria cotações, notícias ou relações causais.
// Todos os dados factuais vêm de endpoints internos, com fonte e data quando conhecidas.
const number=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const fmt=(v,digits=2)=>number(v)===null?'dado não disponível':v.toLocaleString('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const pct=v=>number(v)===null?'dado não disponível':`${v>=0?'+':''}${fmt(v,2)}%`;
const money=(v,currency='BRL')=>number(v)===null?'dado não disponível':`${currency==='PTS'?'':currency==='USD'?'US$ ':'R$ '}${fmt(v,currency==='PTS'?0:2)}${currency==='PTS'?' pts':''}`;
const goodLink=url=>typeof url==='string'&&/^https:\/\//.test(url)?url:null;
const observed=(label,value,source,asOf,url)=>({label,value:String(value),source,asOf:asOf||null,url:goodLink(url)});
const MONTHS_RE=/\b(hoje|ontem|agora)\b/;
const clean=q=>String(q||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const STOCK_SYMBOL=/^[A-Z0-9]{4}\d{1,2}$/;
function factsFromMacro(macro){
  if(!macro)return [];
  const rows=[];
  if(number(macro.selic?.value)!==null)rows.push(observed('Selic meta',`${fmt(macro.selic.value)}% a.a.`,macro.source,macro.selic.asOf,'https://dadosabertos.bcb.gov.br/'));
  if(number(macro.ipca?.acc12m)!==null)rows.push(observed('IPCA acumulado (12 meses)',`${fmt(macro.ipca.acc12m)}%`,macro.source,macro.ipca.asOf,'https://dadosabertos.bcb.gov.br/'));
  if(number(macro.fedFunds?.price)!==null)rows.push(observed('Fed Funds (série mensal)',`${fmt(macro.fedFunds.price)}%`,macro.fedFunds.source,macro.fedFunds.asOf,macro.fedFunds.sourceUrl));
  if(number(macro.usTreasury10y?.price)!==null)rows.push(observed('Treasury 10 anos',`${fmt(macro.usTreasury10y.price)}%`,macro.usTreasury10y.source,macro.usTreasury10y.asOf,macro.usTreasury10y.sourceUrl));
  return rows;
}
function fxFacts(forex){
  return (forex?.items||[]).filter(item=>['USD/BRL','EUR/BRL'].includes(item.symbol)&&number(item.price)!==null)
    .map(item=>observed(item.symbol,money(item.price),item.source||forex.source,item.asOf,null));
}
const sectorSensitivities={
  Bancos:'Bancos: juros alteram custo de captação, margens financeiras e demanda por crédito; inadimplência e qualidade da carteira também importam.',
  Energia:'Energia elétrica: estrutura de dívida, regulação, contratos e demanda podem mudar resultados; uma Selic alta tende a elevar o custo financeiro.',
  Petróleo:'Petróleo: a receita pode depender do Brent, do câmbio, de custos operacionais e da política comercial; o sentido líquido exige demonstrações.',
  Mineração:'Mineração: demanda chinesa, preço do minério, câmbio e custos logísticos são fatores relevantes, sem efeito numérico predefinido.',
  Varejo:'Varejo: custo do crédito, renda real, demanda do consumidor e capital de giro costumam ser fatores relevantes.',
  Tecnologia:'Tecnologia: contratos, crescimento de receita, concorrência e taxa de desconto podem influenciar valuations.',
  'Papel e celulose':'Papel e celulose: preço da celulose, exportações, dólar, custos e capacidade instalada são fatores relevantes.'
};
const genericSector='A exposição a juros, câmbio e atividade econômica depende da receita, dos custos, do endividamento e do setor. Não há elasticidade estimada neste módulo.';
const noData='Dado não disponível; não foi possível verificar o indicador solicitado nesta consulta.';

/** @returns {{title:string,summary:string,interpretation:string,limitation:string,evidence:object[],news:object[]}} */
export function answerForecastQuestion({data,topic='price',question='',macro=null,forex=null,fundamental=null,news=null,sector=null,hypothesis=''}={}){
  const ready=data?.status==='ready'&&Boolean(data.forecast);
  const f=ready?data.forecast:null,m=ready?data.model:null;
  const currency=data?.currency||'BRL';
  const base=ready?money(f.basePrice,currency):'dado não disponível';
  const target=ready?data.effectiveTargetDate:'data não disponível';
  const band=ready?`${money(f.low,currency)} a ${money(f.high,currency)}`:noData;
  const start=ready?`${money(f.central,currency)} em ${target}, com faixa ilustrativa ${band}`:'A simulação não está disponível com segurança para esse ativo e data.';
  const showPrice=['price','risk','technical','confidence','method','advice','commodity'].includes(topic);
  const evidence=ready&&showPrice?[observed('Último fechamento',base,data.source,data.asOf,data.sourceUrl)]:[];
  const context=(key)=>{const rows=key==='macro'?factsFromMacro(macro):key==='fx'?fxFacts(forex):[];evidence.push(...rows);return rows.length>0;};
  let title='Previsão de preços',summary=start,interpretation='A faixa foi calculada a partir das oscilações observadas, sem prever decisões econômicas futuras.',limitation='A simulação não é um preço-alvo nem uma garantia de retorno.';
  let headlines=[];
  switch(topic){
    case 'price':
      title='Cenários de preço';
      if(ready){interpretation=`O cenário central representa ${pct(f.changes.central)} desde o fechamento observado. O cenário inferior representa ${pct(f.changes.low)} e o superior ${pct(f.changes.high)}. São quantis simulados, não metas de mercado.`;}
      break;
    case 'risk':
    case 'technical':
      title=topic==='risk'?'Riscos e volatilidade':'Histórico e análise técnica';
      summary=ready?`Volatilidade histórica anualizada: ${fmt(m.volatilityAnnualPct)}%; maior queda de pico para vale na amostra: ${pct(m.maxHistoricalDrawdownPct)}.`:noData;
      interpretation=ready?`Nos últimos 90 registros, a variação observada foi ${pct(m.last90ObservedChangePct)}. A faixa inferior da simulação é ${money(f.low,currency)}, mas perdas maiores podem ocorrer. São medidas da amostra, não estimativas de perda máxima futura.`:noData;
      limitation='Amostra limitada a aproximadamente um ano. Indicadores como RSI e MACD são calculados no Radar, mas não entram na projeção; liquidez, eventos corporativos e rupturas podem distorcer medidas.';
      break;
    case 'confidence':
      title='Confiança e qualidade';
      summary=ready?`Foram usadas ${m.sampleSize} observações e ${m.simulations} trajetórias simuladas. A amostra termina em ${data.asOf}.`:noData;
      interpretation=ready?`A frequência de trajetórias abaixo do preço inicial foi ${fmt(m.simulatedBelowStartPct,1)}% DENTRO do modelo. Isso não é a probabilidade real de perda, nem a chance de a previsão estar correta.`:noData;
      limitation='Não existe validação fora da amostra, calibração probabilística, bandas com cobertura garantida ou medição de acurácia de previsões nesta versão.';
      break;
    case 'method':
      title='Como o modelo funciona';
      summary=ready?`Reamostragem em blocos de cinco pregões, usando ${m.sampleSize} observações reais. ${m.simulations} trajetórias foram calculadas.`:'Sem histórico suficiente, o modelo se recusa a gerar valores.';
      interpretation='P10 e P90 são percentis das trajetórias simuladas. A média histórica foi amortecida. A linha central corresponde ao percentil 50 das trajetórias; ela não corresponde ao valor justo da ação.';
      limitation='Sem calibração estatística para cobertura, sem análise causal e sem feriados de bolsa no calendário estimado. Para modelar notícias e balanços seria necessário um modelo separado e validado.';
      break;
    case 'macro':
    case 'inflation':
    case 'international':{
      title=topic==='inflation'?'Inflação e poder de compra':topic==='international'?'Juros internacionais e economia':'Juros, Selic e mercado';
      const available=context('macro');
      summary=available?'Referências oficiais disponíveis abaixo. São observações publicadas, não taxas futuras previstas.':noData;
      interpretation=topic==='inflation'?'Uma inflação mais alta pode corroer retornos reais e pressionar custos. O impacto sobre cada empresa depende de poder de repasse, receita, dívida e demanda.':topic==='international'?'Mudanças no Fed e nos rendimentos de Treasuries podem alterar custo global de capital e fluxo de recursos para emergentes; isso não determina a direção do Ibovespa.':'Juros mais altos podem elevar o custo de capital e mudar o valor presente dos fluxos de caixa. Bancos, consumo, energia e empresas endividadas reagem de maneiras distintas.';
      if(sector)interpretation+=` ${sectorSensitivities[sector]||genericSector}`;
      limitation='Selic, IPCA e séries dos EUA não entram numericamente no bootstrap de preços. Os dados têm frequências de publicação diferentes; não é possível atribuir movimentos do mercado apenas a eles.';
      break;
    }
    case 'exchange':{
      title='Câmbio e exposição internacional';
      const found=context('fx');
      summary=found?'Últimas referências de câmbio disponíveis, separadas da simulação de preço.':noData;
      interpretation=`Uma alta do dólar pode beneficiar algumas exportadoras e pressionar importadoras ou empresas com dívidas em moeda estrangeira. ${sectorSensitivities[sector]||genericSector}`;
      limitation='Não há previsão causal do dólar nem exposição cambial auditada de cada companhia nesta resposta. A API de câmbio pode usar horários e metodologias diferentes da B3.';
      break;
    }
    case 'commodity':
      title='Commodities e empresas';
      summary=ready?`Cenário de preço de ${data.symbol}: ${start}.`:'Preço de commodity: dado não disponível nesta consulta.';
      interpretation=`Preço internacional de commodities, câmbio, demanda global e custos podem influenciar margens. ${sectorSensitivities[sector]||genericSector}`;
      limitation='O simulador não calcula sensibilidade específica ao Brent, minério ou ouro. O FRED, quando configurado, fornece observações históricas, não cotações intradiárias.';
      break;
    case 'fundamentals':{
      title='Fundamentos e valuation';
      const metrics=fundamental?.metrics||{};
      const entries=Object.entries(metrics).filter(([,value])=>number(value)!==null).slice(0,5);
      for(const [key,value] of entries){
        const obs=fundamental?.observations?.[key];
        evidence.push(observed(key,fmt(value),obs?.source||'Fonte fundamentalista não identificada',obs?.publishedAt||obs?.asOf,obs?.sourceUrl));
      }
      summary=entries.length?`Há ${entries.length} indicador(es) disponíveis nesta consulta, listados abaixo. Dados isolados não justificam declarar uma ação barata.`:noData;
      interpretation='Para avaliar preço, compare múltiplos com histórico e pares do mesmo setor, qualidade dos lucros e riscos. Para bancos, P/VP, ROE, inadimplência e Basileia são mais relevantes que dívida líquida/EBITDA.';
      limitation='A aba Previsões não estima valor justo por fluxo de caixa descontado. Indicadores sem data/publicação auditável são informativos e não bastam para gerar recomendação. Consulte Radar Fundamentalista.';
      break;
    }
    case 'news':{
      title='Notícias, eventos e causalidade';
      const q=clean(question);
      const items=(news?.items||[]).filter(item=>item.title&&item.url).slice(0,4);
      headlines=items.map(item=>({title:item.title,source:item.source||news.source||'Notícias',publishedAt:item.publishedAt||null,url:goodLink(item.url)}));
      summary=headlines.length?`${headlines.length} manchete(s) recentes da cobertura econômica geral para leitura e verificação.`:noData;
      interpretation=MONTHS_RE.test(q)||/por que|porque|motivo/.test(q)?'Não foi determinada a causa da oscilação. Coincidência de data entre uma manchete e um preço não demonstra causalidade.':'Eventos políticos, resultados corporativos e crises podem alterar expectativas, mas não há coeficiente causal validado nesta simulação.';
      limitation='As manchetes são contexto do noticiário e podem não mencionar o ativo. A análise não verifica nem confirma causalidade, sentimento ou veracidade do conteúdo integral. Consulte a publicação original.';
      break;
    }
    case 'fixedIncome':
      title='Bolsa versus renda fixa';
      context('macro');
      summary='Renda fixa e ações têm liquidez, risco, impostos e objetivos diferentes. Não existe um vencedor universal.';
      interpretation='Compare o valor líquido após IR/IOF/taxas no módulo Renda Fixa com a possibilidade de ganhos e perdas em ações. A Selic é referência macro, não é necessariamente a taxa contratada de um CDB.';
      limitation='Esta pergunta não calcula retornos líquidos comparáveis nem uma alocação recomendada. Use o simulador de Renda Fixa com a taxa e o prazo do produto real.';
      break;
    case 'portfolio':
      title='Carteira e diversificação';
      summary='Uma previsão isolada não é suficiente para definir percentuais de alocação.';
      interpretation='Para pensar em carteira, considere reserva de emergência, prazo, concentração por empresa/setor, correlação entre ativos e capacidade de suportar perdas. O módulo Meu plano financeiro ajuda a organizar essas premissas.';
      limitation='Não foram examinadas sua carteira completa, suas necessidades de liquidez ou sua situação financeira. Nenhuma porcentagem de compra é calculada nesta resposta.';
      break;
    case 'comparison':
      title='Comparação de investimentos';
      summary='Para comparar alternativas, é preciso alinhar prazo, risco, custos, indexador e a data dos dados.';
      interpretation='Uma projeção de uma ação não pode ser comparada diretamente com o retorno contratual de um título pós-fixado: rendimento líquido, risco de mercado e liquidez diferem. O aplicativo permite analisar ativos individualmente e simular renda fixa.';
      limitation='Não foi executado cálculo de retorno relativo entre dois ativos nem backtesting comparativo nesta consulta.';
      break;
    case 'advice':
      title='Decisão de investimento';
      summary='A simulação não fornece sinal suficiente para COMPRAR ou VENDER.';
      interpretation='Confira fundamentos e valuation do setor, situação financeira, risco de concentração, liquidez e horizonte. Um preço abaixo da faixa central não significa automaticamente desconto ou oportunidade.';
      limitation='Não há aconselhamento personalizado, suitability formal ou garantia de desempenho. O Radar Fundamentalista pode continuar inconclusivo quando faltarem evidências.';
      break;
    default:
      title='Assunto não identificado';
      summary='Não consegui reconhecer com segurança a pergunta. Escolha um dos assuntos do catálogo ou pergunte sobre preço, riscos, Selic, dólar, notícias, fundamentos ou método.';
      interpretation='Não vou inventar uma resposta a uma pergunta que o interpretador não compreendeu.';
      limitation='O assistente funciona por regras e fontes estruturadas; não é uma IA conversacional geral.';
  }
  const h=Number(hypothesis);
  if(ready&&String(hypothesis).trim()&&Number.isFinite(h)&&h>0){
    const relative=100*(h/f.basePrice-1);
    interpretation+=` A hipótese manual de ${money(h,currency)} representa ${pct(relative)} desde o último fechamento e está ${h<f.low?'abaixo':h>f.high?'acima':'dentro'} da faixa simulada. Isso não valida o preço informado.`;
  }
  return {title,summary,interpretation,limitation,evidence,headlines,modelAvailable:ready};
}
