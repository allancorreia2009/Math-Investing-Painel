# Math Investing v5.2 — Diagnóstico real da cobertura do Radar

## O que corrigi

- O Radar agora diferencia **quantidade de indicadores recebidos da brapi** de **quantidade de dados contábeis verificados na CVM**. Mostrar 13 indicadores e 0 verificados é coerente; exibir apenas "0% de cobertura" era confuso.
- As informações de cada ativo indicam claramente a origem e quando a data-base contábil não foi fornecida pela API.
- A seção "Como interpretar os sinais" e os detalhes de cada cartão explicam o que falta para uma avaliação auditável.
- "Sem sinal verificado" é a conclusão correta quando faltam referências históricas/setoriais e documentos comprováveis: a aplicação **não inventa sinais de compra**.
- Credenciais e arquivos `.env` particulares **não são incluídos no ZIP**.

## Como instalar

1. Feche os terminais da versão antiga e extraia este ZIP para uma **nova pasta**.
2. Copie o arquivo `.env` da sua pasta anterior para a nova pasta `math-investing/` **somente no seu computador**. Não o envie em ZIPs ou para repositórios.
3. Dê dois cliques em `INICIAR_WINDOWS.bat`. Aguarde os servidores iniciarem e acesse `http://localhost:5173`.
4. Na aba **Radar de oportunidades**, clique em **Atualizar**. Os cartões devem mostrar valores distintos de *disponíveis* e *verificados*.
5. Para obter dados oficiais CVM, feche os servidores e rode `IMPORTAR_CVM_WINDOWS.bat`. Selecione **[1] Atualizar demonstracoes recentes**. Depois reinicie o Math Investing e atualize o Radar.
6. Use `TESTAR_RADAR_WINDOWS.bat` (diagnóstico direcionado ao Radar), a aba **Fontes de dados** ou `npm run diagnostico -- --live` para testar os provedores. A consulta live consome chamadas externas e pode estar sujeita a limites.

## Limitações reais

- A CVM não é uma API de cotações: fornece demonstrativos contábeis. O importador trabalha com um mapeamento de empresas limitado e pode precisar de ajustes se a CVM alterar os formatos dos arquivos.
- Ter demonstrações CVM **não significa** automaticamente ter múltiplos históricos e setoriais comparáveis. Sem eles, a recomendação segue inconclusiva.
- Indicadores brapi sem data-base contábil original são mostrados como **informativos**. A confiabilidade/fonte exata de alguns módulos depende do plano do provedor.
- Se no DevTools aparecer **200**, a requisição HTTP foi atendida; **304** geralmente significa recurso válido em cache, não falha. Confirme também o corpo da resposta e o Console em caso de erro.

**Segurança:** o ZIP anterior enviado continha um `.env` com campos configurados. Por precaução, atualize os tokens expostos e nunca distribua esse arquivo.
