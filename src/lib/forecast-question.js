// Interpretação limitada e determinística. Nunca alegar compreensão geral ou IA externa.
import {BRAZIL_STOCKS} from './market-catalog.js';
export const FORECAST_ASSETS = [
  {symbol:'^BVSP',label:'Ibovespa · IBOV',currency:'PTS'},
  ...BRAZIL_STOCKS.map(item=>({symbol:item.symbol,label:`${item.symbol} · ${item.name}`,currency:'BRL'})),
  {symbol:'^GSPC',label:'S&P 500 · FRED',currency:'PTS'},
  {symbol:'^IXIC',label:'Nasdaq · FRED',currency:'PTS'},
  {symbol:'^DJI',label:'Dow Jones · FRED',currency:'PTS'},
  {symbol:'^VIX',label:'VIX · FRED',currency:'PTS'},
  {symbol:'BZ=F',label:'Brent spot · FRED',currency:'USD'},
  {symbol:'USD-BRL',label:'Dólar / real',currency:'BRL'},
  {symbol:'EUR-BRL',label:'Euro / real',currency:'BRL'},
  {symbol:'BTC-BRL',label:'Bitcoin / real',currency:'BRL'}
];
const MONTHS=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const aliases=[
  [/\bibov(?:espa)?\b|\bbovespa\b/,'^BVSP'],
  [/\bpetrobras\b/,'PETR4'],[/\bvale\b/,'VALE3'],
  [/\bbanco do brasil\b/,'BBAS3'],[/\btaesa\b/,'TAEE11'],
  [/\bitau\b/,'ITUB4'],[/\bbradesco\b/,'BBDC4'],
  [/\bweg\b/,'WEGE3'],[/\bambev\b/,'ABEV3'],
  [/\bsuzano\b/,'SUZB3'],[/\bmagazine luiza\b/,'MGLU3'],
  [/\beletrobras\b/,'AXIA3'],[/\bnasdaq\b/,'^IXIC'],
  [/\bs&p\s*500\b|\bsp500\b/,'^GSPC'],[/\bdow jones\b/,'^DJI'],
  [/\bbrent\b/,'BZ=F'],[/\bdolar\b/,'USD-BRL'],[/\beuro\b/,'EUR-BRL'],
  [/\bbitcoin\b/,'BTC-BRL'],[/\bvix\b/,'^VIX']
];
const localDate=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export const addDays=(d,count)=>{const x=new Date(d);x.setDate(x.getDate()+count);return localDate(x)};
export const defaultTargetDate=(now=new Date())=>addDays(now,90);
const clean=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function validYMD(y,m,d){
  const date=new Date(Date.UTC(y,m-1,d,12));
  return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;
}
const ymd=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
export function parseForecastQuestion(question, selectedSymbol='^BVSP',selectedDate=defaultTargetDate(),now=new Date()){
  const q=clean(question);
  let symbol=selectedSymbol,foundSymbol=false,date=selectedDate,foundDate=false,assumption=null;
  for(const item of FORECAST_ASSETS){
    const escaped=item.symbol.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    if(new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`,'i').test(question||'')){
      symbol=item.symbol;foundSymbol=true;break;
    }
  }
  if(!foundSymbol){for(const [regex,value] of aliases){if(regex.test(q)){symbol=value;foundSymbol=true;break;}}}
  const dateBR=q.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
  const dateISO=q.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const relative=q.match(/\b(?:em|esperasse|esperar|daqui(?: a)?|para daqui(?: a)?|ate daqui(?: a)?)\s*(\d{1,3})\s*(dias?|semanas?|meses?|anos?)\b/);
  if(dateBR){
    const [day,month,year]=dateBR.slice(1).map(Number);
    if(validYMD(year,month,day)){date=ymd(year,month,day);foundDate=true;}
    else assumption='A data informada é inválida; mantive a data do seletor.';
  }else if(dateISO){
    const [year,month,day]=dateISO.slice(1).map(Number);
    if(validYMD(year,month,day)){date=ymd(year,month,day);foundDate=true;}
    else assumption='A data informada é inválida; mantive a data do seletor.';
  }else if(relative){
    const qty=Number(relative[1]),unit=relative[2],d=new Date(now);
    if(qty>0){
      if(unit.startsWith('dia'))d.setDate(d.getDate()+qty);
      else if(unit.startsWith('semana'))d.setDate(d.getDate()+qty*7);
      else if(unit.startsWith('mes'))d.setMonth(d.getMonth()+qty);
      else if(unit.startsWith('ano'))d.setFullYear(d.getFullYear()+qty);
      date=localDate(d);foundDate=true;
    }
  }else{
    const monthPattern=new RegExp(`\\b(?:em|ate|para|no fim de|fim de|final de)?\\s*(${MONTHS.join('|')})(?:\\s+de)?\\s+(20\\d{2})\\b`);
    const match=q.match(monthPattern);
    if(match){
      const y=Number(match[2]),m=MONTHS.indexOf(match[1])+1;
      date=ymd(y,m,new Date(Date.UTC(y,m,0)).getUTCDate());
      foundDate=true;assumption=`Interpretei ${match[1]} de ${y} como o último dia do mês.`;
    }else if(/\b(amanha|dia seguinte)\b/.test(q)){
      date=addDays(now,1);foundDate=true;
    }else if(/\b(proxima semana|semana que vem)\b/.test(q)){
      date=addDays(now,7);foundDate=true;
    }else if(/\b(proximo mes|mes que vem)\b/.test(q)){
      const d=new Date(now);d.setMonth(d.getMonth()+1);date=localDate(d);foundDate=true;
    }
  }
  // O tipo de resposta é determinado pelo assunto, não só por palavras interrogativas.
  // A ordem evita que "por que a faixa" seja confundido com notícias causais.
  const rules=[
    ['advice',/\b(devo comprar|devo vender|vale a pena comprar|compro agora|qual comprar|sinal de compra|recomendac|recomenda comprar)\b/],
    ['method',/\b(p10|p90|quantil|bootstrap|reamostragem|metodologia|metodo|faixa simulada|faixa p10|modelo calcula|modelo usa|modelo considera|simulac\w* considera|math investing calcula|como funciona|como e calculad|precisao do modelo)\b/],
    ['confidence',/\b(confianca|certeza|probabilidade|chance de|garantia|acertar|precisao|probabilidade de lucro)\b/],
    ['news',/\b(noticia\w*|manchete|noticiario|caiu hoje|subiu hoje|por que .* caiu|por que .* subiu|porque .* caiu|motivo da queda|especulac|fato relevante|eleic\w*|geopolitic\w*|guerra|crise geopolitic\w*)\b/],
    ['fundamentals',/\b(barat[oa]|car[oa] pelos|p\/?l|p\/?vp|roe|roic|ebitda|valuation|valor justo|fundament\w*|balanc\w*|lucro\w*|receita (?:operacional|financeira|da empresa)|inadimplencia|basileia|dividendo\w*|dividend\w*|cagr|armadilha de valor)\b/],
    ['fixedIncome',/\b(tesouro|cdb|lci|lca|renda fixa|prefixad|pos.fixad|cdi|liquidez diaria)\b/],
    ['portfolio',/\b(carteira|diversific\w*|patrimonio|alocac|concentrac|perfil de risco|quanto devo expor)\b/],
    ['inflation',/\b(ipca|inflac\w*|poder de compra|ganho real|retorno real)\b/],
    ['international',/\b(federal reserve|fed |juros americanos|juros dos eua|estados unidos|china|comercio internacional)\b/],
    ['exchange',/\b(dolar|euro|cambio|moeda|usd\/?brl|exportador|importador)\b/],
    ['commodity',/\b(petroleo|brent|minerio|ouro|commodit|opep)\b/],
    ['macro',/\b(selic|juros|banco central|politica monetaria|taxa basica)\b/],
    ['technical',/\b(volatilidade historica|media movel|rsi|macd|bollinger|suporte|resistencia|analise tecnica|tendencia historica|tendencia do preco)\b/],
    ['risk',/\b(risco|queda maior|pior|cair|perder dinheiro|drawdown|crise\w*|eventos extremos|volatilidade|pessimist|oscilac\w*|faixa mais larga)\b/],
    ['comparison',/\b(comparar|comparacao|versus| vs |melhor que|entre .* e .*)\b/],
    ['price',/\b(preco|pode valer|quanto vale|faixa|cenario|projec|previs|subir ou cair|um ano|esperasse|proximo ano|investimento futuro)\b/]
  ];
  const topic=rules.find(([,pattern])=>pattern.test(q))?.[0] || (foundSymbol&&/\breceita\b/.test(q)?'fundamentals':q.trim()?'unknown':'price');
  return {symbol,date,foundSymbol,foundDate,assumption,topic};
}
