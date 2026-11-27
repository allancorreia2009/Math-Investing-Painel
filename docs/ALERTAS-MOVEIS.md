# Alertas de oportunidades no celular

## Estado atual

A entrega está **incompleta**: o projeto ainda não cria contas, confirma e-mails, registra inscrições push nem envia notificações. Não existe monitoramento automático ativo. O service worker já sabe exibir um push recebido, e `server/intelligence/opportunity-alert.js` contém uma triagem inicial testada, mas essa função ainda não está conectada a uma rotina de envio.

## Infraestrutura necessária

- Um serviço de autenticação com e-mail e senha, confirmação de e-mail, recuperação de senha e proteção contra abuso. Nunca pedir a senha do Gmail; o usuário escolhe uma senha própria para este site. Também é possível integrar login Google posteriormente.
- Um PostgreSQL persistente para usuários, preferências, inscrições push e histórico de envio, com autorização por usuário e controle de duplicatas.
- Chaves VAPID para Web Push mantidas no servidor; uma tela para consentimento explícito, ativação e cancelamento por aparelho; remoção de inscrições expiradas.
- Uma função agendada no Netlify ou serviço externo para executar o Radar em lotes e enviar notificações. As funções agendadas possuem tempo limitado e só executam em publicações de produção. Em escala, será necessário dividir a carga e lidar com limites dos provedores.
- Um endereço HTTPS publicado e configuração de envio e confirmação de e-mail. As notificações do iPhone exigem iOS/iPadOS 16.4 ou posterior e o site instalado na Tela de Início; a permissão deve ser solicitada após uma ação do usuário.

O alerta deve ser apresentado como sinal para estudo, com cotação, data, fontes, fatores e riscos; não deve prometer lucro ou afirmar que a compra é garantida. O gatilho preparado exige avaliação completa, cotação recente, ausência de bloqueio no balanço e fatores favoráveis identificados. Mesmo assim, não é recomendação personalizada.
