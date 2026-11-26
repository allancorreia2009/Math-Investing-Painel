import {analyzeEarningsPower} from './earnings-power.js';
import {reviewBalance} from './balance-review.js';
import {scoreRadar} from './radar-score.js';
import {analyzeSeries} from './technical.js';

const ratio=(a,b,scale=1)=>Number.isFinite(a)&&b>0?scale*a/b:null;
const recent=(date,days)=>{
  const age=Date.now()-Date.parse(date);
  return age>=0&&age<days*864e5;
};
export function buildRadarRecord(asset, record, history, quote=record?.quote, peers=null,provents=null) {
  const metrics=record?.metrics||{};
  const annual=(record?.cvm?.records||[]).filter(row=>row.documentType==='DFP'&&Date.parse(row.periodEnd)<=Date.now()&&Date.parse(row.publicationDate)<=Date.now());
  const ordered=[...annual].sort((a,b)=>a.periodEnd.localeCompare(b.periodEnd)||a.publicationDate.localeCompare(b.publicationDate));
  const years=[...new Map(ordered.map(row=>[row.periodEnd.slice(0,4),row])).values()].reverse();
  const last=years[0];
  const year=Number(last?.periodEnd.slice(0,4));
  const old=years.find(row=>year-Number(row.periodEnd.slice(0,4))===5);
  const recentFive=years.slice(0,5);
  const complete=recentFive.length===5&&recentFive.every((row,i)=>year-Number(row.periodEnd.slice(0,4))===i&&Number.isFinite(row.netIncome));
  const cagr=(first,end)=>first>0&&end>0?100*(Math.pow(end/first,1/5)-1):null;
  const points=history?.series||[];
  const tech=analyzeSeries(points);
  const high=points.length>=240?Math.max(...points.slice(-252).map(p=>p.high??p.close)):quote?.fiftyTwoWeekHigh;
  const traded=points.slice(-20).map(p=>p.volume>0?p.volume*p.close:null);
  const pe=Number.isFinite(last?.netIncome)&&last.netIncome<=0?null:ratio(quote?.marketCap,last?.netIncome)??(metrics.pe>0?metrics.pe:quote?.trailingPe>0?quote.trailingPe:null);
  const pb=Number.isFinite(last?.equity)&&last.equity<=0?null:ratio(quote?.marketCap,last?.equity)??metrics.pb;
  const eps=ratio(quote?.price,pe);
  const book=ratio(quote?.price,pb);
  const graham=eps>0&&book>0?Math.sqrt(22.5*eps*book):null;
  const netDebt=Number.isFinite(last?.debt)&&Number.isFinite(last?.cash)?last.debt-last.cash:null;
  const yahooProvents=recent(provents?.asOf,7)?provents:null;
  const yahooYears=yahooProvents?.annual?.length===5?5:null;
  const cvmYield=ratio(last?.dividends,quote?.marketCap,100);
  const yahooYield=metrics.dividendYield==null&&cvmYield==null&&Number.isFinite(yahooProvents?.yield);
  const cvmYears=complete&&recentFive.every(r=>Number.isFinite(r.dividends))?recentFive.filter(r=>r.dividends>0).length:null;
  const values={...metrics,pb,yield:metrics.dividendYield??cvmYield??yahooProvents?.yield,
    peVsSector:ratio(pe,peers?.median),
    payout:metrics.payout??ratio(last?.dividends,last?.netIncome,100),
    dividendYears:cvmYears??yahooYears,
    currentRatio:metrics.currentRatio??ratio(last?.currentAssets,last?.currentLiabilities),
    netDebtEbitda:metrics.netDebtEbitda??ratio(netDebt,last?.ebitda),
    evEbitda:metrics.evEbitda??(quote?.marketCap>0&&Number.isFinite(netDebt)?ratio(quote.marketCap+netDebt,last?.ebitda):null),
    ebitdaMargin:metrics.ebitdaMargin??ratio(last?.ebitda,last?.revenue,100),
    positiveFcfYears:complete&&recentFive.every(r=>Number.isFinite(r.freeCashflow))?recentFive.filter(r=>r.freeCashflow>0).length:null,
    roe:ratio(last?.netIncome,last?.equity,100)??metrics.roe,
    netMargin:ratio(last?.netIncome,last?.revenue,100)??metrics.netMargin,
    revenueCagr:cagr(old?.revenue,last?.revenue),earningsCagr:cagr(old?.netIncome,last?.netIncome),
    lossYears:complete?recentFive.filter(r=>r.netIncome<0).length:null,
    cyclePe:complete?ratio(quote?.marketCap,recentFive.reduce((sum,r)=>sum+r.netIncome,0)/5):null,
    distanceHigh:quote?.price>0&&high>0?100*(1-quote.price/high):null,
    maDistance:tech.sma200>0&&quote?.price>0?100*(quote.price/tech.sma200-1):null,
    volatility:tech.volatility30,dailyTurnover:traded.length===20&&traded.every(Number.isFinite)?traded.reduce((a,b)=>a+b,0)/20:null,
    fairMargin:graham>0?100*(1-quote.price/graham):null};
  const assessment=scoreRadar({sector:asset.sector,values,quoteUsable:recent(quote?.asOf,7)&&!quote?.stale&&quote?.price>0,
    accountingUsable:recent(last?.publicationDate,550)});
  const technical=new Set(['maDistance','volatility','dailyTurnover','distanceHigh']);
  const accounting=new Set(['roe','netMargin','revenueCagr','earningsCagr','lossYears','cyclePe','fairMargin','pb','ebitdaMargin','currentRatio','netDebtEbitda','evEbitda','positiveFcfYears','dividendYears','payout','yield']);
  for(const pillar of assessment.pillars)for(const row of pillar.indicators){
    if(row.value===null)continue;
    const observation=record?.observations?.[row.key==='yield'?'dividendYield':row.key];
    const useYahoo=(row.key==='yield'&&yahooYield)||(row.key==='dividendYears'&&cvmYears===null&&yahooYears!==null);
    const source=useYahoo?yahooProvents:technical.has(row.key)?history:observation&&row.value===observation.value?observation:accounting.has(row.key)&&last?{source:'CVM · DFP',sourceUrl:last.source,asOf:last.periodEnd}:observation;
    Object.assign(row,{source:source?.source,sourceUrl:source?.sourceUrl,asOf:source?.asOf});
  }
  let preliminary=assessment.score===null && assessment.requirements.quoteUsable ? record?.preliminary : null;
  const balance=reviewBalance(record?.cvm?.records || [],asset.sector);
  if(balance.guard!=='clear'){
    if(assessment.score!==null){
      if(balance.guard==='severe')assessment.verdict='EVITAR';
      else if(assessment.verdict==='COMPRA')assessment.verdict='NEUTRO';
    }else if(balance.risks.length){
      preliminary={...preliminary,status:'CAUTELA',risks:balance.risks};
    }else if(preliminary?.status==='POTENCIAL'){
      preliminary={...preliminary,status:'INSUFICIENTE'};
    }
  }
  const research=analyzeEarningsPower({annual,sector:asset.sector,quote,assessment,balance});
  if(research.reason){
    if(assessment.verdict==='COMPRA')assessment.verdict='NEUTRO';
    if(preliminary?.status==='POTENCIAL')preliminary={...preliminary,status:'ACOMPANHAR',neutral:[research.reason],purchase:research.reason};
  }
  return {...asset,quote,pe,pb,balance,research,preliminary,regulatoryBanking:record?.regulatoryBanking||{},provents:yahooProvents,sectorMedian:peers?.median??null,yield:values.yield,graham,...assessment,annual:years,
    quoteIssue:quote?null:record?.limitations?.find(text=>text.startsWith('cotação'))||'brapi / Yahoo Finance',
    financialIssue:record?.financialApi?.reason||null};
}
