import {sma} from '../../server/intelligence/technical.js';

const sessionDate = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit'});

export function tradeSetup(points, mode, interval, now = Date.now()) {
  const day = mode === 'day';
  const minutes = 5 * 60_000;
  const today = sessionDate.format(now);
  const latest = points.at(-1);
  if (!latest) return {reason:'Aguardando histórico do ativo.'};
  const session = sessionDate.format(new Date(latest.time));
  if (day && (interval !== '5m' || !points.some((point, index) =>
    index > 0 && Date.parse(point.time) - Date.parse(points[index - 1].time) === minutes))) {
    return {reason:'O provedor não retornou uma série de 5 minutos verificável.'};
  }
  if (!day && interval !== '1d') return {reason:'Este modo precisa de candles diários.'};

  const bars = points.filter(point => {
    const timestamp = Date.parse(point.time);
    const date = sessionDate.format(timestamp);
    return day ? date === session && timestamp + minutes <= now
      : timestamp <= now && date !== today;
  });
  const last = bars.at(-1);
  const window = day ? 10 : 20;
  if (bars.length < window + 1) {
    return {reason:`Histórico insuficiente: ${bars.length}/${window + 1} candles fechados.`};
  }

  const previous = bars.slice(-window - 1, -1);
  const validLevels = previous.every(point =>
    Number.isFinite(point.low) && Number.isFinite(point.high) &&
    point.low > 0 && point.high >= point.low);
  const support = validLevels ? Math.min(...previous.map(point => point.low)) : null;
  const resistance = validLevels ? Math.max(...previous.map(point => point.high)) : null;
  const closes = bars.map(point => point.close);
  const average = sma(closes, window);
  const priorAverage = sma(closes.slice(0, -1), window);
  const trend = last.close > average && average > priorAverage ? 'Alta'
    : last.close < average && average < priorAverage ? 'Baixa' : 'Lateral';
  const breachedResistance = day && Number.isFinite(last.high) && last.high>resistance;
  const breachedSupport = day && Number.isFinite(last.low) && last.low<support;
  const setup = !validLevels ? 'Níveis indisponíveis'
    : last.close > resistance ? 'Rompimento de alta'
        : last.close < support ? 'Rompimento de baixa'
    : breachedResistance && breachedSupport ? 'Teste dos dois níveis'
    : breachedResistance ? 'Rejeição da resistência'
    : breachedSupport ? 'Rejeição do suporte' : 'Dentro da faixa';
  const volumes = previous.map(point => point.volume);
  const typicalVolume = volumes.every(value => Number.isFinite(value) && value > 0)
    ? volumes.reduce((sum, value) => sum + value, 0) / window : null;
  const volumeRatio = typicalVolume && Number.isFinite(last.volume) && last.volume > 0
    ? last.volume / typicalVolume : null;
  const level=setup==='Rompimento de alta'?resistance:setup==='Rompimento de baixa'?support:null;
  return {trend, setup, support, resistance, volumeRatio, level, close:last.close, asOf:last.time, window,
    priorSession:day && session !== today};
}
