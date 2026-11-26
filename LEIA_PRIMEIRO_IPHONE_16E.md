# Math Investing v5.5 — aplicativo instalável no iPhone 16e

Esta edição prepara o projeto como **PWA (Progressive Web App)**, com ícone, tela inteira/standalone no iOS, manifesto, proteção da barra inferior e da área do notch, e página offline. **Não é um arquivo IPA**, não se instala por Arquivos e não foi publicada na App Store.

## O que já está pronto
- Ícone próprio `public/icon-180.png`, 192 e 512 px; manifesto instalável em `public/manifest.webmanifest`.
- Visual de app na Tela de Início, sem barra de URL ao abrir.
- Ajustes de safe area do iPhone em `src/ios-app.css`.
- Service worker seguro: **não armazena cotações nem respostas das APIs**. Sem internet, exibe aviso, não cotações obsoletas.
- `render.yaml` para publicar React + API Node no **mesmo domínio HTTPS**, sem CORS nem servidor Windows ligado.

## Publicar — necessário para usar fora do PC
1. Crie um **repositório privado** no GitHub com o conteúdo da pasta `math-investing`. Não envie `.env` nem `node_modules`! A `.gitignore` já exclui `.env`.
2. No Render, crie um novo **Blueprint** a partir do repositório; confira o `render.yaml`. Ou crie um Web Service com runtime Docker, tipo pago com serviço sempre disponível se desejar atualizações contínuas.
3. No Render > Environment, configure **BRAPI_API_KEY**, e outros tokens opcionais; **nunca** inclua segredos no front-end nem no repositório. `DATABASE_URL` é opcional para partes da aplicação, mas recursos dependentes de PostgreSQL precisam de banco hospedado e migrações apropriadas.
4. Faça o deploy; teste `https://SEU-DOMINIO/api/health` e `https://SEU-DOMINIO/api/status` e confira o Radar.
5. No iPhone 16e, abra `https://SEU-DOMINIO` no **Safari**, toque em **Compartilhar → Adicionar à Tela de Início** e mantenha **Abrir como App da Web** selecionado, se aparecer; toque **Adicionar**. O ícone **Math Investing** surgirá na tela inicial.

## Limites / cuidados
- A aplicação só terá dados reais se as APIs funcionarem com suas credenciais e limites. O selo de análise preliminar da v5.4 permanece; **não é recomendação garantida**.
- A importação da CVM pelo botão é intencionalmente **bloqueada em produção** por segurança; importe localmente, prepare snapshots aprovados e configure armazenamento persistente se desejar demonstrativos na nuvem.
- Sem servidor HTTPS publicado, só funciona enquanto o Node local estiver acessível; `localhost` no iPhone **não** é o computador Windows.
- Não é seguro expor à internet um aplicativo financeiro com dados pessoais sem revisar autenticação e endpoints. A API atual é destinada a testes/uso pessoal: não armazene dados de carteira sensíveis em uma hospedagem pública antes de implementar login e controle de acesso.
- Não foram implementadas notificações push nativas nem publicação na App Store. Para um arquivo `.ipa`/TestFlight, é necessário empacotamento nativo (Capacitor + Xcode + assinatura Apple), caminho separado.

## Desenvolvimento local
```bash
npm install
npm run db:generate
npm run dev
```

## Testes
```bash
npm test
npm run build
```

Se o Safari exibir o site antigo depois do deploy, feche o app e abra novamente.
