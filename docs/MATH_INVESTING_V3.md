# Math Investing v3 — entregas e limites

## Entregue
- Identidade visual monocromática: preto, branco e grafite; layouts responsivos existentes preservados.
- Renomeação do app, aba, favicon, marca e servidor para Math Investing.
- Novo radar com veredito de preço, sinal, nível de confiança, indicadores disponíveis, pendências e datas.
- Motor determinístico `server/intelligence/fundamental.js`, com critérios distintos para bancos e empresas não bancárias, sem dependência de IA generativa.
- Testes cobrindo dados insuficientes, fontes não verificadas, dados defasados e exemplo sintético de sinal educativo.
- Inicializador com proteção básica para não abrir duas instâncias locais nas portas 3001 e 5173.

## Muito importante
O projeto **não possui ainda um provider de demonstrações financeiras oficiais CVM integrado à análise de cada ticker**. Logo, o endpoint de radar disponibiliza os preços consultados, mas os dados de fundamentos são declarados indisponíveis e não há sinal real de COMPRAR/EVITAR. **Não são mostrados números sintéticos na interface.** O caso sintético fica somente no teste automatizado.

O motor de critérios é uma implementação inicial e didática, não um valuation certificado, e não foi validado via backtesting. `confianca` não equivale a probabilidade de lucro.

A autenticação da AwesomeAPI continua dependendo de um token válido. Se ela devolver 403 `Invalid token`, renove a chave, sem compartilhá-la.

## Testes
`npm test`: 11 testes passaram no ambiente de desenvolvimento. `node --check server/index.js`: passou. Build web e acesso a fornecedores externos não foram validados neste ambiente.

## Execução e migração
1. Extraia o ZIP em uma nova pasta.
2. Copie **localmente** as variáveis (ou o `.env` inteiro) da instalação antiga para a nova pasta. Nunca envie `.env` a terceiros nem suba no Git.
3. Clique `INICIAR_WINDOWS.bat` ou rode `npm install` e `npm run dev`.
4. Abra `http://localhost:5173`.
5. Pare instâncias antigas antes de iniciar a nova; o inicializador bloqueia conflitos nas portas usuais.

## Próximos passos
- Criar adaptador CVM e persistir fundamentos verificados, com data de publicação, fonte e séries históricas consistentes por empresa.
- Construir comparáveis setoriais com classificação auditável, e não médias inventadas.
- Validar regras com backtesting sem viés de antecipação; revisar requisitos CVM para distribuição pública.
- Proteger configurações de fornecedores e criar painel de diagnóstico de APIs.
