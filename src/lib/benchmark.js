import {when} from './format';

const dayOptions = {year:'numeric', month:'2-digit', day:'2-digit'};

function bySession(points) {
  return new Map(points.map(point => [when(point.time, dayOptions), point]));
}

export function compareWithIbovespa(asset, benchmark, intraday) {
  const key = point => intraday ? point.time : when(point.time, dayOptions);
  const assetByKey = intraday ? new Map(asset.map(point => [point.time, point])) : bySession(asset);
  const benchmarkByKey = intraday ? new Map(benchmark.map(point => [point.time, point])) : bySession(benchmark);
  const matched = [...assetByKey.values()].flatMap(point => {
    const reference = benchmarkByKey.get(key(point));
    return reference ? [{time:point.time, asset:point.close, benchmark:reference.close}] : [];
  });
  if (matched.length < 2) return [];
  const first = matched[0];
  return matched.map(point => ({
    time:point.time,
    asset:100 * point.asset / first.asset,
    benchmark:100 * point.benchmark / first.benchmark,
  }));
}

