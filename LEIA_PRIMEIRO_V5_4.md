# Math Investing v5.4 — Triagem de compra no Radar

## O que foi corrigido

O Radar da v5.3 mostrava **Sem sinal verificado** mesmo quando alguns indicadores financeiros estavam disponíveis, pois a lógica de recomendação auditada dependia simultaneamente de dados da CVM, datas verificadas e comparações históricas e setoriais. Esses requisitos continuam válidos para o modelo auditado. A v5.4 **acrescenta uma camada diferente**: *triagem preliminar educacional*, que interpreta os indicadores já recebidos, sem tratá-los como balanços auditados.

### O que aparece na página

- **Vale estudar para compra**: indicadores de múltiplos, rentabilidade e operação satisfazem regras heurísticas. Isso **não garante** preço baixo nem lucro.
- **Cautela antes de comprar**: perda, retorno insuficiente ou outros alertas detectados.
- **Aguardar / acompanhar**: informações suficientes para classificar, mas sem evidência clara de oportunidade.
- **Dados insuficientes**: a fonte não entregou indicadores essenciais ou não há cotação válida.

O cartão explica **por que** atribuiu o rótulo, enumera indicadores reais recebidos e mostra a fonte. O detalhamento separa essa triagem do **sinal verificado**. Nenhum valor ausente é substituído por número fictício.

### Regras básicas da triagem

- Não bancárias: precisa de múltiplo P/L, rentabilidade (ROE ou margem operacional), fluxo de caixa livre e cotação válida. Exige pelo menos três indicadores efetivamente recebidos.
- Bancos: exige P/L ou P/VP, ROE e, obrigatoriamente, índice de Basileia e inadimplência NPL. Sem essas métricas, o sistema não sinaliza compra.
- Classificação favorável exige pelo menos dois aspectos positivos e pontuação heurística mínima de quatro. O cálculo e os limiares são **educacionais**, não constituem modelo de valor justo validado.
- Cotação datada com mais de 10 dias não autoriza classificação favorável.
- Métricas brapi podem não indicar data-base original, então o nível de confiança da triagem é sempre **baixo**.

**Atenção:** um P/L muito baixo não significa necessariamente barganha. Esse risco é particularmente importante para empresas cíclicas como mineradoras e petroleiras. O Radar não calcula probabilidade de alta, margem de segurança nem retorno esperado. Nunca trate a triagem como recomendação personalizada.

## Instalação

1. Encerre completamente os servidores antigos e feche os terminais que ocupam as portas 3001 e 5173.
2. Extraia esta versão **em uma pasta nova**. Não misture arquivos da versão anterior.
3. Copie seu próprio `.env` para a nova pasta localmente (não envie esse arquivo para terceiros). Nenhum segredo está neste pacote.
4. Inicie `INICIAR_WINDOWS.bat`. Acesse `http://localhost:5173` > Radar de oportunidades.
5. Clique **Atualizar**. O cartão agora deve mostrar **É interessante estudar a compra?**, seguido do resultado da triagem. Abra **Detalhes da análise** para ver as razões e as limitações.
6. Para consultar os dados de forma legível, rode `TESTAR_RADAR_WINDOWS.bat` (ou `npm run diagnostico:radar`).
7. Para melhorar a cobertura oficial, use **Importar CVM**. Isso não elimina por si só a falta de médias setoriais ou comparação histórica.

Se BBAS3 permanecer **Dados insuficientes**, verifique se a API forneceu indicadores. A versão anterior registrou retornos vazios para BBAS3; não é correto inventar os valores só para preencher o cartão.

## Validação

O pacote passa nos testes de lógica com fontes simuladas e na análise sintática TSX. **Não** houve teste de importação CVM real nem validação visual completa no navegador, pois o ambiente de desenvolvimento não tem as dependências do frontend instaladas.
