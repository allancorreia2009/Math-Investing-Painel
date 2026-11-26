import {BRAZIL_STOCKS} from '../src/lib/market-catalog.js';
import {spawn} from 'node:child_process';
import {strict as assert} from 'node:assert';
import {chromium, devices} from 'playwright';

const origin = 'http://127.0.0.1:39157';
const server = spawn(process.execPath, ['server/index.js'], {
  env:{...process.env, NODE_ENV:'production', PORT:'39157', MONITOR_ENABLED:'false'},
  stdio:'inherit',
});
const marketHistory = (symbol, range) => {
  if (range === '1d' || (range === '3mo' && symbol !== '^BVSP')) {
    const day = range === '1d';
    const start = Date.UTC(2025, 0, 7, 14);
    const series = Array.from({length:day ? 12 : 22}, (_, index) => {
      const close = day ? 20 + index : 50 - index;
      return {time:new Date(start + index * (day ? 300_000 : 86_400_000)).toISOString(),
        open:close-0.1, close, high:close + 0.25, low:close - 0.25, volume:100};
    });
    return {symbol, series, interval:day ? '5m' : '1d', source:'Série de teste', delayed:true};
  }
  const closes = symbol === '^BVSP' ? [100, 105, 110] : [20, 22, 24];
  const start = range === '6mo' ? 5 : 16;
  return {symbol, source:'Série de teste', currency:symbol === '^BVSP' ? 'PTS' : 'BRL',
    series:closes.map((close, index) => ({time:new Date(Date.UTC(2025, 0, start + index, 20)).toISOString(), close}))};
};

let browser;
try {
  let healthy = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    try { if ((await fetch(origin + '/api/health')).ok) { healthy = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert(healthy, 'O site compilado não respondeu');
  browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined});
  for (const [name, options] of [['desktop', {viewport:{width:1440,height:900}}], ['iPhone', devices['iPhone 15']]]) {
    const page = await browser.newPage({...options, serviceWorkers:'block'});
    await page.route('**/*', route=>new URL(route.request().url()).origin===origin
      ? route.continue() : route.abort());
    let failBenchmark = false;
    await page.route('**/api/**', async route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/radar') {
        const offset=Number(url.searchParams.get('offset'));
        const items=BRAZIL_STOCKS.slice(offset,offset+6).map((asset,index)=>({
          ...asset,score:index===0?80:null,verdict:index===0?'COMPRA':'SEM DADOS',factors:[],
          missing:index===0?null:'Dados insuficientes em valuation.',
          preliminary:index===1?{status:'ACOMPANHAR',positives:[],neutral:['Preço intermediário.']}:null
        }));
        return route.fulfill({json:{items,total:BRAZIL_STOCKS.length}});
      }
      if (url.pathname === '/api/history') {
        const symbol = url.searchParams.get('symbol');
        const range = url.searchParams.get('range');
        if (failBenchmark && symbol === '^BVSP') {
          return route.fulfill({status:503, json:{error:'Falha simulada'}});
        }
        return route.fulfill({json:marketHistory(symbol, range)});
      }
      return route.fulfill({status:503, json:{error:'Provedor fora do escopo do teste'}});
    });
    await page.goto(origin,{waitUntil:'domcontentloaded',timeout:45000});
    const chart = page.locator('.chart-holder');
    await page.locator('.ticker-pills').getByRole('button', {name:'PETR4', exact:true}).press('Enter');
    await chart.getByRole('button', {name:'Comparar com Ibovespa'}).press('Enter');
    await chart.getByText(/Base 100 na primeira/).waitFor();
    assert.match(await chart.getByText(/Base 100 na primeira/).innerText(), /PETR4 \+20,00%.*Ibovespa \+10,00%/);
    await chart.getByRole('button', {name:'6M', exact:true}).press('Enter');
    await chart.getByText(/Base 100 na primeira/).waitFor();
    assert.equal(await chart.getByRole('button', {name:'6M', exact:true}).getAttribute('aria-pressed'), 'true');
    failBenchmark = true;
    await chart.getByRole('button', {name:'3M', exact:true}).press('Enter');
    await chart.getByText('Histórico do Ibovespa indisponível.').waitFor();
    await chart.getByText('Variação na série').waitFor();
    const setup = chart.getByRole('region', {name:'Análise de setup'});
    await setup.getByRole('button', {name:/Swing trade/}).press('Enter');
    await setup.getByText('Rompimento de baixa', {exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:/Day trade/i}).count(),0);
    const nav=page.getByRole('button',{name:'Radar de oportunidades',exact:true});
    if(!(await nav.isVisible()))await page.getByRole('button',{name:'Abrir menu'}).press('Enter');
    await nav.press('Enter');
    await page.getByText(new RegExp(BRAZIL_STOCKS.length+' de '+BRAZIL_STOCKS.length+' ações')).waitFor();
    assert.equal(await page.locator('.research-grid article').count(),BRAZIL_STOCKS.length);
    for(const label of ['Favorável à compra','Acompanhar · preliminar','Compra inconclusiva']){
      await page.locator('.research-verdict').filter({hasText:label}).first().waitFor();
    }
    await page.close();
    console.log(name + ' passou');
  }
} finally {
  try { await browser?.close(); } finally { server.kill(); }
}
