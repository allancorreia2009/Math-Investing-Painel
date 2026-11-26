# Math Investing v4.3 — Previsões e logos de ações

## Instalação rápida no Windows

1. **Pare a versão antiga:** feche o terminal que executa `npm run dev` (Ctrl+C). Não abra duas versões ao mesmo tempo, porque as portas 3001 e 5173 entram em conflito.
2. Extraia o ZIP numa **nova pasta** chamada `math-investing`.
3. Copie o arquivo `.env` da sua versão anterior para essa pasta. **Não envie nem publique** esse arquivo.
4. Dê dois cliques em `INICIAR_WINDOWS.bat`. Se preferir, na pasta do projeto, execute `npm install` e `npm run dev`.
5. Abra `http://localhost:5173` e clique em **Previsões e cenários** na lateral.

## Previsões e cenários

- Selecione Ibovespa, PETR4, VALE3, BBAS3, TAEE11 ou outros ativos disponíveis.
- Escolha data futura (até 365 dias) ou digite perguntas como **“Quanto pode valer BBAS3 em março de 2027?”**.
- Clique em **Gerar cenários**. A página exibe histórico observado e três trajetórias estatísticas (limites P10/P90 e central), desde que haja histórico adequado.
- Abra **Pergunte sobre o cenário** para tirar dúvidas com respostas determinísticas relacionadas aos resultados, sem IA generativa.
- São **simulações estatísticas, não previsão certa, preço-alvo, recomendação ou probabilidade calibrada**.
- O histórico real depende de acesso válido às APIs e de cobertura do período. Fontes insuficientes/antigas retornam **inconclusivo** e nenhuma projeção falsa.

## Logos das ações

- Os logotipos reais vêm exclusivamente do campo `logoUrl` / `logourl` na resposta de cotações da **brapi**, conforme a documentação do provedor: https://brapi.dev/faq/a-api-fornece-acesso-as-logos-das-empresas-listadas-na-b3.
- São mostrados no mercado brasileiro, pesquisa, carteira, radar e previsões.
- Se não houver URL válida, cotação disponível ou a imagem não carregar, aparece um identificador com letras; nunca uma imagem incorreta atribuída à empresa.
- O app não busca logotipos em bancos de imagens aleatórios nem expõe a chave brapi no navegador.

## Configurações e limites

- `BRAPI_API_KEY`: necessário para vários ativos/históricos conforme o plano.
- `AWESOME_API_KEY`: se for rejeitada (HTTP 403), consulte o painel do provedor; o backend pode tentar acesso público conforme suportado.
- `FRED_API_KEY`: opcional, para séries históricas internacionais.
- Dados CVM: importe usando `IMPORTAR_CVM_WINDOWS.bat` conforme instruções da v4.
- A simulação usa dados históricos de aproximadamente um ano (mínimo 80 sessões). Não modela notícias futuras, dividendos, política monetária ou mudanças de regime. O resultado pode ser inconclusivo.

## Testes

`npm test` — motor financeiro, regras de integridade, previsões e validação dos URLs dos logotipos.

`npm run build` — compila o frontend após instalar as dependências.

O projeto foi validado estaticamente e com testes unitários neste ambiente. Integrações privadas de terceiros, instalação das dependências e execução com PostgreSQL requerem validação no computador do usuário.
