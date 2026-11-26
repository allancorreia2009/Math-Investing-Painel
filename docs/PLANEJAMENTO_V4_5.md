# Motor de planejamento financeiro — nota técnica v4.5

## API

### `POST /api/planner/analyze`

Formato JSON, content-type `application/json`, `limit 64kb` no Express e rate-limit por IP.

```json
{
  "payDay": 5,
  "monthlyIncome": 2000,
  "essentialExpenses": 1200,
  "monthlyContribution": 200,
  "emergencySavings": 1500,
  "highInterestDebt": false,
  "horizonMonths": 60,
  "lossTolerance": 25,
  "knowledge": "iniciante",
  "objective": "crescimento"
}
```

**Os valores acima são um exemplo de formato de requisição, não dados do mercado, nem dados reais de um usuário.**

Responde 200 com `budget`, `assets`, `summary`, fontes e avisos. Responde 400 se houver campos ausentes ou fora dos limites e 503 para falha não recuperável de fonte. Os ativos com falha de cotação, histórico ou fundamentos são individualmente marcados como sem dados, sem interromper os demais.

O código não grava `req.body`, não envia dados pessoais à brapi, CVM ou FRED, e não persiste perfil no PostgreSQL. O backend consome as fontes com a lista fixa de 5 tickers, sem URLs arbitrárias.

## Premissas explícitas

- Sobra mensal = renda líquida - despesas essenciais. Aporte considerado = mínimo entre sobra e aporte desejado, nunca um aumento de valor para caber no perfil.
- Reserva de referência = seis meses das despesas essenciais. Isso não é uma regra universal; necessidades podem exigir outra reserva.
- Ações individuais são bloqueadas no radar de pesquisa prioritária se houver dívida de juros altos, reserva inferior à referência, horizonte inferior a 36 meses, tolerância declarada inferior a 15%, sobra insuficiente ou aporte acima da sobra.
- Risco histórico: volatilidade anualizada de retornos logarítmicos, drawdown máximo da amostra e frequência de dias com retorno negativo. Ausência de ajustes completos e grandes saltos podem invalidar a amostra.
- Simulação de 90 dias: bootstrap de blocos de 5 pregões, com os mesmos filtros de consistência da página Previsões. Mostra P10/P50/P90 e a proporção de trajetórias simuladas que fecharam abaixo do preço base. Essas proporções são **condicionais ao modelo**, sem validação fora da amostra, e não constituem chances comprovadas.
- Sinais de pesquisa priorizada exigem simultaneamente fundamentos auditáveis, comparação histórica e setorial, filtros de risco e plano financeiro que comporte exposição a ações. Sem algum desses fatores, **nenhuma sugestão de compra é produzida**.
- A matemática de `wholeShares` é mera ilustração de quantas ações inteiras caberiam no teto simulado, sem taxas ou lote/fracionário e não instrui a comprar.

## Dados e limitações

- brapi: cotações e 1 ano de histórico dependem do plano; histórico pode não ser ajustado para proventos/eventos corporativos.
- CVM: só dados importados e rastreados com data de divulgação entram no gate fundamentalista. Alguns indicadores bancários, como Basileia, podem permanecer ausentes.
- Nenhuma inferência de notícia, causalidade macro ou ranking de retornos futuros foi acrescentada.
- O modelo não usa composição de carteira existente nem tributação individual; o questionário não configura consultoria regulada.
- Para um SaaS aberto ao público, implementar autenticação, consentimento, acesso/perfil, criptografia em trânsito, proteção CSRF e processo de conformidade LGPD/CVM.

## Testes

`npm test`: 60 testes passaram em 18/11/2026.
`node --check server/index.js` e `node --check server/intelligence/planner.js`: aprovados.
JSX: análise sintática via TypeScript transpile (sem diagnóstico).
Build completo Vite e API ao vivo: **não executados aqui**, devido a indisponibilidade de dependências no cache npm do ambiente.
