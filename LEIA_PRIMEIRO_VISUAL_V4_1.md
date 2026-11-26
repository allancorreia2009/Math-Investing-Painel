# Math Investing v4.1 — interface mais limpa

Esta versão modifica **apenas a apresentação do frontend**. As integrações, cálculos financeiros, rotas do backend, CVM, brapi, AwesomeAPI, FRED e o comportamento de dados insuficientes foram mantidos.

## Mudanças de interface

- Radar fundamentalista com resumo compacto: ativo, classificação, confiança, veredito e até 3 indicadores com maior relevância para o setor.
- Indicadores completos, pendências, fontes, riscos e motivos técnicos dentro de **Detalhes da análise** (clique para abrir).
- Aviso metodológico minimizado sob **Como interpretar os sinais**.
- Tipografia, contrastes, tamanhos de fontes e espaçamentos melhorados no restante da interface.
- Elementos redundantes da barra lateral foram ocultados, sem remover itens de navegação.
- Ajustes responsivos para telas menores e acessibilidade por teclado.

## Instalação no Windows

1. Extraia este ZIP em uma **pasta nova**. Não substitua arquivos com o servidor aberto.
2. Copie o seu `.env` do Math Investing anterior para a nova pasta `math-investing`. Não compartilhe o `.env`.
3. Encerre **somente** os processos antigos do Math Investing que estiverem usando as portas 3001/5173.
4. Abra `INICIAR_WINDOWS.bat` ou execute `npm install` e `npm run dev` no PowerShell dentro da pasta.
5. Acesse http://localhost:5173 e abra **Radar de oportunidades**.

Se você já importou a CVM em outra pasta, transfira seus arquivos de dados locais conforme a documentação do importador, ou execute o importador novamente. A versão visual não importa dados automaticamente.

## Testes e limitações

- Os **19 testes existentes de lógica e normalização** foram executados e passaram.
- Os arquivos JSX foram analisados por um parser JavaScript/JSX; o CSS foi verificado sintaticamente.
- A compilação Vite e a verificação visual no navegador **não foram executadas neste ambiente**, pois as dependências do frontend não estavam instaladas aqui.
- Essa alteração **não** corrige tokens de API inválidos nem adiciona indicadores que a fonte não entrega. O modelo permanece **INCONCLUSIVO** sem dados suficientes.
