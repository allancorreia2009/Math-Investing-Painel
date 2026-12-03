const MAX_QUOTE_AGE_MS = 24 * 60 * 60 * 1000;

export function evaluatePriceAlerts(rules, quotes, holdings, now = Date.now()) {
  const bySymbol = new Map(quotes.map(quote => [quote.symbol, quote]));
  return rules.map(rule => {
    if (rule.hit || (rule.direction === 'above' && !holdings.has(rule.symbol))) return rule;
    const quote = bySymbol.get(rule.symbol);
    const observed = Date.parse(quote?.asOf);
    if (!Number.isFinite(observed) || observed > now || now - observed > MAX_QUOTE_AGE_MS ||
        !Number.isFinite(quote.price) || quote.price <= 0 || quote.stale) return rule;
    const crossed = rule.direction === 'below' ? quote.price <= rule.target : quote.price >= rule.target;
    return crossed ? {...rule, hit: {price: quote.price, asOf: quote.asOf, source: quote.source}} : rule;
  });
}
