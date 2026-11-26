# Math Investing v4.8 — Biblioteca de Previsões

## O que mudou

A aba **Previsões e cenários** recebeu uma biblioteca com **48 perguntas divididas em oito assuntos**:

- Preços e cenários
- Risco e volatilidade
- Juros e inflação
- Câmbio e mundo
- Empresas e fundamentos
- Notícias e política
- Carteira e renda fixa
- Entenda o modelo

Ao clicar numa pergunta, o app interpreta o ativo, a data e o assunto, solicita o cenário histórico ao backend e mostra uma explicação em blocos separados:

1. **Resumo** — respostas e números somente quando há dados.
2. **Dados observados** — fonte e data das referências disponíveis.
3. **Interpretação** — hipótese econômica explicada em linguagem simples.
4. **O que ainda não sabemos** — limitações e dados ausentes.

### Melhorias no reconhecimento de perguntas

Reconhece códigos de ações, alguns apelidos de empresas, datas em `DD/MM/AAAA` e `AAAA-MM-DD`, meses escritos em português, `daqui a 90 dias`, `em 6 meses`, `daqui a 3 semanas`, `em 1 ano`, amanhã, próxima semana e próximo mês. O limite da projeção permanece **365 dias**.

### Fontes usadas

- Histórico de ações e Ibovespa: **brapi**, quando disponível no plano.
- Índices norte-americanos/Brent: **FRED**, se `FRED_API_KEY` estiver configurada; séries históricas, não intradiárias.
- Selic e IPCA: **Banco Central**, por `/api/macro`.
- Câmbio: **AwesomeAPI** e alternativa implementada no backend existente, por `/api/forex`.
- Balanços e indicadores: provedor já existente em `/api/fundamentals/:symbol`, conforme cobertura e importação da CVM.
- Manchetes: integração de notícias do projeto (`/api/news`), sem inferir causas das oscilações.

**Importante:** Selic, notícias, fundamentos, geopolítica, inflação e câmbio aparecem como **contexto**. Eles **não** passaram a compor uma previsão numérica causal. O modelo numérico ainda usa somente a série de preços observada e o bootstrap em blocos. Não inventar causalidade é uma decisão deliberada.

## Como instalar no Windows

1. Extraia o ZIP em uma pasta nova.
2. Copie seu arquivo `.env` **somente no seu computador** da v4.7 para a pasta `math-investing` da v4.8. Nunca envie esse arquivo por mensagem ou GitHub.
3. Feche a versão anterior (`Ctrl+C` no terminal que executa `npm run dev`).
4. Abra `INICIAR_WINDOWS.bat` **uma única vez**.
5. Entre em `http://localhost:5173` e selecione **Previsões e cenários**.
6. Clique em um dos oito temas, escolha uma pergunta e consulte a explicação.

Se houver uma porta já ocupada, encerre a instância anterior em vez de executar o aplicativo duas vezes.

## Testes e limites

O código foi validado com `npm test`, verificações de sintaxe JavaScript/JSX e inspeção do CSS. A compilação completa com Vite e chamadas externas reais dependem das dependências, chaves, planos e rede do computador de instalação; não considere essas integrações verificadas apenas pelos testes unitários.

A interpretação usa **regras determinísticas, não IA generativa nem recomendações personalizadas**. Comparações complexas entre empresas, relações causais, probabilidades calibradas e previsão da Selic ou do dólar por fundamentos **não estão implementadas**. Se a fonte não estiver disponível, o resultado mostra a indisponibilidade.

**Análise educativa, não é recomendação de investimento.**
