# Publicação no Netlify

1. Envie o projeto para um repositório Git e conecte-o ao Netlify em **Add new site → Import an existing project**. A publicação deve ser feita a partir do código-fonte: arrastar apenas a pasta `dist` não instala a API.
2. O arquivo `netlify.toml` configura a compilação, a pasta publicada e a função `/api/*`. Use Node 20 e mantenha o lockfile no repositório.
3. Em **Site configuration → Environment variables**, configure as chaves necessárias para os serviços que deseja usar: `BRAPI_API_KEY`, `FRED_API_KEY` e, opcionalmente, `AWESOME_API_KEY`. Nunca publique o arquivo `.env` ou coloque chaves no código do frontend. Dados dependem da disponibilidade e das permissões de cada provedor.
4. Para guardar os snapshots de análise, configure `DATABASE_URL` com um PostgreSQL acessível pelo Netlify e aplique as migrações com `npm run db:deploy` a partir de um ambiente autorizado. Sem banco, as páginas de mercado continuam disponíveis, mas o histórico persistido de análises não.
5. Publique e verifique `/api/health`, `/api/assets` e a página inicial no domínio gerado. Use os logs de Functions para diagnosticar falhas dos provedores.

## Limitações

- A carteira é salva no navegador; não sincroniza entre dispositivos.
- Os arquivos JSON da CVM existentes em `data/cvm` são incluídos na função. Para atualizá-los, execute o importador localmente e publique novamente os arquivos resultantes. O botão de importação local não funciona no Netlify, pois a função não possui armazenamento persistente.
- `MONITOR_ENABLED` depende de um processo contínuo e não executa no Netlify Functions. Para monitoramento periódico persistente, é necessário um serviço ou agendador externo com banco de dados.
- Cache, fila de requisições e limites de acesso em memória são locais a cada instância, não compartilhados. Consultas demoradas podem exceder o limite do plano de Functions; cotações e indicadores dependem das APIs externas.
- O projeto não foi publicado automaticamente. Não exponha o site publicamente sem considerar que as rotas de API não possuem autenticação e podem consumir as franquias das suas chaves.
