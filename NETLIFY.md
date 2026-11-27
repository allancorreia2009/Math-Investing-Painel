# Publicação no Netlify

1. Envie o projeto para um repositório Git e conecte-o ao Netlify em **Add new site → Import an existing project**. A publicação deve ser feita a partir do código-fonte: arrastar apenas a pasta `dist` não instala a API.
2. O arquivo `netlify.toml` configura a compilação, a pasta publicada e a função `/api/*`. Use Node 20 e mantenha o lockfile no repositório.
3. Em **Site configuration → Environment variables**, configure as chaves necessárias para os serviços que deseja usar: `BRAPI_API_KEY`, `FRED_API_KEY` e, opcionalmente, `AWESOME_API_KEY`. Nunca publique o arquivo `.env` ou coloque chaves no código do frontend. Dados dependem da disponibilidade e das permissões de cada provedor.
4. Para guardar os snapshots de análise, configure `DATABASE_URL` com um PostgreSQL acessível pelo Netlify e aplique as migrações com `npm run db:deploy` a partir de um ambiente autorizado. Sem banco, as páginas de mercado continuam disponíveis, mas o histórico persistido de análises não.
5. Publique e verifique `/api/health`, `/api/assets` e a página inicial no domínio gerado. Use os logs de Functions para diagnosticar falhas dos provedores.

## Login com confirmação de e-mail

Crie um projeto Supabase e ative o provedor de e-mail e senha com confirmação de e-mail obrigatória. Configure a URL do site e as URLs de redirecionamento permitidas para o domínio HTTPS do Netlify. Para entrega a usuários reais, configure um serviço SMTP próprio no Supabase. No Netlify, defina as variáveis de build `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` usando a URL do projeto e a chave pública (anon/publishable), e publique novamente. Essas variáveis são incorporadas ao frontend: **nunca** coloque a chave `service_role` nelas. O login não funciona sem essa configuração. O cadastro não integra automaticamente a carteira local nem ativa notificações push.

Para **Continuar com Google**, crie um cliente OAuth do tipo aplicativo Web no Google Cloud. Adicione a origem HTTPS do site às origens autorizadas e a URL de callback exibida na configuração do provedor Google do Supabase às URIs de redirecionamento autorizadas. No Supabase, habilite o provedor Google e informe o Client ID e o Client Secret; mantenha o segredo fora do código e das variáveis `VITE_`. Inclua também o domínio do Netlify na lista de URLs de redirecionamento permitidas do Supabase. Consulte [a documentação do Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) para as etapas atuais.

## Limitações

- A carteira é salva no navegador; não sincroniza entre dispositivos.
- Os arquivos JSON da CVM existentes em `data/cvm` são incluídos na função. Para atualizá-los, execute o importador localmente e publique novamente os arquivos resultantes. O botão de importação local não funciona no Netlify, pois a função não possui armazenamento persistente.
- `MONITOR_ENABLED` depende de um processo contínuo e não executa no Netlify Functions. Para monitoramento periódico persistente, é necessário um serviço ou agendador externo com banco de dados.
- Cache, fila de requisições e limites de acesso em memória são locais a cada instância, não compartilhados. Consultas demoradas podem exceder o limite do plano de Functions; cotações e indicadores dependem das APIs externas.
- O projeto não foi publicado automaticamente. Não exponha o site publicamente sem considerar que as rotas de API não possuem autenticação e podem consumir as franquias das suas chaves.
