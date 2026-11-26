# Math Investing v5.1 — Integrações revisadas

Leia `LEIA_PRIMEIRO_V5_1.md` para instalação, diagnóstico e limitações.


## Novidade v4.9 — exportação da carteira

Em **Minha carteira > Exportar carteira** é possível gerar relatórios PDF (pela impressão do navegador), arquivos Excel `.xlsx`, CSV e backup JSON restaurável. O módulo funciona localmente e não inclui credenciais. Valor de mercado consolidado permanece indisponível se houver qualquer cotação faltante. Leia **LEIA_PRIMEIRO_V4_9.md** para instruções e limitações.

## v4.7 — Renda fixa

Nova área com CDB, LCI/LCA, Tesouro Selic/Prefixado/IPCA+, referências oficiais do BCB, gráficos de evolução e cálculo de rendimento líquido com IR, IOF e taxas. [Veja a documentação detalhada](docs/RENDA_FIXA_V4_7.md). Não são ofertas reais nem recomendações.

# Math Investing v4.6 — 48 ações e notícias com imagens

**Guia para instalação e novidades:** [LEIA_PRIMEIRO_V4_6.md](LEIA_PRIMEIRO_V4_6.md).

Este documento mantém o histórico de versões anteriores; consulte o guia v4.6 para as integrações novas e atualizações das fontes.

---

# Math Investing v4.5 — Planejamento e Perfil

**Novo:** [Leia primeiro a v4.5](LEIA_PRIMEIRO_V4_5.md) · [Nota técnica do planejador](docs/PLANEJAMENTO_V4_5.md).

# MARKET INTELLIGENCE · v2 — React + JavaScript

Evolução incremental da base Math Investing. **Entrega inicial funcional em código (etapas 1–2 e parte técnica da etapa 3)**, NÃO a plataforma financeira completa. Nenhum sinal de compra/venda é emitido sem seis dimensões verificadas.

## Requisitos
- Node.js >= 20
- npm
- PostgreSQL 16 (Docker opcional)
- Chave brapi se precisar cobertura além dos tickers liberados: https://brapi.dev/docs

## Instalação

```bash
npm install
cp .env.example .env
# Windows: copy .env.example .env
# Configure .env com BRAPI_API_KEY e DATABASE_URL
# Opcional: iniciar PostgreSQL local
docker compose up -d db
npx prisma generate
npx prisma db push
npm run dev
```

Frontend: http://localhost:5173 · API: http://localhost:3001.

O script `INICIAR_WINDOWS.bat` instala as dependências e inicia o frontend e API. Para gravar dados, instale Docker ou PostgreSQL e execute os comandos de Prisma acima **antes** de iniciar a aplicação. A senha do Compose é apenas de desenvolvimento: troque-a em qualquer hospedagem pública.

### Variáveis
`BRAPI_API_KEY` opcional, exigida conforme plano/ativo. `AWESOME_API_KEY` opcional. `DATABASE_URL` URL privada de PostgreSQL. `MONITOR_ENABLED=true` ativa um trabalho no servidor que verifica os cinco ativos principais e grava cotações novas, a cada `MONITOR_INTERVAL_MINUTES` (mínimo 15 minutos). **Não cria notificações automaticamente nesta versão.**

## O que está implementado
- Interface React preservada, layout responsivo, cotações/índices/câmbio/notícias, gráfico histórico, favoritos e **carteira simulada armazenada no navegador**.
- API Express de consulta a brapi para ações B3 e Ibovespa (quando disponíveis no plano), Banco Central SGS para Selic/IPCA/CDI, AwesomeAPI para câmbio, Google Notícias RSS para notícias.
- Cache na memória com deduplicação de requisições e resposta explicitamente indisponível na falha. Limite global 100 chamadas/minuto/IP. Cabeçalhos Helmet e erros de integração sem chave visível.
- Radar com RSI(14), MM20/50/200, MACD, Bollinger, volatilidade anualizada, suporte/resistência aproximados e amostragem verificável.
- Histórico de análises via Prisma (se PostgreSQL conectado) e armazenamento opcional de cotações por monitor programado.
- Schema Prisma de usuários, posições, alertas, notificações e auditoria de integração **preparado mas sem endpoints de autenticação/alerta**.

## Endpoints REST
| Método | Endpoint | Retorno |
|---|---|---|
| GET | `/api/status` | capacidades da API e fontes configuradas |
| GET | `/api/assets` | lista de ativos monitorados |
| GET | `/api/quotes` | ações com cotação ou erro por ativo |
| GET | `/api/indices` | Ibovespa quando coberto; demais índices indisponíveis sem fonte autorizada |
| GET | `/api/forex` | USD/BRL, EUR/BRL, BTC/BRL |
| GET | `/api/macro` | Selic meta (SGS 432), CDI diário (12), IPCA mensal (433) |
| GET | `/api/news?category=global` | RSS público categorizado, sem classificar sentimento |
| GET | `/api/history?symbol=PETR4&range=1y` | candles históricos documentados, quando cobertos |
| GET | `/api/intelligence` | cinco ativos com classificação cautelosa e razões |
| GET | `/api/intelligence/PETR4` | indicadores, evidências e veredito inconclusivo |
| GET | `/api/intelligence/history/PETR4` | snapshots persistidos, exige PostgreSQL |
| GET | `/api/health` | healthcheck |

Períodos aceitos para `/api/history`: `1d`, `5d`, `1mo`, `3mo`, `6mo`, `1y`. Ativos permitidos são definidos no backend (não um proxy arbitrário).

## Integrações, limites e licença
- brapi: https://brapi.dev/docs/acoes — API documentada de cotação/histórico. Ativos, atraso e frequência dependem do plano; use uma chave própria, jamais no frontend.
- BCB: https://dadosabertos.bcb.gov.br/ — endpoint SGS oficial, dado com periodicidade própria, não é preço em tempo real.
- AwesomeAPI: https://docs.awesomeapi.com.br/api-de-moedas — confirme limites, licença e uso permitido antes de redistribuir cotações.
- Google Notícias: feed RSS público; links externos, sem republicação integral de artigos. Validar termos antes da distribuição comercial.
- CVM DFP: https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp — fonte estudada, **a importação de demonstrativos ainda não foi implementada**.
- FRED: https://fred.stlouisfed.org/docs/api/fred/ — fonte estudada, **sem conector ativo**, requer chave e exame da licença das séries.
- GDELT: https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/ — estudada, **não conectada** nesta etapa.
- **Removido:** Yahoo Finance não oficial. Sem endpoint legitimamente disponível, índices como Nasdaq/S&P 500/Brent e séries relacionadas aparecem como indisponíveis.

## Qualidade e testes

`npm test`: testes unitários com Node test runner. `node --check server/index.js`: sintaxe. Sem rede npm no ambiente de desenvolvimento desta entrega, **não foi possível verificar build Vite, baixar pacotes, executar Docker/PostgreSQL nem testar integração ao vivo**. Faça `npm install`, `npm run build`, `npm test`, e testes HTTP locais antes de publicar.

Critérios: `score=null` se faltarem componentes do modelo. A confiança (0–100) mede cobertura mínima, não probabilidade de lucro. As informações de carteira estão em localStorage e **não sincronizam com PostgreSQL**. Não há negociação real.

## Plano técnico de evolução
1. Finalizar integração de providers documentados e testes HTTP de contrato com amostras de respostas reais; registrar licenças e limites.
2. Importação CVM DFP/ITR, mapeamento empresa↔ticker/CNPJ, alinhamento por data de publicação, unidades e accounting específico por setor.
3. Cálculo de fundamentos e valuation por setor com versões de metodologia e sensibilidade, qualidade de dados e seis pesos configuráveis.
4. Classificação de fatos relevantes, macro internacional, análise de risco e alertas explicáveis somente quando validados.
5. Autenticação segura (hash Argon2id, cookies HttpOnly, CSRF, sessões), carteira no banco e autorização por usuário.
6. Web Push/VAPID, service worker, jobs idempotentes e cooldown com persistência.
7. Simulador macro, assistente com respostas fundamentadas e backtesting point-in-time sem look-ahead.
8. PWA, testes de integração, auditoria LGPD/CVM, observabilidade e deploy seguro.

**Conformidade:** não usar como aconselhamento personalizado ou produto comercial sem revisão jurídica/regulatória, licenças de dados e controles de segurança. Não há garantia de retorno.


## v4.3 — Previsões e logos de ações
Veja [LEIA_PRIMEIRO_V4_3.md](./LEIA_PRIMEIRO_V4_3.md) para a instalação, fonte das imagens e limitações dos cenários.


## Math Investing v4.4 — identidade editorial

Atualização visual sem mudanças no backend, consultas de cotações ou regras financeiras.

- Banner monocromático na visão geral: `public/images/skyline-monochrome.webp`
- Imagem arquitetônica na abertura de Notícias: `public/images/architecture-monochrome.webp`
- Ambas as imagens são ilustrações editoriais decorativas geradas para o projeto; **não representam dados de mercado nem fotos de empresas específicas**.
- Layout adaptado para desktop, tablet e celular; imagens com carregamento otimizado.
- O CSS da atualização está isolado em `src/editorial.css` para permitir remoção ou alterações sem afetar os módulos financeiros.
- Nenhuma chave de API está incluída neste ZIP. Copie o `.env` de sua instalação anterior somente no seu computador.

## v4.8 — Repertório ampliado de Previsões

Foram acrescentadas 48 perguntas organizadas em oito temas, respostas com evidências, data, interpretação e limitações, além de uma interpretação mais completa de datas e assuntos em português. Não há novas credenciais obrigatórias. Veja [LEIA_PRIMEIRO_V4_8.md](./LEIA_PRIMEIRO_V4_8.md).

## Comparação com o Ibovespa e RPA de QA

Selecione um ativo e clique em **Comparar com Ibovespa**. As duas séries começam
em 100 na primeira observação comum. Para séries intradiárias, o pareamento usa
o mesmo instante. Para séries diárias, usa a data em São Paulo. A comparação
usa os preços da série e não inclui reinvestimento de dividendos.

O RPA usa dados simulados para verificar o fluxo em desktop e em uma viewport
de iPhone. Ele simula uma falha no histórico do Ibovespa e verifica que o
gráfico individual continua disponível.

```powershell
npm ci
npm run build -- --configLoader runner
npx playwright install chromium
npm run rpa:chart
```

Para usar o Google Chrome já instalado, configure
`$env:PLAYWRIGHT_CHANNEL = 'chrome'` antes de executar o RPA. O teste inicia
e encerra um servidor local na porta 39157.

## Swing trade

Abra o gráfico e selecione Swing trade para avaliar o setup em candles diários.

## Radar e renda fixa — versão editorial

### Rodar

Com Node.js 22, na pasta extraída:

```powershell
npm ci
npm start
```

Abra http://localhost:3001. O ZIP já inclui a pasta `dist/`. Para recompilar
após editar o código, execute `npm run build`. No sandbox Windows que impede
o empacotador de acessar diretórios acima do projeto, use
`npm run build -- --configLoader runner`.

### Dados e cobertura

- O universo configurável de 50 ações está em `src/lib/market-catalog.js`.
  Os filtros e a ordem por nota usam os lotes já carregados. Qualquer ticker
  do universo pode ser aberto diretamente no seletor.
- O mapeamento ticker → CNPJ → código CVM está em `server/providers/cvm-issuers.js`,
  com identificadores conferidos no cadastro oficial. O pacote inclui DFP
  de 2020 a 2025 e ITR de 2026 em `data/cvm/`. Demonstrações individuais são
  sinalizadas quando a companhia não tem a série consolidada no período.
  Para atualizar, use `npm run cvm:import -- 2025 --dfp --refresh` ou
  `npm run cvm:import -- 2026 --itr --refresh`.
- brapi é a fonte primária. Configure `BRAPI_API_KEY` no backend e confirme
  que o plano libera ticker, histórico e módulos usados. O Yahoo Finance é
  fallback não oficial para preço e histórico das ações do catálogo, sem
  chave. Fundamentalistas vêm da CVM e dos módulos brapi disponíveis.
- CDI, Selic e IPCA vêm do BCB, sem chave, com referência manual opcional.
  FRED, AwesomeAPI e PostgreSQL preservam as configurações de `.env.example`
  e são opcionais para os dois módulos desta entrega.
- Alpha Vantage, FMP, Twelve Data, Finnhub, COTAHIST, Focus, PTAX, SIDRA,
  Tesouro Transparente, ANBIMA, IPEA, ENET e feeds de notícias da B3/CVM
  não foram adicionados a estes módulos. Sem scraping ou configuração
  de autenticação, alertas ou IA externos.

### Nota de ações

As faixas editáveis estão em `server/intelligence/radar-score.js`. Cada critério
recebe 0, 50 ou 100. Um pilar precisa de pelo menos metade dos critérios.
Valuation 30%, qualidade 25%, saúde 20%, dividendos 15%, momento e risco 10%.
Energia e saneamento transferem 5 pontos percentuais de valuation para
dividendos. A cobertura exige cotação recente, DFP verificável e todos os
pilares. Bancos e seguradoras exigem métricas de saúde próprias. Commodities
exigem lucro médio de cinco exercícios e mostram atenção ao ciclo.

Com cobertura suficiente, 75 ou mais sinaliza COMPRA e menos de 45 sinaliza
EVITAR, sujeito a bloqueios de prejuízo recorrente, dívida elevada e liquidez.
Dados faltantes aparecem como travessão. A mediana setorial exige três emissores
comparáveis com múltiplo positivo e recente, além da empresa avaliada.
O histórico de P/L do próprio papel depende de uma série de múltiplos não
disponível na integração atual. Basileia, inadimplência, eficiência e solvência
podem indisponibilizar o score quando o provedor não os informa.

### Renda fixa

O ranking ordena cenários hipotéticos após impostos e taxas, usando as taxas
editáveis do formulário. Prazo em meses equivale a 365/12 dias. O filtro de
liquidez diária usa apenas cenários marcados como tal. A carência usada para
LCI/LCA é uma hipótese comparativa e pode variar conforme a emissão. No modo
aberto, o prazo de comparação é de 20 anos e as projeções aparecem em 1, 5,
10 e 20 anos. O Tesouro IPCA+ pressupõe manutenção até o vencimento.
O simulador não consulta ofertas de investimento em tempo real.

Análise informativa, não é recomendação de investimento.

### Indicadores bancários de BBAS3

A brapi continua sendo a fonte primária das cotações e dos módulos financeiros.
O backend consulta, sem chave, o conglomerado prudencial C0080329 no IF.data
e conserva o trimestre de cada observação. Os dados trimestrais de RI do
Banco do Brasil ficam em `server/providers/banking-observations.js`; atualize
a data e os links a cada divulgação. O Radar usa a Basileia mais recente entre
RI e IF.data. O INAD 90+ e a eficiência vêm do RI. O painel do IF.data mostra
separadamente o percentual de carteira inadimplida arrastada, calculado
pelas contas 148834 e 24454 do relatório 16. Essa métrica regulatória não
substitui o INAD 90+ no score. As observações usadas no score vencem após
185 dias. A integração do conglomerado está configurada para BBAS3.

### Proventos do Yahoo Finance e cobertura do score

O Yahoo Finance fornece eventos por data ex no Radar, além do fallback de
preço e histórico. O adapter usa o ticker .SA, confere a moeda BRL e guarda
a resposta em cache por 24 horas. Quando brapi e CVM não fornecem yield, o
Radar calcula um yield indicativo com eventos dos 12 meses e a cotação da
mesma resposta Yahoo. A contagem de anos entra somente se os cinco exercícios
anteriores têm eventos observados. As informações do Yahoo podem diferir do
RI, especialmente em JCP e eventos ajustados. Payout continua dependendo de
bases contábeis comparáveis. A seção **O que falta para o veredito** lista
a cobertura mínima e os campos setoriais obrigatórios por ticker.

### Leitura de compra no Radar

O Radar percorre automaticamente todas as ações do catálogo. Quando os cinco pilares não fecham a nota, a tela identifica a triagem preliminar ou explica o dado que impede a avaliação.
