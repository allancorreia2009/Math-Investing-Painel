// A API aceita até 12 símbolos por chamada; falhas isoladas não ocultam os demais lotes.
export async function fetchPortfolioQuotes(symbols, get, signal) {
  const unique = [...new Set(symbols)];
  const batches = [];
  for (let i = 0; i < unique.length; i += 12) batches.push(unique.slice(i, i + 12));
  const results = await Promise.allSettled(batches.map(batch =>
    get(`/api/quotes?symbols=${encodeURIComponent(batch.join(','))}`, signal)
  ));
  if (signal?.aborted) throw new DOMException('Consulta cancelada', 'AbortError');
  const items = results.flatMap(result => result.status === 'fulfilled' ? result.value.items || [] : []);
  const failed = results.filter(result => result.status === 'rejected').length;
  return {items, failedBatches:failed, totalBatches:batches.length};
}
