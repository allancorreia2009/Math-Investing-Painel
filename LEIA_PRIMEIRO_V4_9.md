# Math Investing v4.9 — exportar e restaurar a carteira

## Onde fica

Abra **Minha carteira > Exportar carteira** (no topo da página, junto de Adicionar ativo).

## Opções disponíveis

- **PDF**: abre uma aba com um relatório em preto e branco. Clique em **Imprimir / Salvar como PDF** e selecione **Salvar como PDF** no destino de impressão do navegador. É um relatório local, não envia posições ao servidor.
- **Excel (.xlsx)**: baixa uma planilha verdadeira com 3 abas: **Resumo**, **Posicoes** e **Metodologia**. Há fórmulas para custo, valor atual e resultado individual quando existe cotação.
- **CSV**: baixa uma tabela UTF-8 (com BOM) separada por `;` para Excel e Google Planilhas.
- **Backup (.json)**: exporta apenas os registros inseridos na carteira, para restaurar em outro navegador, computador ou instalação.
- **Restaurar carteira**: selecione um backup JSON produzido pelo Math Investing. O aplicativo valida todos os registros e exige sua confirmação antes de substituir a carteira local.

Os arquivos são gerados pelo navegador, sem dependências npm adicionais e sem incluir `.env` ou tokens de serviços financeiros.

## Como atualizar a versão anterior

1. Extraia o novo ZIP numa pasta própria.
2. Copie o `.env` **localmente** da v4.8 para a nova pasta `math-investing`. Não compartilhe nem publique esse arquivo.
3. Se estiver executando outra versão do Math Investing, encerre-a com `Ctrl+C` no respectivo terminal.
4. Abra `INICIAR_WINDOWS.bat`.
5. Acesse `http://localhost:5173`, depois **Minha carteira > Exportar carteira**.
6. **Atenção: as posições antigas ficam no armazenamento do mesmo navegador, vinculado ao endereço `localhost:5173`.** Para migrar entre computadores ou navegadores, use Backup JSON e Restaurar carteira. Se mudar a porta ou o domínio, será outro armazenamento.

## Como são calculados os valores

- Capital investido = quantidade x preço médio declarado.
- Valor de mercado individual = quantidade x cotação disponível.
- Resultado individual = valor de mercado - custo declarado.
- Alocação (%) = custo de cada posição / custo total das posições. A escolha evita misturar valor de mercado com custo quando faltar cotação.
- Se **qualquer ativo** estiver sem cotação, **valor atual e resultado consolidados ficam indisponíveis**, não são preenchidos com o preço médio nem zero.
- Cotação pode estar atrasada. Fonte e horário individual são identificados no Excel e CSV quando fornecidos pelo provedor.

**Atenção:** a carteira atual registra compras manuais simuladas. Não existe, ainda, extrato de operações completo, histórico de vendas, dividendos, preço médio fiscal, custos ou IR calculado. Os relatórios **não** são equivalentes a informe de rendimentos, posição de corretora ou declaração de imposto de renda. São relatórios educativos. As funções de renda fixa são simuladores separados e não entram na carteira exportada.

## Testes e limites

Use `npm test` para verificar os testes de unidade. O teste de exportação abrange resultados incompletos, CSV, arquivo Excel, fórmulas, backup, restauração e escaping HTML. As conexões com APIs externas ainda dependem das chaves e da cobertura do seu plano.

Se a página de impressão abrir e não mostrar uma janela de PDF automaticamente, clique em **Imprimir / Salvar como PDF**, depois escolha o destino **Salvar como PDF**.
