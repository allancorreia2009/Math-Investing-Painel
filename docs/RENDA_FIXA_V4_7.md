# Math Investing v4.7 — Renda fixa e rendimento líquido

## Recursos de fato implementados

- Página **Renda fixa** integrada ao menu principal, com React, Recharts e design responsivo.
- Simulações de **CDB %CDI, CDB prefixado, LCI %CDI, LCA %CDI, Tesouro Selic, Tesouro Prefixado e Tesouro IPCA+ sem cupons**.
- Referências oficiais por API pública do Banco Central (consulta no backend, cache de 30 minutos):
  - SGS **4389**: taxa CDI **anualizada** em percentual ao ano; NÃO usar SGS 12 (taxa diária) como taxa anual.
  - SGS **432**: meta Selic anual.
  - SGS **433**: IPCA percentual mensal; compõe-se o acumulado de 12 meses para usar como **hipótese** de inflação futura.
- Inputs de valor, prazo (dias corridos), percentual do CDI / taxa prefixada / juro real, taxa administrativa anual e, para Tesouro Selic, saldo em outros Tesouros Selic no mesmo CPF.
- Saídas: valor bruto, lucro bruto, IR, IOF, taxa de custódia aproximada B3, taxa administrativa, valor líquido, lucro líquido, gráfico de resgate hipotético em diferentes prazos e comparação entre três hipóteses ilustrativas.
- `GET /api/fixed-income/references`: séries de referência com fonte/data ou `null` quando não disponíveis.
- `GET /api/fixed-income/products`: produtos e critérios gerais.
- `POST /api/fixed-income/simulate`: parâmetros validados; não armazena dados pessoais e **não** realiza ordem de compra ou venda.

## Fórmulas utilizadas

Prazo de investimento em `d` dias corridos, taxa anual efetiva `r` e valor inicial `P`:

```text
V_bruto(d) = P * (1 + r/100)^(d/365)
Ganho_bruto = max(0, V_bruto - P)
IOF = Ganho_bruto * Alíquota_IOF(d)     [somente produtos tributáveis]
IR = max(0, Ganho_bruto - IOF) * Alíquota_IR(d)
Taxa_B3 ≈ saldo_médio_tributável * 0,002 * d/365
Taxa_admin ≈ saldo_médio * taxa_administrativa_anual * d/365
V_líquido_est = V_bruto - IOF - IR - Taxa_B3 - Taxa_admin
```

- IR regressivo: **22,5%** até 180 dias; **20%** de 181 a 360; **17,5%** de 361 a 720; **15%** acima de 720, para aplicações tributáveis de pessoa física.
- IOF: tabela regressiva nos dias **1–29**, zero a partir do dia 30, aplicado ao rendimento bruto; IR aplicado após IOF. IOF não é considerado aplicável às LCI/LCA isentas na simulação (verificar produto e legislação).
- LCI/LCA: rendimento isento de IR para pessoa física na hipótese modelada; não considerar o simulador como garantia de prazo de carência/resgate.
- Custódia B3 Tesouro Direto: **0,20% a.a.** estimados de forma pro rata. No Tesouro Selic, somente o valor total por CPF **acima de R$ 10 mil** é tributável para fins da custódia; o cálculo usa o saldo declarado em outros títulos, não consulta extrato pessoal.
- `% do CDI`: a taxa anual equivalente é derivada a partir da taxa diária implícita em 252 dias úteis e reconstituída: `r = (1 + pctCDI/100 * ((1 + CDI_a.a./100)^(1/252)-1))^252 - 1`.
- Tesouro IPCA+: taxa anual composta `((1 + ipca_hipotetico/100) * (1 + juro_real/100) - 1) * 100`, sem previsão de inflação ou marcação a mercado.

## Limitações essenciais

1. **Não são taxas reais oferecidas para aplicações hoje.** As referências vêm do BCB; as taxas CDB/LCI/LCA e Tesouro Prefixado/IPCA+ são informadas pelo usuário e correspondem a hipóteses. Comparação 100% CDI, 90% CDI e Tesouro Selic são cenários **ilustrativos**, não ofertas.
2. Os índices futuros são mantidos constantes apenas no cenário. CDI efetivo varia por dia útil; séries anuais são apenas aproximadas. Não há previsão de trajetória futura.
3. **Tesouro Prefixado e IPCA+** não têm simulação de marcação a mercado, liquidação real ou spread de compra/venda. O gráfico é apenas acumulação econômica hipotética no vencimento escolhido, não preço real do título durante o prazo.
4. Taxa B3 e taxa administrativa são **estimadas** pelo valor médio e cobradas ao final na simulação; cobrança real, base tributária e arredondamento poderão diferir. Não modelamos evento de pagamento de cupons, amortizações, custos de negociação ou come-cotas de fundos.
5. **Carência**: LCI/LCA podem não ser disponíveis ou resgatáveis no prazo simulado. O simulador alerta para prazos curtos, sem substituir as características contratuais.
6. Os cálculos tratam pessoa física no Brasil e condições gerais consultadas em 18/11/2026; alterações legislativas futuras podem mudar o resultado.
7. Sem API ou com erro, o backend devolve dados indisponíveis e solicita preenchimento manual, **sem inventar taxa de referência**.
8. Não é ferramenta de recomendação pessoal, não processa investimentos reais e não coleta contas/credenciais.

## Fontes oficiais

- Tesouro Direto, regras, custódia e tributação: https://www.tesourodireto.com.br/sobre-o-tesouro/regras-e-regulamento
- Portal do Investidor CVM, IOF e imposto de renda: https://www.gov.br/investidor/pt-br/educacional/publicacoes-educacionais/livros-cvm/livro-top-planejamento-financeiro-pessoal/
- Receita Federal, LCI/LCA isentas de IR: https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/preenchimento/manual-mir/rendimentos/rendimentos-do-capital
- Banco Central, CDI taxa anual SGS 4389: https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/2?formato=json
- Banco Central, Selic meta SGS 432: https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/2?formato=json
- Banco Central, IPCA mensal SGS 433: https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/13?formato=json

## Instalação Windows

Extraia ZIP; copie somente o `.env` anterior, com as chaves preservadas **localmente**; feche instâncias antigas; execute `INICIAR_WINDOWS.bat`; abra `http://localhost:5173`, menu Renda fixa. Para testes: `npm test`.

Não foi possível executar o build Vite completo nem autenticar fontes externas dentro do ambiente de desenvolvimento usado para gerar o ZIP; confirme no seu PC antes de publicar.
