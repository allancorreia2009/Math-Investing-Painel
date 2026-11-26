// Triagem educacional de fundamentos com indicadores efetivamente recebidos.
// NÃO estima valor justo, não supõe dados ausentes e não substitui sinal CVM auditado.
const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const banks = sector => /banco|bancos|bank/i.test(String(sector || ''));
const fmt = (value, unit = '') => `${Number(value).toLocaleString('pt-BR', {maximumFractionDigits: 2})}${unit}`;

export function assessPreliminary({symbol, sector, quote, metrics = {}, observations = {}} = {}) {
  const isBank = banks(sector) || /^(?:BBAS3|ITUB4|BBDC4|SANB11|BPAC11)$/.test(symbol || '');
  const positives = [], risks = [], neutral = [], missing = [];
  const considered = [];
  let score = 0;
  const available = key => finite(metrics[key]) !== null && Boolean(observations[key]?.source);
  const val = key => finite(metrics[key]);
  function measure(key, weight, result, message) {
    if (!available(key)) return;
    considered.push(key);
    if (result > 0) {score += weight; positives.push(message);}
    else if (result < 0) {score -= weight; risks.push(message);}
    else neutral.push(message);
  }
  const pe = val('pe'), pb = val('pb'), roe = val('roe');
  const fcf = val('freeCashflow');
  const yieldValue = val('dividendYield');
  if (pe !== null && available('pe')) {
    if (pe <= 0) measure('pe', 2, -1, `P/L ${fmt(pe)}: lucro negativo ou múltiplo sem interpretação usual.`);
    else if (pe < 8) measure('pe', 2, 1, `P/L ${fmt(pe)}: múltiplo baixo na regra de triagem; pode refletir riscos ou ciclo de lucros.`);
    else if (pe <= 13) measure('pe', 1, 1, `P/L ${fmt(pe)}: múltiplo moderado na regra de triagem.`);
    else if (pe > 25) measure('pe', 2, -1, `P/L ${fmt(pe)}: múltiplo elevado na regra de triagem.`);
    else measure('pe', 1, 0, `P/L ${fmt(pe)}: isoladamente não indica desconto.`);
  } else missing.push('P/L atual');
  if (isBank) {
    if (pb !== null && available('pb')) {
      if (pb <= 0) measure('pb', 2, -1, `P/VP ${fmt(pb)}: relação não interpretável como desconto normal.`);
      else if (pb < 1) measure('pb', 1, 1, `P/VP ${fmt(pb)}: abaixo do patrimônio contábil, sem garantia de barganha.`);
      else if (pb > 2) measure('pb', 1, -1, `P/VP ${fmt(pb)}: prêmio sobre patrimônio que precisa de justificativa.`);
      else measure('pb', 1, 0, `P/VP ${fmt(pb)}: exige comparáveis bancários.`);
    } else missing.push('P/VP do banco');
  }
  if (roe !== null && available('roe')) {
    if (roe < 0) measure('roe', 2, -1, `ROE ${fmt(roe, '%')}: retorno negativo sobre o patrimônio.`);
    else if (roe >= 15) measure('roe', 2, 1, `ROE ${fmt(roe, '%')}: rentabilidade patrimonial elevada no período informado.`);
    else if (roe < 8) measure('roe', 1, -1, `ROE ${fmt(roe, '%')}: retorno patrimonial baixo.`);
    else measure('roe', 1, 0, `ROE ${fmt(roe, '%')}: retorno intermediário.`);
  } else missing.push('ROE');
  if (isBank) {
    // Para bancos, indicadores específicos de risco são indispensáveis à conclusão favorável.
    if (available('basel')) {
      const b = val('basel');
      if (b < 11) measure('basel', 2, -1, `Basileia ${fmt(b, '%')}: capitalização merece atenção.`);
      else measure('basel', 1, b >= 13 ? 1 : 0, `Basileia ${fmt(b, '%')}: verificar exigências regulatórias específicas.`);
    } else missing.push('Índice de Basileia');
    if (available('npl')) {
      const n = val('npl');
      measure('npl', 1, n > 5 ? -1 : n <= 3 ? 1 : 0, `Inadimplência ${fmt(n, '%')}: avaliar composição e tendência da carteira.`);
    } else missing.push('Inadimplência (NPL)');
  } else {
    if (available('operatingMargin')) {
      const margin = val('operatingMargin');
      measure('operatingMargin', 1, margin < 0 ? -1 : margin >= 15 ? 1 : 0, `Margem operacional ${fmt(margin, '%')}: ${margin < 0 ? 'resultado operacional negativo' : margin >= 15 ? 'margem positiva relevante' : 'acompanhar setor e tendência'}.`);
    } else missing.push('Margem operacional');
    if (available('freeCashflow')) {
      measure('freeCashflow', 1, fcf < 0 ? -1 : fcf > 0 ? 1 : 0, `Fluxo de caixa livre ${fcf < 0 ? 'negativo' : fcf > 0 ? 'positivo' : 'zerado'} no dado recebido; conferir período e recorrência.`);
    } else missing.push('Fluxo de caixa livre');
    if (available('revenueGrowth')) {
      const growth = val('revenueGrowth');
      measure('revenueGrowth', 1, growth <= -10 ? -1 : growth >= 10 ? 1 : 0, `Crescimento de receita ${fmt(growth, '%')}; conferir período comparável.`);
    }
    if (available('earningsGrowth')) {
      const growth = val('earningsGrowth');
      measure('earningsGrowth', 1, growth <= -20 ? -1 : growth >= 10 ? 1 : 0, `Crescimento de lucro ${fmt(growth, '%')}; lucros cíclicos pedem cautela.`);
    }
  }
  if (available('dividendYield') && yieldValue > 0) neutral.push(`Dividend yield ${fmt(yieldValue, '%')}: rendimento passado, não é promessa de pagamento futuro.`);
  // Não chamar de oportunidade uma análise sem cotação, com pouca informação ou com perdas graves.
  const validPrice = finite(quote?.price) !== null && quote.price > 0;
  if (!validPrice) missing.push('cotação válida');
  if (!quote?.asOf) missing.push('data da cotação');
  const quoteTimestamp = quote?.asOf ? new Date(quote.asOf).getTime() : NaN;
  const ageDays = Number.isFinite(quoteTimestamp) ? (Date.now() - quoteTimestamp) / 86_400_000 : null;
  const staleQuote = ageDays !== null && (ageDays > 10 || ageDays < -1);
  if (staleQuote) missing.push('cotação com data muito antiga ou inconsistente');
  const domains = {
    preco: available('pe') || (isBank && available('pb')),
    rentabilidade: available('roe') || (!isBank && available('operatingMargin')),
    operacao: isBank ? available('basel') && available('npl') : available('freeCashflow')
  };
  const sufficient = validPrice && !staleQuote && Object.values(domains).every(Boolean) && considered.length >= (isBank ? 5 : 3);
  const criticalLoss = (available('roe') && roe < 0) || (available('pe') && pe <= 0) || (!isBank && available('freeCashflow') && fcf < 0 && available('operatingMargin') && val('operatingMargin') < 0);
  let status = 'INSUFICIENTE', label = 'Não dá para avaliar compra', purchase = 'Indefinido — faltam dados essenciais';
  if (sufficient) {
    if (criticalLoss || score <= -2) {
      status = 'CAUTELA'; label = 'Não priorizar compra'; purchase = 'Não parece atrativa nesta triagem';
    } else if (score >= 4 && positives.length >= 2 && risks.length <= 1) {
      status = 'POTENCIAL'; label = 'Vale estudar para compra'; purchase = 'Possível oportunidade, ainda não confirmada';
    } else {
      status = 'ACOMPANHAR'; label = 'Aguardar / acompanhar'; purchase = 'Sem vantagem clara nesta triagem';
    }
  } else if (criticalLoss && validPrice && !staleQuote) {
    // Uma perda observada ainda pode merecer alerta, mas não dispara um sinal de compra.
    status = 'CAUTELA'; label = 'Cautela: fundamentos negativos'; purchase = 'Não priorizar sem investigar os riscos';
  }
  const basis = 'Indicadores fornecidos pelas fontes indicadas, sem pressupor histórico nem média setorial.';
  const limitations = [
    'Não é cálculo de preço justo nem recomendação personalizada.',
    'Sem histórico e pares do setor, múltiplos baixos podem ser armadilhas de valor.',
    'Fundamentos brapi podem não indicar data-base contábil original.'
  ];
  if (isBank) limitations.push('Bancos exigem Basileia e inadimplência para triagem favorável.');
  if (staleQuote) limitations.push('Cotação com mais de 10 dias ou data inconsistente; não classificar oportunidade de compra.');
  if (/petr[oó]leo|minera[cç][aã]o/i.test(String(sector || ''))) limitations.push('Setor cíclico: P/L baixo pode refletir lucros temporariamente elevados.');
  return {status, label, purchase, score: sufficient ? score : null, sufficient, analyzedIndicators: considered,
    positives: positives.slice(0, 5), risks: risks.slice(0, 5), neutral: neutral.slice(0, 4), missing: [...new Set(missing)],
    basis, limitations, confidence: 'baixa', level: 'Triagem preliminar (não auditada)', methodVersion: '1.0'};
}
