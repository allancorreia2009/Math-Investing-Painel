# Math Investing v4.2 — responsividade

Esta atualização parte diretamente do Math Investing v4.1. **O motor financeiro e as integrações do backend não foram alterados.**

## Arquivos alterados

- `src/responsive.css` (novo): correções de layout em desktop, notebook, tablet e celular.
- `src/main.jsx`: importa o CSS responsivo por último para manter a identidade monocromática.
- `src/App.jsx`: etiquetas móveis nas tabelas; gaveta de navegação com botão de fechar, Escape e bloqueio de rolagem do fundo.
- `package.json`: versão 4.2.0.
- `tests/responsive.test.js`: verificações básicas de regressão.

## Comportamentos

| Largura | Layout |
| --- | --- |
| Maior que 1260px | Sidebar fixa, distribuição de cards e duas colunas quando aplicável |
| 801–1260px | Sidebar compacta, grades reorganizadas para notebooks |
| 641–800px | Sidebar em gaveta e dashboards adaptados a tablets |
| 421–640px | Cards móveis, controles de gráfico em grade, tabelas de ações em cartões |
| 320–420px | Layout estreito, indicadores ajustados, conversor vertical e navegação acessível |

- Tabelas de ações e carteira passam a mostrar etiquetas em cartões em vez de forçar scroll horizontal nos celulares.
- Abas e seleção de ativos mantêm rolagem horizontal **somente dentro dos próprios controles** quando necessário.
- Cards, valores financeiros e fontes podem quebrar linha sem empurrar a largura da página.
- Modais se ajustam à altura visível e podem rolar internamente.
- Sidebar fecha com botão, backdrop, seleção de página, tecla Escape ou mudança para desktop.

## Validação

- 19 testes financeiros preexistentes aprovados.
- JSX (`App.jsx`, `main.jsx`, componentes) passou na análise sintática por TypeScript transpile.
- CSS passou no parsing de `tinycss2` sem erros.
- Visualização de componentes representativos no Chromium em 320, 360, 390, 430, 640, 768, 800, 1024, 1280 e 1440 px sem overflow horizontal do documento.
- Os testes do navegador foram feitos com uma página de teste dos componentes/estilos (não com o React completo conectado às APIs).

**Limitação:** A instalação de dependências não concluiu neste ambiente. Por isso, a compilação Vite completa e os testes com o sistema real, PostgreSQL e APIs financeiras precisam ser confirmados no Windows após a instalação das dependências.

## Atualização sem perder as chaves

1. Pare a versão antiga (`Ctrl+C`).
2. Extraia o ZIP v4.2 em uma pasta nova.
3. Copie **somente localmente** o seu `.env` antigo para o diretório `math-investing` novo; não envie as chaves a terceiros.
4. Use `INICIAR_WINDOWS.bat` para instalar dependências e abrir o aplicativo.
5. Teste o menu, os gráficos e a carteira no modo celular (F12 → Toggle device toolbar).

As mensagens de provedor indisponível e o sinal `INCONCLUSIVO` continuam representando ausência de evidência, e não são erros de responsividade.
