import React, {useId, useMemo, useState} from 'react';
import {ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip} from 'recharts';
import {decimal, money, pct, when, finite} from '../lib/format';
import TradePanel from './TradePanel.jsx';
import './market-chart.css';
import {useData} from '../lib/useData';
import {compareWithIbovespa} from '../lib/benchmark';
import {analyzeSeries} from '../../server/intelligence/technical.js';

const ranges = [['1d','1D'], ['5d','5D'], ['1mo','1M'], ['3mo','3M'], ['6mo','6M'], ['1y','1A']];
const dateOptions = {day:'2-digit', month:'short', year:'numeric'};

function prepare(series = []) {
  const unique = new Map();
  for (const point of series) {
    const timestamp = Date.parse(point.time);
    const close = Number(point.close);
    if (Number.isFinite(timestamp) && Number.isFinite(close) && close > 0) {
      unique.set(timestamp, {...point, time:new Date(timestamp).toISOString(), close});
    }
  }
  const ordered = [...unique.values()].sort((a, b) => a.time.localeCompare(b.time));
  const totals = [0];
  let peak = 0;
  let drawdown = 0;
  const points = ordered.map((point, index) => {
    const length = index + 1;
    totals.push(totals[index] + point.close);
    peak = Math.max(peak, point.close);
    drawdown = Math.min(drawdown, (point.close / peak - 1) * 100);
    return {
      ...point,
      previousChange:index > 0 ? (point.close / ordered[index - 1].close - 1) * 100 : null,
      mm20:length >= 20 ? (totals[length] - totals[length - 20]) / 20 : null,
      mm50:length >= 50 ? (totals[length] - totals[length - 50]) / 50 : null,
    };
  });
  const first = points[0]?.close;
  const last = points.at(-1)?.close;
  return {
    points,
    change:points.length >= 2 ? (last / first - 1) * 100 : null,
    drawdown:points.length >= 2 ? drawdown : null,
    rsi:analyzeSeries(points).rsi14,
  };
}

function Tip({active, payload, currency, intraday, normalized}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const options = intraday ? {...dateOptions, hour:'2-digit', minute:'2-digit'} : dateOptions;
  return <div className="chart-tooltip">
    <div className="chart-tooltip-date">{when(point.time, options)}</div>
    {payload.map(({dataKey, name, value}) => finite(value) &&
      <div key={dataKey}>{name} <strong>{normalized ? `${decimal(value, 2)} pontos` : money(value, currency)}</strong></div>
    )}
    {!normalized && finite(point.previousChange) && <div>Em relação ao ponto anterior <strong className={point.previousChange < 0 ? 'negative' : point.previousChange > 0 ? 'positive' : ''}>{pct(point.previousChange)}</strong></div>}
  </div>;
}

export default function MarketChart({data, loading, error, range, setRange, currency = 'BRL', className = '', symbol, refresh}) {
  const fillId = useId().replace(/:/g, '');
  const lineId = `${fillId}-line`;
  const showAverages = true;
  const {points, change, drawdown, rsi} = useMemo(() => prepare(data?.series), [data]);
  const priceCurrency = data?.currency || currency;
  const intraday = points.some((point, index) => index > 0 &&
    point.time.slice(0, 10) === points[index - 1].time.slice(0, 10));
  const [wantComparison, setWantComparison] = useState(false);
  const comparing = wantComparison && symbol !== '^BVSP';
  const benchmark = useData(comparing ? `/api/history?symbol=%5EBVSP&range=${range}` : null, refresh, {resetOnUrlChange:true});
  const comparison = useMemo(() => comparing && benchmark.data
    ? compareWithIbovespa(points, prepare(benchmark.data.series).points, intraday)
    : [], [comparing, benchmark.data, points, intraday]);
  const normalized = comparison.length > 0;
  const lastComparison = comparison.at(-1);
  const stroke = '#8bbba0';
  const directionStops = useMemo(() => points.slice(1).flatMap((point, index) => {
    const color = point.close < points[index].close ? '#f08080' : point.close > points[index].close ? '#78d8a3' : '#aab8ae';
    return [{offset:`${index / (points.length - 1) * 100}%`, color}, {offset:`${(index + 1) / (points.length - 1) * 100}%`, color}];
  }), [points]);
  const metrics = [
    ['Variação na série', pct(change), 'Do primeiro ao último fechamento exibido', change == null || change === 0 ? '' : change < 0 ? 'negative' : 'positive'],
    ['Queda máxima', pct(drawdown, false), 'Maior queda de um pico até um ponto posterior da série', drawdown < 0 ? 'negative' : ''],
    ['IFR (14)', decimal(rsi, 1), 'Indicador de força relativa de 0 a 100, com mínimo de 15 fechamentos', ''],
  ];
  return <div className={`chart-holder ${className}`}>
    <div className="chart-toolbar">
      <div className="chart-caption"><span className="live-line"/> Evolução do preço <span className="muted">· {data?.source || 'Dados de mercado'}</span></div>
      <div className="range-control" aria-label="Período do gráfico">
        {ranges.map(([key, label]) => <button key={key} type="button" aria-pressed={range === key} className={range === key ? 'active' : ''} onClick={() => setRange(key)}>{label}</button>)}
      </div>
    </div>
    {points.length > 0 && <>
      <dl className="chart-metrics">
        {metrics.map(([label, value, description, tone]) => <div key={label} title={description}>
          <dt>{label}</dt><dd className={tone}>{value}</dd>
        </div>)}
      </dl>
      <div className="chart-overlays">
        {symbol && symbol !== '^BVSP' && <button type="button" className="outline-btn small" aria-pressed={comparing} onClick={() => setWantComparison(value => !value)}>Comparar com Ibovespa</button>}
        {!normalized && <div className="chart-legend" aria-label="Variação entre observações"><span><i style={{background:'#78d8a3'}}/>Alta</span><span><i style={{background:'#f08080'}}/>Baixa</span>{points.length >= 20 && <span><i style={{background:'#73b9ff'}}/>MM20</span>}{points.length >= 50 && <span><i style={{background:'#f2bc69'}}/>MM50</span>}</div>}
        {!normalized && showAverages && (points.length >= 20
          ? <span>MM20{points.length >= 50 ? ' · MM50' : ''} · janelas em observações</span>
          : <span>MM20 exige 20 pontos. MM50 exige 50.</span>)}
      </div>
    </>}
    {comparing && points.length > 0 && <p className="chart-benchmark" role="status">
      {normalized ? <>
        Base 100 na primeira observação comum · <strong>{symbol} {pct(lastComparison.asset - 100)}</strong> · <strong>Ibovespa {pct(lastComparison.benchmark - 100)}</strong> · {comparison.length} pontos comparáveis
        {benchmark.data.stale || benchmark.error ? ' · Último histórico disponível do Ibovespa' : ''}
      </> : benchmark.loading ? 'Carregando Ibovespa…' : benchmark.error ? 'Histórico do Ibovespa indisponível.' : 'A comparação exige pelo menos duas observações em comum.'}
    </p>}
    {(data?.warning || data?.stale || (error && points.length > 0)) &&
      <p className="chart-data-warning" role="status">
        {data?.stale || error ? 'Exibindo o último histórico disponível. ' : ''}
        {data?.warning || ''}
      </p>}
    <div className="chart-canvas" aria-busy={loading} aria-label={normalized ? `Gráfico comparativo de ${symbol} com o Ibovespa` : `Gráfico de evolução do preço de ${symbol || "ativo"}`} role="img">
      {loading && !points.length ? <div className="chart-empty"><span className="loader"/>Carregando histórico de mercado...</div>
      : points.length ? <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={normalized ? comparison : points} margin={{left:2, right:12, top:14, bottom:6}}>
          <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={stroke} stopOpacity=".12"/><stop offset="95%" stopColor={stroke} stopOpacity="0"/></linearGradient><linearGradient id={lineId} x1="0" y1="0" x2="1" y2="0">{directionStops.map((stop,index)=><stop key={index} offset={stop.offset} stopColor={stop.color}/>)}</linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#344038" strokeOpacity={0.65} strokeDasharray="2 7"/>
          <XAxis dataKey="time" stroke="var(--muted-2)" tickLine={false} axisLine={false} minTickGap={45} tick={{fontSize:11}} tickFormatter={value => intraday && range === '1d' ? when(value) : when(value, {day:'2-digit', month:'short'})} dy={8}/>
          <YAxis width={58} tickLine={false} axisLine={false} stroke="var(--muted-2)" tick={{fontSize:11}} domain={([min,max]) => {const pad = (max - min) * 0.08 || Math.abs(max || 1) * 0.02; return [Math.max(0, min - pad), max + pad]}} tickCount={5} tickFormatter={value => decimal(value, Math.abs(value) >= 1000 ? 0 : 2)}/>
          <Tooltip cursor={{stroke:"#94a99b",strokeWidth:1,strokeDasharray:"4 4"}} content={<Tip currency={priceCurrency} intraday={intraday} normalized={normalized}/>}/>
          {normalized ? <>
            <Line dataKey="asset" name={symbol} stroke="#6FE3B6" strokeWidth={2.5} dot={false} isAnimationActive={false}/>
            <Line dataKey="benchmark" name="Ibovespa" stroke="#f2bc69" strokeWidth={2} strokeDasharray="5 3" dot={false} isAnimationActive={false}/>
          </> : <Area type="linear" dataKey="close" name="Fechamento" stroke={points.length > 1 ? `url(#${lineId})` : stroke} strokeWidth={2.5} fill={`url(#${fillId})`} isAnimationActive={false} activeDot={{r:5,stroke:"#111a15",strokeWidth:2}} dot={points.length === 1}/>}
          {!normalized && showAverages && points.length >= 20 && <Line dataKey="mm20" name="MM20" stroke="#73b9ff" strokeWidth={1.7} dot={points.length === 20} isAnimationActive={false}/>}
          {!normalized && showAverages && points.length >= 50 && <Line dataKey="mm50" name="MM50" stroke="#f2bc69" strokeWidth={1.7} dot={points.length === 50} isAnimationActive={false}/>}
        </ComposedChart>
      </ResponsiveContainer> : <div className="chart-empty" role="status"><strong>Histórico indisponível</strong><p>{error || 'A fonte não retornou pontos para esse período.'}</p><small>Tente outro período ou atualize mais tarde.</small></div>}
    </div>
    <TradePanel points={points} data={data} range={range} setRange={setRange} currency={priceCurrency} error={error} loading={loading}/>
    {points.length > 0 && <div className="chart-footnote">
      {when(points[0].time, dateOptions)} a {when(points.at(-1).time, dateOptions)} <span>·</span> {points.length} {points.length === 1 ? 'observação' : 'observações'}{data?.delayed ? ' · Dados sujeitos a atraso' : ''}
    </div>}
  </div>;
}
