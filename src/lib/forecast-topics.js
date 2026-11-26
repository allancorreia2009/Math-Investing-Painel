/** Banco editorial de perguntas; nunca são respostas geradas ou preços predefinidos. */
export const FORECAST_TOPIC_GROUPS = [
  {id:'projecoes',title:'Preços e cenários',description:'Faixas de preço e horizontes de projeção',questions:[
    'Quanto pode valer o Ibovespa daqui a 90 dias?',
    'Qual a faixa estimada para PETR4 em 6 meses?',
    'O cenário central da VALE3 é um preço-alvo?',
    'O que mudaria se eu esperasse 1 ano?',
    'Como interpretar o cenário pessimista?',
    'Qual a diferença entre projeção e valor justo?'
  ]},
  {id:'risco',title:'Risco e volatilidade',description:'Quedas, incerteza, oscilação e dispersão',questions:[
    'Qual o risco de uma queda maior no Ibovespa?',
    'Qual a volatilidade histórica de BBAS3?',
    'O que é drawdown máximo?',
    'Qual é a chance de perder dinheiro?',
    'Por que a faixa simulada fica mais larga com o tempo?',
    'A simulação considera crises e eventos extremos?'
  ]},
  {id:'macro',title:'Juros e inflação',description:'Selic, IPCA, Fed e efeitos econômicos',questions:[
    'Como a Selic pode afetar o Ibovespa?',
    'Qual a última Selic disponível?',
    'O que a inflação pode mudar para as ações?',
    'Como os juros americanos afetam o Brasil?',
    'O que pode acontecer se a Selic subir?',
    'Quais setores são mais sensíveis aos juros?'
  ]},
  {id:'global',title:'Câmbio e mundo',description:'Dólar, China, Estados Unidos e commodities',questions:[
    'Como o dólar pode afetar a VALE3?',
    'Qual a cotação de referência do dólar?',
    'Qual o impacto do petróleo na PETR4?',
    'O que uma desaceleração da China pode mudar?',
    'Como o Federal Reserve pode afetar o câmbio?',
    'O que representa a volatilidade do VIX?'
  ]},
  {id:'fundamentos',title:'Empresas e fundamentos',description:'Lucro, múltiplos, dividendos e balanços',questions:[
    'BBAS3 está barata pelos fundamentos?',
    'O que é P/L e como interpretar?',
    'Qual o papel do ROE nos bancos?',
    'PETR4 pode manter os dividendos?',
    'O que observar em um balanço trimestral?',
    'Quais são os riscos de uma armadilha de valor?'
  ]},
  {id:'noticias',title:'Notícias e política',description:'Fatos, hipóteses e acontecimentos',questions:[
    'Por que o Ibovespa caiu hoje?',
    'As notícias recentes explicam a queda?',
    'Como uma crise geopolítica pode afetar o petróleo?',
    'O que é um fato relevante para uma empresa?',
    'Como diferenciar notícia de especulação?',
    'O resultado de uma eleição muda as projeções?'
  ]},
  {id:'carteira',title:'Carteira e renda fixa',description:'Comparações, horizontes e equilíbrio de riscos',questions:[
    'Bolsa ou Tesouro Selic para curto prazo?',
    'Como comparar ações com um CDB?',
    'Quanto do meu patrimônio devo expor a ações?',
    'Como a diversificação reduz alguns riscos?',
    'Como inflação e imposto afetam o ganho real?',
    'Devo comprar PETR4 apenas pela previsão?'
  ]},
  {id:'metodo',title:'Entenda o modelo',description:'Premissas, qualidade e metodologia',questions:[
    'O que significa a faixa P10–P90?',
    'A previsão é uma probabilidade de lucro?',
    'O modelo usa dados em tempo real?',
    'Qual a confiança dessa previsão?',
    'Como o Math Investing calcula as projeções?',
    'O que mudaria para melhorar a precisão?'
  ]}
];
export const FORECAST_TOPIC_COUNT = FORECAST_TOPIC_GROUPS.reduce((sum,group)=>sum+group.questions.length,0);
