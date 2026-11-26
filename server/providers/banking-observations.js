const summary = 'https://filemanager-cdn.mziq.com/published/5760dff3-15e1-4962-9e81-322a0b3d0bbd/0e3bf08c-f87e-4e9a-b013-191b564d84cf';
const credit = 'https://filemanager-cdn.mziq.com/published/5760dff3-15e1-4962-9e81-322a0b3d0bbd/b93e763e-674c-4ec2-8bbc-324ef8f0fe51';
const observations = {
  BBAS3:{
    asOf:'2026-09-30',
    metrics:{
      basel:{value:13.45,sourceUrl:summary,method:'Índice de Basileia do conglomerado.'},
      npl:{value:6.08,sourceUrl:credit,method:'Carteira total com atraso acima de 90 dias.'},
      efficiency:{value:30.3,sourceUrl:summary,method:'Índice de eficiência do trimestre.'},
    },
  },
};

export function issuerBankingObservations(symbol) {
  const filing = observations[symbol];
  if (!filing) return {};
  return Object.fromEntries(Object.entries(filing.metrics).map(([key,metric])=>[
    key,{...metric,asOf:filing.asOf,source:'Banco do Brasil · RI'},
  ]));
}

export function currentBankingObservations(official, regulator, now=Date.now()) {
  const entries = ['basel','npl','efficiency'].flatMap(key=>{
    const current = [official[key],regulator[key]]
      .filter(item=>item && Number.isFinite(item.value))
      .filter(item=>{
        const age = now - Date.parse(item.asOf);
        return age>=0 && age<=185*864e5;
      }).sort((a,b)=>b.asOf.localeCompare(a.asOf))[0];
    return current ? [[key,current]] : [];
  });
  return Object.fromEntries(entries);
}
