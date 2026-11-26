# Math Investing v5.1 — Integrações mais confiáveis

## Instale em uma nova pasta

1. Extraia o ZIP. Copie **somente seu `.env`** da versão anterior para `math-investing/.env`.
2. Feche o terminal da versão antiga e abra `INICIAR_WINDOWS.bat` nesta nova pasta.
3. Visite `http://localhost:5173`, depois **Fontes de dados → Testar conexões**.
4. Se quiser diagnóstico no PowerShell, dentro da pasta do projeto: `npm run diagnostico` ou `npm run diagnostico -- --live`.

Não cole nem envie suas chaves de API em chats, screenshots ou GitHub. Se uma chave apareceu em uma captura compartilhada, substitua-a no painel da respectiva plataforma.

## O que foi corrigido

- **brapi:** compatibilidade com as duas estruturas documentadas de histórico (`results[0].historicalDataPrice` e `results[0].data.historicalDataPrice`) e de módulos fundamentalistas.
- **AwesomeAPI:** mensagem de token inválido, acesso público documentado como alternativa quando permitido, além de referência do dólar no Banco Central se a AwesomeAPI falhar.
- **Banco Central:** séries Selic, IPCA e CDI e fallback cambial diário identificado como referência oficial (não preço intradiário).
- **FRED:** permanece opcional e exige chave própria; dados internacionais são observações de fechamento ou outras séries periódicas, não feed tick-a-tick.
- **Rede:** reintentos curtos para falhas 5xx, tratamento HTTP 429 (`Retry-After`) e bloqueio temporário para respeitar limites, ausência de retry automático em chaves negadas.
- **Cache:** evita consultas duplicadas e impede reutilização ilimitada de valores antigos; dados recuperados do cache após erro são marcados `stale`.
- **Diagnósticos:** painel mostra resultados reais da última consulta por provedor, erros e horários. O verde na barra superior agora significa **servidor online**, não que todas as APIs estejam OK.
- **Economia da cota:** dashboard inicia com sete ações, com as outras 48 disponíveis na busca e no mercado brasileiro sob demanda.

## O que NÃO está incluído

- Streaming de negócios em tempo real da B3; o atraso e a franquia dependem do plano de dados.
- Acesso irrestrito aos módulos pagos da brapi e aos demonstrativos bancários completos sem importação da CVM.
- Fontes internacionais intradiárias gratuitas; FRED é principalmente fonte de séries econômicas e índices históricos.
- Garantia de resultados do radar: quando faltarem indicadores auditáveis e comparações válidas, o sinal continuará **Sem sinal**.

A página **Fontes de dados** informa quando uma origem está indisponível. O modo de diagnóstico que consulta provedores consome franquia, portanto possui limitação e cache de 5 minutos.

## Testes

`npm test` — cálculos, adaptadores de APIs, tratamento de erros e regressões de interface.
`npm run build` — compilação React/Vite, quando as dependências estiverem instaladas.

O projeto é educativo, não executa compras nem oferece aconselhamento financeiro individualizado.
