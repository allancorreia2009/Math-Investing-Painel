# Evolução do Indica Invest

## Referências de produto

| Plataforma | O que aproveitar no Indica |
| --- | --- |
| XP | Organizar produtos por classe de ativo e relacionar risco à carteira e aos objetivos. [Política de investimentos da XP](https://conteudos.xpi.com.br/aprenda-a-investir/relatorios/politicas-de-investimentos/) |
| TradingView | Dar ao usuário controle sobre condição, frequência e destino do alerta. A notificação deve abrir o ativo que disparou a regra. [Alertas do TradingView](https://www.tradingview.com/support/solutions/43000595315-how-to-set-up-alerts/) |
| Status Invest | Conectar posições, indicadores e eventos da carteira em um fluxo único. [Carteira Status Invest](https://statusinvest.com.br/produtos/carteira-de-investimentos) |

## Critérios de qualidade

- **Navegação**. A partir da carteira, o usuário consegue encontrar o ativo, conferir sua cotação e criar ou excluir uma regra pelo teclado ou por toque. Testar também em 320 px e com zoom de 200%.
- **Qualidade dos dados**. Toda justificativa mostra fonte, data e condição acionada. Testar cotação ausente, atrasada, fora do pregão e afetada por desdobramento.
- **Confiabilidade**. Um disparo por regra até o usuário criar outra. Na versão de servidor, repetir o mesmo lote do agendador sem duplicar eventos e medir latência entre a observação e a entrega.
- **Privacidade**. O servidor só recebe os ativos e condições que o usuário decidir sincronizar. Testar com duas contas no mesmo navegador, logout, cancelamento e dispositivo revogado.
- **Pesquisa**. Comparar o desempenho histórico dos critérios com uma referência usando somente dados disponíveis em cada data. Incluir custos, ativos retirados da bolsa e períodos de mercado distintos. Registrar cobertura e falsos positivos.

## Alertas e aplicativo

O painel já tem manifesto e service worker. Em um endereço HTTPS, o Indica pode ser instalado pela opção de instalação do navegador. No iPhone, use Adicionar à Tela de Início. Web Push em apps adicionados à Tela de Início é suportado no iOS 16.4 ou posterior. [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)

**Disponível no painel**. Em Minha carteira, crie um alerta de preço abaixo da meta para reavaliar uma possível entrada ou um alerta acima da meta para revisar uma posição. As regras ficam no navegador e usam as atualizações de cotação enquanto o painel está aberto. O disparo registra a observação e a fonte, quando disponível.

**Para entregar com o app fechado**.

1. Vincular regras e dispositivos a uma conta autenticada. Guardar somente ticker, condição, estado e a inscrição Web Push de cada dispositivo.
2. Pedir permissão após o usuário tocar em Ativar notificações. Registrar a inscrição no backend autorizado. Gerar e manter a chave privada VAPID no ambiente de produção.
3. Agendar a avaliação fora do navegador. No deploy serverless, usar um agendador externo ao processo Express. Agrupar consultas por ticker e persistir eventos com chave única por regra e disparo.
4. Enviar o evento via Web Push, remover inscrições expiradas e abrir o detalhe do alerta ao toque. O service worker atual já recebe eventos de pesquisa, mas precisa de suporte ao formato de meta e ao destino de cada alerta.
5. Validar com a aplicação fechada em um Android, um iPhone e um navegador desktop. Incluir permissão recusada, opt-out, retry e ausência de cotação.

### Alertas baseados em análise

Para **entrada**, reutilizar a avaliação auditada do Radar e exigir balanço verificável, cotação recente, liquidez, comparação histórica e setorial e ausência de impedimento relevante. Exibir os critérios acionados e só entregar quando o estado muda para elegível.

Para **saída**, limitar o monitoramento a posições marcadas pelo usuário. Além da meta de preço, oferecer revisão por rompimento de limite de perda, deterioração auditada da tese ou concentração acima do limite escolhido. Cada evento deve identificar seu motivo. Dados insuficientes devem suspender a avaliação. Nenhum evento executa ordem.
