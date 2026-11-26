# Math Investing v5.3 — Importação da CVM pelo Radar

## Por que o Radar mostrava “Sem sinal verificado”

A v5.2 trazia alguns fundamentos brapi, mas não havia arquivos oficiais CVM dentro de `data/cvm`. O motor atual exige, além da contabilidade, médias históricas e comparativos setoriais para emitir um sinal. Esses comparativos **ainda não são calculados automaticamente** nesta versão, por isso um sinal inconclusivo ainda pode ser correto após a importação.

## Novidades

- Botão **Importar CVM** no próprio Radar; execução exclusiva em localhost e ambiente não-produção, sem executar comandos enviados pelo navegador.
- Progresso da importação com etapa corrente, últimas mensagens e erros observados.
- Mostra total de arquivos e quantos registros foram identificados para PETR4, VALE3 e BBAS3, ajudando a separar “não baixou” de “não encontrou a empresa”.
- Mensagens específicas caso brapi retorne módulos vazios (possível limitação de cobertura/plano/token).
- Mantém indicadores sem data-base verificável como informativos, nunca como recomendação de compra.

## Instalação no Windows

1. Feche servidores antigos (portas 3001 e 5173).
2. Extraia o ZIP em pasta separada e copie o `.env` anterior manualmente apenas no seu computador.
3. Abra `INICIAR_WINDOWS.bat`, acesse `http://localhost:5173`, entre em **Radar de oportunidades**.
4. Clique em **Importar CVM**. Aguarde a indicação de conclusão na própria página. A importação faz download de DFP do ano passado e ITR do ano atual; arquivos são volumosos.
5. Confira se PETR4, VALE3 e BBAS3 aparecem na contagem de registros. Clique em **Atualizar**.
6. Se houver erro, abra **Ver mensagens da importação** ou use o modo alternativo `IMPORTAR_CVM_WINDOWS.bat`.
7. Em `http://localhost:3001/api/cvm/status` é possível ver o estado da importação sem expor credenciais.

**Segurança:** o recurso de download não funciona quando o servidor está em produção nem fora do próprio computador. Não envie seu `.env` e não publique o projeto com credenciais reais.

## Não foi possível validar chamadas reais

Os downloads não são feitos ao gerar este pacote. É necessário executar o importador no Windows com conexão à Internet. O teste automatizado avalia a lógica, mas não garante que o servidor CVM e o plano brapi estejam acessíveis no momento do uso.
