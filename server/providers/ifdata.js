const BASE = 'https://olinda.bcb.gov.br/olinda/servico/IFDATA/versao/v1/odata/';
const DATASET = 'https://dadosabertos.bcb.gov.br/dataset/ifdata---dados-selecionados-de-instituies-financeiras';
const PRUDENTIAL_GROUP = {BBAS3:'C0080329'};
const DAY = 86_400_000;

function publishedQuarterCandidates(now) {
  const date = new Date(now);
  const current = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - date.getUTCMonth()%3, 0));
  const previous = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()-2, 0));
  return [current, previous].filter(period=>now-period<=185*DAY)
    .map(period=>period.toISOString().slice(0,10));
}

function reportUrl(group, period, report) {
  const url = new URL('IfDataValores(AnoMes=@AnoMes,TipoInstituicao=@TipoInstituicao,Relatorio=@Relatorio)', BASE);
  url.search = new URLSearchParams({
    '@AnoMes':period.slice(0,7).replace('-',''),
    '@TipoInstituicao':'1',
    '@Relatorio':`'${report}'`,
    '$filter':`contains(CodInst,'${group}')`,
    '$top':'200',
    '$format':'json',
  });
  return url.toString();
}

function verifiedAmount(payload, group, period, report, account) {
  const month = period.slice(0,7).replace('-','');
  const matches = (payload?.value || []).filter(row =>
    row.CodInst===group && row.AnoMes===month && row.TipoInstituicao===1 &&
    row.NumeroRelatorio===report && row.Conta===account);
  return matches.length===1 && Number.isFinite(matches[0].Saldo) ? matches[0].Saldo : null;
}

export function createIfDataProvider(request, remember, now=Date.now) {
  return async symbol=>{
    const group=PRUDENTIAL_GROUP[symbol];
    if(!group)return {};
    const dates=publishedQuarterCandidates(now());
    const all=await Promise.allSettled(dates.map(asOf=>
      remember(`ifdata:${group}:${asOf}`,24*60*60e3,async()=>{
        const summary=reportUrl(group,asOf,'1');
        const portfolio=reportUrl(group,asOf,'16');
        const [capital,credit]=await Promise.allSettled([request(summary),request(portfolio)]);
        if(capital.status==='rejected'&&credit.status==='rejected')throw capital.reason;
        const base={asOf,source:'Banco Central · IF.data',sourceUrl:DATASET};
        const basel=verifiedAmount(capital.value,group,asOf,'1','79664');
        const overdue=verifiedAmount(credit.value,group,asOf,'16','148834');
        const total=verifiedAmount(credit.value,group,asOf,'16','24454');
        return {
          ...(basel>0&&basel<1?{basel:{...base,value:100*basel,method:'Índice de Basileia do conglomerado prudencial.'}}:{}),
          ...(overdue!==null&&overdue>=0&&total>0&&overdue<=total?{
            regulatoryDelinquency:{...base,value:100*overdue/total,method:'Carteira inadimplida arrastada sobre o Total Geral do relatório 16.'},
          }:{}),
        };
      })
    ));
    const [recent,prior]=all.map(result=>result.value||{});
    const current={...prior,...recent};
    return Object.fromEntries(['basel','regulatoryDelinquency'].flatMap(key=>current[key] ? [[key,current[key]]] : []));
  };
}
