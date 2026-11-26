import {sessionCandles} from '../src/lib/day-candles.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {tradeSetup} from '../src/lib/trade-setup.js';

const time = Date.parse('2025-07-10T14:00:00Z');
const bars = (size, step, price) => Array.from({length:size}, (_, i) => ({
  time:new Date(time + i * step).toISOString(),
  close:price(i), high:price(i) + 0.25, low:price(i) - 0.25,
  volume:i === size - 1 ? 200 : 100,
}));

test('day trade ignora candle em formação e exige série de 5 minutos', () => {
  const step = 300_000;
  const prices = bars(12, step, i => i === 11 ? 15 : 30 + i);
  const now = time + 11 * step;
  assert.match(tradeSetup(prices, 'day', '1d', now).reason, /5 minutos/);
  const result = tradeSetup(prices, 'day', '5m', now);
  assert.equal(result.trend, 'Alta');
  assert.equal(result.setup, 'Rompimento de alta');
  assert.equal(result.asOf, prices[10].time);
  assert.equal(result.volumeRatio, 1);
});

test('swing usa faixa anterior e identifica rompimento de baixa', () => {
  const step = 86_400_000;
  const prices = bars(21, step, i => 60 - i);
  const result = tradeSetup(prices, 'swing', '1d', time + 23 * step);
  assert.equal(result.trend, 'Baixa');
  assert.equal(result.setup, 'Rompimento de baixa');
  assert.equal(result.support, 40.75);
  assert.equal(result.volumeRatio, 2);
});

test('histórico curto ou sem OHLC informa a limitação', () => {
  const step = 86_400_000;
  const prices = bars(21, step, () => 50);
  const now = time + 23 * step;
  assert.match(tradeSetup(prices.slice(1), 'swing', '1d', now).reason, /20\/21/);
  prices[0].low = null;
  const result = tradeSetup(prices, 'swing', '1d', now);
  assert.equal(result.trend, 'Lateral');
  assert.equal(result.setup, 'Níveis indisponíveis');
  assert.equal(result.support, null);
});

test('candles do gráfico exigem OHLC válido e isolam a sessão mais recente',()=>{
  const start=Date.parse('2025-07-10T14:00:00Z');
  const point=(offset,open=20)=>({time:new Date(start+offset).toISOString(),open,high:22,low:19,close:21,volume:18});
  const session=sessionCandles([point(86_400_000),point(0),point(86_700_000,25),point(87_000_000)]);
  assert.equal(session.length,2);
  assert.deepEqual(session[0].priceRange,[19,22]);
});

test('setup de rejeição só usa o candle fechado e o extremo da faixa anterior',()=>{
  const start=Date.parse('2025-07-10T14:00:00Z');
  const candles=Array.from({length:11},(_,i)=>({time:new Date(start+i*300_000).toISOString(),
    low:19,high:i===10?23:22,close:21,volume:20}));
  const result=tradeSetup(candles,'day','5m',start+11*300_000);
  assert.equal(result.setup,'Rejeição da resistência');
  assert.equal(result.level,null);
});
