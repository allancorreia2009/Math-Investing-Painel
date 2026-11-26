# MATH INVESTING v4 — COMECE AQUI

## Abrir no Windows

1. Extraia o ZIP em uma nova pasta `math-investing` (não misture arquivos com o v3).
2. Copie o seu arquivo `.env` **localmente** do v3 para a nova pasta. Não compartilhe esse arquivo ou chaves em prints/GitHub.
3. Execute **INICIAR_WINDOWS.bat**. Se a porta 3001/5173 estiver ocupada, feche o servidor v3 antigo antes.
4. Abra **http://localhost:5173**.
5. Para ter dados fundamentalistas **oficiais da CVM**, execute **IMPORTAR_CVM_WINDOWS.bat** e escolha **1**. Isso baixa os demonstrativos da CVM 2025/2026 e cria os dados locais.
6. Atualize a página Radar fundamentalista. Para conferir os provedores: `npm run diagnostico` no PowerShell dentro da pasta.

## Chaves

- `BRAPI_API_KEY`: necessária para ativos não públicos e módulos quando o plano autoriza.
- `AWESOME_API_KEY`: opcional; token inválido tenta endpoint público e, se a AwesomeAPI falhar, dólar de referência diário BCB.
- `FRED_API_KEY`: opcional. Gere uma chave gratuita em https://fred.stlouisfed.org e adicione a linha `FRED_API_KEY=sua_chave` ao `.env` para séries internacionais de fechamento.

## Limitações reais

O motor ainda não dispõe de comparações históricas e setoriais completas nem dos indicadores regulatórios dos bancos. Isso significa que o selo **INCONCLUSIVO** pode continuar aparecendo **mesmo após importar CVM**, e é proposital. Os números contábeis disponíveis aparecerão com fonte e data, sem fabricar veredictos. Acesso a mais dados na brapi depende do plano.

Os 19 testes unitários de indicadores e normalização passaram no ambiente de construção; **não foi possível instalar as dependências nem testar a conexão real com CVM, brapi ou FRED aqui**, por falta de rede. Para avaliação de falhas reais no Windows, execute `npm run diagnostico` e consulte `docs/INTEGRACOES_V4.md`.

**Análise educativa, não é recomendação de investimento.**
