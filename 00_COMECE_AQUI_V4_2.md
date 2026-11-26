# Math Investing v4.2 — versão responsiva

## Instalação mais simples no Windows

1. Extraia este ZIP.
2. Abra a pasta **math-investing**.
3. Copie o seu arquivo **.env** da versão antiga para esta pasta (somente localmente; nunca envie suas chaves de API).
4. Pare o servidor antigo com **Ctrl+C**. Se a porta 3001 ainda estiver ocupada, identifique o processo antes de encerrá-lo.
5. Dê dois cliques em **INICIAR_WINDOWS.bat**.
6. Acesse **http://localhost:5173**.

## Como conferir no celular sem publicar

No Microsoft Edge ou Google Chrome, abra Math Investing, pressione **F12**, use **Ctrl+Shift+M** para ativar a simulação de celular e teste em 360, 390 e 768 pixels.

## Principais correções

- Sidebar adaptada para celulares/tablets, com botão de fechar, fundo escuro e tecla Esc.
- Cards, indicadores e radar sem cortes de texto.
- Gráficos com seletores de período adaptados.
- Tabelas de ações e carteira no formato cartão em telas pequenas.
- Ajustes em notícias, filtros, fontes de dados, modais e conversor de câmbio.
- Visual preto, branco e grafite preservado.
- Backend, dados reais, CVM, brapi, FRED e regras do motor financeiro mantidos.

Confira `docs/RESPONSIVIDADE_V4_2.md` para todos os detalhes e limites de validação.

**Testes**: 23 testes Node.js aprovados. O código React teve sintaxe verificada e a versão responsiva foi inspecionada em Chromium usando elementos representativos. A compilação completa pelo Vite não pôde ser executada neste ambiente sem dependências npm instaladas.
