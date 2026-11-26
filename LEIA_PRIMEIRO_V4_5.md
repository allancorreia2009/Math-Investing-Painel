# Math Investing v4.5 — Meu plano financeiro

## O que mudou

A nova área **Meu plano financeiro** permite:

1. Informar dia do salário, renda líquida, despesas essenciais, aporte mensal pretendido e reserva já disponível.
2. Responder sobre dívidas de juros altos, horizonte de investimentos, reação a perdas, experiência e objetivo.
3. Visualizar próximo salário, 12 aportes mensais **sem rendimento projetado**, reserva de emergência e pendências no orçamento.
4. Acompanhar BBAS3, PETR4, VALE3, ITUB4 e TAEE11 com **cotações da brapi (quando cobertas no plano)**, histórico anual (se disponível), volatilidade, queda máxima, informações oficiais da CVM importadas e cenários estatísticos de 90 dias.
5. Ver se um ativo merece **pesquisa adicional**, se há risco incompatível ou se os dados são inconclusivos.
6. Consultar fontes/datas e abrir a página do ativo. Não há compra de ações, sinais forçados ou retorno garantido.

## Instalação sem perder seu projeto anterior

1. Extraia o ZIP em uma pasta **nova**.
2. Copie SOMENTE seu arquivo `.env` da instalação anterior para a nova pasta `math-investing` (NUNCA envie `.env` em chats ou repositórios públicos).
3. Feche o terminal da versão anterior com Ctrl+C. Confirme que as portas 3001 e 5173 estão livres.
4. Execute `INICIAR_WINDOWS.bat` ou, dentro da pasta, `npm install` e `npm run dev`.
5. Acesse http://localhost:5173 e abra **Meu plano financeiro** no menu lateral ou no destaque da página inicial.
6. Preencha os valores, vá para **Seu perfil** e clique em **Gerar meu plano**.

## Por que posso ver “Análise pendente”?

O motor **não fabrica fundamentos ou comparáveis setoriais**. A brapi oferece diferentes coberturas por plano e o importador de CVM deve ser executado para disponibilizar demonstrações.

- Se a fonte não oferecer histórico suficiente (mínimo 80 fechamentos válidos) ou a série estiver desatualizada, o cenário fica indisponível.
- Sem informação oficial e comparações auditáveis, nenhum ativo ganha o destaque “Priorizar pesquisa”.
- Filtros de perfil e orçamento são hipóteses educativas, **não o suitability formal** de instituição habilitada.
- O dinheiro planejado não inclui custo de vida inesperado, impostos, taxas ou ganhos futuros.
- Frequência simulada de trajetórias abaixo do preço atual **não é probabilidade comprovada de retorno**.

## Privacidade

- O perfil é enviado somente à API do próprio aplicativo (`POST /api/planner/analyze`) para processamento temporário; **não é persistido no servidor ou em PostgreSQL**.
- Se marcar “Salvar minhas respostas apenas neste navegador”, os valores ficam em `localStorage` neste aparelho. Desmarque ou use “Limpar” para removê-los.
- Em computadores compartilhados, deixe a opção de salvar desmarcada.
- **Não publique esta versão na internet** com informações pessoais reais sem implementar autenticação, HTTPS e controles de privacidade/LGPD.

## Atualizações técnicas

Novos arquivos:
- `server/intelligence/planner.js` — validação, calendário, orçamento, adequação educativa, risco e ranking condicionado a evidências.
- `src/components/InvestmentPlanner.jsx` e `investment-planner.css` — tela responsiva do planejamento.
- `tests/planner.test.js` e `tests/planner-ui.test.js` — testes do motor e integração.

Arquivos alterados:
- `server/index.js` — nova rota POST.
- `server/intelligence/forecast.js` — frequência de trajetórias simuladas abaixo do preço inicial.
- `src/App.jsx` — navegação e destaque para o novo módulo.
- `package.json` — versão 4.5.0.

Testes automatizados: `npm test` (60 aprovados neste ambiente).

**Limitação de validação:** a sintaxe de React foi verificada com TypeScript Transpile; a instalação npm e o build Vite não puderam ser concluídos neste ambiente, e não foi possível verificar respostas ao vivo das APIs com suas chaves. Teste localmente antes de confiar em qualquer exibição.

Fontes de documentação: https://brapi.dev/docs/ ; https://dados.cvm.gov.br/ ; https://www.gov.br/investidor/pt-br/investir/antes-de-investir/respeite-o-seu-perfil-de-investidor/entenda-o-suitability

Análise educativa. Não é recomendação de investimento.
