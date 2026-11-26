# Math Investing v4.7 — Renda fixa

**Novo:** Menu `Renda fixa`, com cálculo de IR e IOF regressivos, estimativa de custódia B3, taxas administrativas, valor líquido, ganho líquido, gráfico de evolução e comparações educacionais.

## Como atualizar
1. Feche o Math Investing anterior (Ctrl+C no terminal).
2. Extraia o ZIP numa pasta nova `math-investing`.
3. Copie seu `.env` anterior para a nova pasta — **não compartilhe suas chaves**.
4. Execute `INICIAR_WINDOWS.bat`. Se uma porta estiver ocupada, verifique que outro terminal não está rodando o aplicativo.
5. Abra `http://localhost:5173` e selecione **Renda fixa** na lateral.

O simulador consulta BCB/SGS 4389 (CDI anual), 432 (Selic) e 433 (IPCA). Ele nunca inventa taxas faltantes: é possível preencher referências manuais, devidamente identificadas como hipóteses. **Não apresenta ofertas ou preços reais de títulos**.

## Como interpretar

- **Bruto:** capital + juros projetados por hipótese constante.
- **IR:** tributo sobre rendimento de renda fixa tributável, regressivo conforme tempo.
- **IOF:** imposto nos primeiros 29 dias para produtos tributáveis.
- **Custódia B3:** estimativa de custo anual 0,20% do saldo, com faixa isenta de R$ 10 mil no Tesouro Selic por CPF.
- **Líquido:** bruto menos todos os tributos e taxas estimados.
- **Atenção:** LCI/LCA possuem carência; Tesouro Prefixado/IPCA+ podem oscilar no preço quando vendidos antes do vencimento.

Documentação técnica, fórmulas e fontes: `docs/RENDA_FIXA_V4_7.md`.
