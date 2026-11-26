// Logos de empresas fornecidas pelo payload oficial da brapi.
// Sem construir endpoints de imagens e sem aceitar protocolos inseguros.
export function normalizeBrapiLogo(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'brapi.dev' && !host.endsWith('.brapi.dev')) return null;
    return parsed.href;
  } catch { return null; }
}

export function logoFallback(symbol) {
  const value=String(symbol||'').toUpperCase().replace(/[^A-Z]/g,'');
  return (value.startsWith('BVSP')?'IB':value.slice(0,2)) || 'MI';
}
