import React from 'react';
import {decimal, money, when} from '../lib/format';
import {tradeSetup} from '../lib/trade-setup';

export default function TradePanel({points, data, range, currency, error, loading}) {
  const swing = ['1mo','3mo','6mo','1y'].includes(range);
  const analysis = swing ? tradeSetup(points, 'swing', data?.interval) : null;
  return <section className="trade-panel" aria-label="Análise de setup">
    <div className="chart-overlays">
      <span className="trade-heading">Swing trade · diário</span>
    </div>
    {analysis?.trend ? <>
      <dl className="chart-metrics">
        <div><dt>Tendência</dt><dd>{analysis.trend}</dd></div>
        <div><dt>Setup</dt><dd>{analysis.setup}</dd></div>
        <div><dt>Volume relativo</dt><dd>{analysis.volumeRatio === null ? '—' : `${decimal(analysis.volumeRatio, 1)}×`}</dd></div>
      </dl>
      <p className="chart-benchmark">Suporte <strong>{money(analysis.support, currency)}</strong> · Resistência <strong>{money(analysis.resistance, currency)}</strong> · {analysis.window} candles anteriores</p>
      <p className="chart-benchmark">Candle analisado: {when(analysis.asOf, {day:'2-digit',month:'short',year:'numeric'})}{analysis.priorSession ? ' · Sessão anterior' : ''}{data?.stale || error ? ' · Dados em cache' : data?.delayed ? ' · Dados sujeitos a atraso' : ''}</p>
    </> : <p className="chart-benchmark" role="status">{loading ? 'Carregando dados para o setup…' : error ? 'Histórico indisponível para este setup.' : analysis?.reason || 'Selecione um período de pelo menos um mês para analisar o setup.'}</p>}
  </section>;
}
