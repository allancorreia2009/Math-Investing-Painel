# Math Investing v4.6 — 48 ações + notícias com imagens

## Instalação Windows

1. Extraia o ZIP em pasta NOVA (não sobrescreva a versão que está aberta).
2. Copie SOMENTE seu `.env` da pasta anterior para a nova pasta `math-investing`. Não compartilhe esse arquivo nem o coloque no Git.
3. Feche o terminal antigo com `Ctrl+C`. Não deixe outro `node server/index.js`/Vite usando 3001/5173.
4. Dê dois cliques em `INICIAR_WINDOWS.bat`, ou execute `npm install` e `npm run dev` na nova pasta.
5. Abra `http://localhost:5173`.

## O que foi adicionado

- **48 ativos da B3** no catálogo, com nomes e setores, busca e filtros.
- **AXIA3 substitui ELET3**, que deixou de ser o ticker atual em novembro de 2025. Confira posições antigas em ELET3 lançadas manualmente; o app não modifica automaticamente registros locais.
- A página Mercado Brasileiro mostra todo o catálogo e começa consultando **24 cotações**, incluindo as 14 principais já usadas no painel. O botão **Carregar próximas 10 cotações** consulta o restante sob demanda. Abrir um ticker também consulta seu preço individual quando necessário.
- A busca global encontra todos os 48 tickers, e o formulário de simulação de carteira permite selecioná-los.
- **Previsões e Cenários** permite selecionar todos os tickers do catálogo. Dados históricos e simulações podem ficar indisponíveis quando o plano brapi não cobre o período necessário.
- **Radar Fundamentalista** mantém os 5 ativos iniciais na abertura para evitar excesso de chamadas; agora também possui um seletor para analisar individualmente qualquer ação do catálogo. Sem fundamentos suficientes, o resultado continua inconclusivo.
- **Notícias com imagens** na Visão Geral e na página de Notícias. O GDELT DOC 2.0 fornece, quando disponível, a imagem social vinculada à própria notícia (`socialimage`), título, URL, veículo e data. O Google Notícias RSS é usado como fonte complementar/alternativa.
- Toda notícia tem uma área de imagem. Quando a reportagem não fornece foto válida ou o servidor de imagens bloqueia seu carregamento, entra uma **imagem editorial local, identificada como “Ilustrativa”**.
- 5 imagens editoriais leves em preto e branco; responsivas, com carregamento sob demanda.

## Limitações importantes

- **Cotações não são tempo real garantido.** O plano gratuito da brapi possui atraso aproximado de 30 minutos, 1 ticker por consulta, histórico de até 3 meses e cota mensal; vide https://brapi.dev/faq/quais-as-limitacoes.
- As fotos sociais dos artigos são hospedadas por veículos externos, que podem exigir direitos de uso ou impedir exibição externa. Antes de publicação comercial, confira licenças e obtenha autorização quando necessário. Sem licença confirmada para redistribuição, considere usar exclusivamente as capas editoriais locais.
- GDELT pode retornar uma imagem social que seja o logotipo do veículo ou uma imagem não central à matéria. O Math Investing não usa associação de imagem por semelhança de assunto.
- Algumas cotações, históricos ou fontes podem falhar; o painel sinaliza indisponibilidade e jamais inventa valores.
- O planejador mensal preserva sua seleção inicial de 5 ações para não multiplicar solicitações de demonstrações contábeis ao enviar um perfil; o Radar e o catálogo têm cobertura ampliada.
- Não se trata de aconselhamento personalizado ou ordem de negociação.

## API novas/atualizadas

- `GET /api/assets` → catálogo de 48 ativos.
- `GET /api/quotes` → primeiras 14 cotações, para o dashboard rápido.
- `GET /api/quotes?limit=24` → até 24 cotações, sequenciais, com cache.
- `GET /api/quotes?symbols=PETR4,VALE3` → consulta somente os tickers listados, até 12 permitidos.
- `GET /api/quote/PRIO3` → cotação individual autenticada na brapi, se disponível no plano.
- `GET /api/news?category=global` → notícias normalizadas (`imageUrl`, `imageOrigin`, `provider`, `source`, `publishedAt`, `url`).
- `GET /api/intelligence/PRIO3` → análise fundamentada individual quando há dados.

## Verificação

- `npm test` → 68 testes automatizados passaram no ambiente de edição.
- `node --check server/index.js` e `node --check server/providers/news.js` → verificações de sintaxe passaram.
- `npm run build` e integração ao vivo (brapi/GDELT/Google Notícias) **não puderam ser executadas aqui** por falta de dependências npm e credenciais da sua máquina. Execute no Windows após `npm install`.
