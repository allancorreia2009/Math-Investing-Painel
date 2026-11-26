# Math Investing v4 — integrações, evidências e limitações

Data de revisão da documentação: 18/11/2026.

## O que é efetivamente ligado ao aplicativo

| Origem | Recurso | API/arquivo oficial ou documentado | Situação |
|---|---|---|---|
| brapi | Cotações, ^BVSP e histórico B3 | `GET https://brapi.dev/api/quote/{ticker}` | Código conectado; depende de token, cotas, cobertura, rede e do plano |
| brapi | P/L, P/VP, ROE, margens e outros campos | `GET /api/quote/{ticker}?modules=defaultKeyStatistics,financialData` | Código conectado; planos gratuitos podem retornar 403/limitação |
| CVM | DFP e ITR consolidados | `https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/{DFP,ITR}/DADOS/{dfp,itr}_cia_aberta_{ano}.zip` | Importador funcional em código; executar localmente para preencher a pasta `data/cvm` |
| Banco Central | Meta Selic, IPCA mensal, CDI e dólar referência | `api.bcb.gov.br/dados/serie/bcdata.sgs.{432,433,12,1}/dados/ultimos/{n}?formato=json` | Código conectado sem chave |
| AwesomeAPI | USD/BRL, EUR/BRL, BTC/BRL | `GET https://economia.awesomeapi.com.br/json/last/{pares}` | Código conectado; token inválido 401/403 tenta endpoint público sem token |
| FRED | S&P 500, Nasdaq, DJIA, Brent spot, VIX, Fed Funds, US10Y | `GET https://api.stlouisfed.org/fred/series/observations?series_id=...&api_key=...&file_type=json&sort_order=desc&limit=10` | Código conectado; requer `FRED_API_KEY`; fechamento/observações, não feed ao vivo |
| Google Notícias | Manchetes brasileiras e globais | RSS de pesquisas do Google Notícias | Não são fatos validados automaticamente; permanecem fora da decisão de compra |
| Ouro | Índice/commodity | Sem fonte verificável gratuita e autorizada configurada | Indisponível, nunca inventado |

## Por que o radar pode continuar INCONCLUSIVO?

A CVM oferece contabilidade, mas não necessariamente preço histórico da mesma data, capital regulatório do banco, inadimplência, múltiplos históricos da empresa e médias de pares comparáveis. Esses indicadores NÃO são inferidos de notícias ou da queda de uma ação.

- BRAPI gratuito: as cotações básicas podem funcionar, mas módulos financeiros e dividendos podem exigir um plano pago. Mensagens 401/403 aparecem na análise; não são substituídas por valores falsos.
- DFP 2025 e ITR 2026 podem ser importados localmente. O `DT_REFER` é fim do período; `DT_RECEB` é a data de entrega ao regulador. A data da importação **não** é a data do balanço.
- ITR: receita, resultado e caixa podem ser acumulados no exercício. Não são tratados como resultados de um trimestre isolado.
- ROE anual simples calculado de lucro anual/patrimônio ao fim do ano é identificado como aproximação, NÃO o ROE típico de patrimônio médio.
- Comparações com histórico de P/L/P/VP de 5 anos, média setorial, Basileia, NPL, EV/EBIT, DCF, proventos e fluxo de caixa livre validados não estão completas no v4; por isso o motor preserva `INCONCLUSIVO`.
- Não há autorização para executar operações, nem treinamento de modelo de IA com supostos retornos.

## Rotas da API

- `/api/status`: configuração (apenas booleanos) e problemas dos provedores, nunca chaves
- `/api/health`: saúde HTTP
- `/api/quotes`: cotações das ações monitoradas, com erro individual por ativo
- `/api/indices`: Ibovespa pela brapi, índices/Brent/VIX pelo FRED opcional
- `/api/forex`: AwesomeAPI; autenticação rejeitada pode reconsultar anonimamente; se indisponível, referência diária de dólar do Banco Central
- `/api/macro`: Selic, IPCA, CDI, Fed Funds e Treasury 10Y (os últimos requerem FRED)
- `/api/news`: notícias por categoria (RSS)
- `/api/history?symbol=PETR4&range=1mo`: histórico do ativo, ou do câmbio se disponível
- `/api/fundamentals/BBAS3`: dados contábeis importados, módulos financeiros se permitidos, datas e fontes, pendências
- `/api/intelligence`: radar das principais ações
- `/api/intelligence/PETR4`: análise técnica + fundamental e evidências separadas
- `/api/intelligence/history/PETR4`: snapshots armazenados em PostgreSQL, somente se configurado

## Importação CVM

No Windows, abra `IMPORTAR_CVM_WINDOWS.bat` e escolha 1 para DFP 2025 + ITR 2026.

Via terminal:

```powershell
npm run cvm:import -- 2025 --dfp
npm run cvm:import -- 2026 --itr
```

Use `--refresh` no fim para baixar um ZIP novo, pois a CVM atualiza os arquivos e pode receber reapresentações. Os ZIPs são grandes; o importador exige conexão e espaço em disco.

O importador verifica nomenclatura, grupo consolidado, escala monetária, código de conta, última versão e data de referência. A associação de emissor é **restrita a razão social exata normalizada**; não há correspondência aproximada. Atualmente mapeia PETR3/PETR4, VALE3, BBAS3, ITUB4 e TAEE11. Sem correspondência, não importa; revise alterações de denominação e CNPJ com fontes oficiais.

Os resultados resumidos ficam em `data/cvm/*.json` locais e não são enviados à nuvem. PostgreSQL/Prisma seguem opcionais para histórico de preços/análises, conforme o v3. Não trate estes arquivos JSON como um pipeline de demonstrações auditado para produção sem validação de versões e reconciliação de totais.

## Diagnóstico

Com o servidor aberto em `http://localhost:3001`:

```powershell
npm run diagnostico
npm test
```

O diagnóstico imprime status, cobertura e falhas, **sem revelar tokens**.

## Cache, limites e licenças

- Cotações brapi: cache de 12 minutos; histórico: 15 min; fundamentos: 6 horas; câmbio: 90 segundos; macro: 12 min. Uma fila sequencial evita simultaneidade acima de 1 na brapi, mas não aumenta cota mensal.
- Dados fiscais e contábeis são trimestrais ou anuais, não chegam tick a tick.
- O uso de cotação do dólar de referência BCB no fallback é explicitamente rotulado como cotação de referência, não substitui o spot em tempo real.
- CVM: conjunto aberto sob ODbL; FRED: dados de séries diferentes possuem direitos de redistribuição distintos. Verifique licenças e regras CVM antes de disponibilização pública comercial.
- Rodar localmente **não** garante consistência das fontes. O projeto não foi conectado a provedores externos no ambiente de testes (sem acesso à rede/npm). As integrações precisam de validação no computador do usuário.

## Fontes consultadas

- https://brapi.dev/docs/acoes
- https://brapi.dev/pricing
- https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp
- https://dados.cvm.gov.br/dataset/cia_aberta-doc-itr
- https://dadosabertos.bcb.gov.br/dataset/1-taxa-de-cambio---livre---dolar-americano-venda-diario
- https://docs.awesomeapi.com.br/api-de-moedas
- https://docs.awesomeapi.com.br/instrucoes-api-key
- https://fred.stlouisfed.org/docs/api/fred/series_observations.html
