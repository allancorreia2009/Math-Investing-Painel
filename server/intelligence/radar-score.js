const min = (key, good, bad, label) => ({key, good, bad, label, direction:1});
const max = (key, good, bad, label) => ({key, good, bad, label, direction:-1});
const weight = (label, percent, rules) => ({label, percent, rules});
export const RADAR_RULES = {
  valuation:weight('Valuation',30,[
    max('peVsSector',0.8,1.25,'P/L vs. setor'), max('peVsHistory',0.8,1.25,'P/L vs. histórico'),
    max('pb',1.5,4,'P/VP'), max('evEbitda',6,12,'EV/EBITDA'), max('peg',1,2,'PEG'),
    min('yield',5,1,'Dividend yield (%)'), min('fairMargin',25,-15,'Margem sobre valor justo (%)')]),
  quality:weight('Qualidade',25,[
    min('roe',18,7,'ROE (%)'), min('roic',14,5,'ROIC (%)'),
    min('netMargin',15,4,'Margem líquida (%)'), min('ebitdaMargin',20,8,'Margem EBITDA (%)'),
    min('revenueCagr',10,0,'Crescimento da receita em 5 anos (%)'),
    min('earningsCagr',10,0,'Crescimento do lucro em 5 anos (%)'),
    max('lossYears',0,2,'Exercícios com prejuízo')]),
  health:weight('Saúde financeira',20,[
    max('netDebtEbitda',2,4,'Dívida líquida/EBITDA'),
    min('currentRatio',1.5,1,'Liquidez corrente'), min('interestCoverage',4,1.5,'Cobertura de juros'),
    min('positiveFcfYears',4,1,'Anos com FCL positivo')]),
  dividends:weight('Dividendos',15,[
    min('yield',5,1,'Dividend yield (%)'), min('dividendYears',5,1,'Anos com proventos'),
    min('payout',0,0,'Payout (%)')]),
  momentum:weight('Momento e risco',10,[
    max('distanceHigh',12,35,'Distância à máxima (%)'), min('maDistance',5,-5,'Preço sobre MM200 (%)'),
    max('volatility',25,55,'Volatilidade anualizada (%)'),
    min('dailyTurnover',10_000_000,1_000_000,'Liquidez diária (R$)')]),
};
const financial = [min('roe',18,7,'ROE (%)'), min('basel',15,11,'Basileia (%)'),
  max('npl',3,6,'Inadimplência (%)'), max('efficiency',45,65,'Eficiência (%)')];
const insurance = [min('roe',18,7,'ROE (%)'), max('combinedRatio',95,105,'Índice combinado (%)'),
  min('solvency',1.5,1,'Cobertura do capital requerido')];
const sectors = {
  Bancos:{health:financial}, Seguros:{health:insurance},
  Energia:{weights:{valuation:25,dividends:20}}, Saneamento:{weights:{valuation:25,dividends:20}},
  FIIs:{weights:{valuation:25,dividends:20}},
};
const numeric = n => typeof n === 'number' && Number.isFinite(n);
const positive = new Set(['pb','evEbitda','peg','peVsSector','peVsHistory']);
function rate(rule, value) {
  if (!numeric(value) || (positive.has(rule.key) && value <= 0)) return null;
  if (rule.key === 'payout') return value >= 25 && value <= 75 ? 100 : value >= 0 && value <= 100 ? 50 : 0;
  if (rule.direction * value >= rule.direction * rule.good) return 100;
  return rule.direction * value <= rule.direction * rule.bad ? 0 : 50;
}

export function scoreRadar({sector, values, quoteUsable = false, accountingUsable = false}) {
  const profile = sectors[sector] || {};
  const commodities = ['Petróleo','Mineração','Siderurgia'].includes(sector);
  const pillars = Object.entries(RADAR_RULES).map(([key, config]) => {
    let rules = profile[key] || config.rules;
    if (key === 'valuation' && profile.health) rules = rules.filter(rule => rule.key !== 'evEbitda');
    if (key === 'valuation' && commodities) {
      rules = rules.filter(rule => rule.key !== 'peVsHistory').concat(max('cyclePe',8,15,'P/L sobre lucro médio de 5 anos'));
    }
    const percent = profile.weights?.[key] ?? config.percent;
    const indicators = rules.map(rule => ({...rule, value:values[rule.key] ?? null, rating:rate(rule, values[rule.key])}));
    const available = indicators.filter(row => row.rating !== null);
    const minimum = Math.ceil(rules.length / 2);
    const score = available.length >= minimum
      ? Math.round(available.reduce((sum, row) => sum + row.rating, 0) / available.length) : null;
    return {key,label:config.label,percent,score,indicators,available:available.length,minimum};
  });
  const blockers = [];
  const severe = (values.lossYears ?? 0) >= 3 || (!profile.health && (values.netDebtEbitda ?? 0) >= 6)
    || (numeric(values.dailyTurnover) && values.dailyTurnover < 1_000_000);
  if ((values.lossYears ?? 0) >= 2) blockers.push('Prejuízo recorrente');
  if (!profile.health && (values.netDebtEbitda ?? 0) >= 4) blockers.push('Endividamento elevado');
  if (numeric(values.dailyTurnover) && values.dailyTurnover < 2_000_000) blockers.push('Baixa liquidez');
  const requiredSectorKeys = profile.health?.map(rule=>rule.key) || (commodities ? ['cyclePe'] : []);
  const sectorIndicators = pillars.flatMap(pillar=>pillar.indicators)
    .filter(row=>requiredSectorKeys.includes(row.key) && row.rating===null)
    .map(row=>row.key);
  const requirements = {
    quoteUsable:Boolean(quoteUsable),
    accountingUsable:Boolean(accountingUsable),
    sectorIndicators:[...new Set(sectorIndicators)],
    pillars:pillars.map(pillar=>({key:pillar.key,label:pillar.label,available:pillar.available,
      minimum:pillar.minimum,missing:pillar.indicators.filter(row=>row.rating===null).map(({key,label})=>({key,label}))})),
  };
  const sufficient = quoteUsable && accountingUsable && pillars.every(p => p.score !== null)
    && (!profile.health || profile.health.every(rule => rate(rule, values[rule.key]) !== null))
    && (!commodities || numeric(values.cyclePe));
  const score = sufficient ? Math.round(pillars.reduce((sum,p) => sum + p.score * p.percent, 0) / 100) : null;
  const verdict = score === null ? 'SEM DADOS' : (severe || score < 45) ? 'EVITAR'
    : score >= 75 && !blockers.length ? 'COMPRA' : 'NEUTRO';
  const missing = !quoteUsable ? 'Cotação recente indisponível.'
    : !accountingUsable ? 'Demonstração anual verificável indisponível.'
    : pillars.find(p => p.score === null) ? `Dados insuficientes em ${pillars.find(p => p.score === null).label.toLowerCase()}.`
    : 'Dados setoriais insuficientes.';
  const factors = pillars.flatMap(p => p.indicators.filter(row => row.rating !== null)
    .map(row => ({...row, impact:(row.rating - 50) * p.percent / p.indicators.filter(i=>i.rating !== null).length})))
    .sort((a,b) => Math.abs(b.impact) - Math.abs(a.impact));
  const distinct=[...new Set(factors.map(row=>row.key))].map(key=>factors.find(row=>row.key===key));
  return {score,verdict,pillars,requirements,factors:distinct.slice(0,3),
    missing:score === null ? missing : null,
    risk:blockers[0] || (commodities ? 'P/L baixo pode refletir pico do ciclo.' : null)};
}
