# Notifica Whats

Lembretes via WhatsApp a partir de um dashboard administrativo.
Planejamento e fases em [PLANEJAMENTO.md](PLANEJAMENTO.md).

## Desenvolvimento

Requisitos: Node 24 (`nvm use`) e Docker.

```bash
nvm use
npm install
cp .env.example .env    # preencha os segredos
npm run db:up           # Postgres em 127.0.0.1:5432
npm run db:migrate
npm run admin:create    # cria o admin ou redefine a senha

npm run dev:api         # http://localhost:3001
npm run dev:dashboard   # http://localhost:3000 (em outro terminal)
```

## WhatsApp

No dashboard, em **WhatsApp**, clique em **Conectar** e leia o QR code com o
celular de um **chip dedicado**. A sessão fica em `apps/api/.whatsapp-session`
(no Docker, no volume `whatsapp_session`) e a API reconecta sozinha ao reiniciar.

Essa pasta dá controle do número: não a copie nem a versione. Mantenha só uma
API ligada por sessão.

## Testes

```bash
npm test                  # unitários
npm run test:e2e -w api   # precisa do Postgres; usa o banco notifica_test
npm run lint
npm run build
```

## Produção

**API, banco e HTTPS (VM):** defina no `.env` os segredos e `API_DOMAIN`, depois:

```bash
docker compose up -d --build
docker compose exec api node dist/cli/create-admin.js
```

As migrações são aplicadas quando o container da API inicia.

**Dashboard (Vercel):** use `apps/dashboard` como diretório raiz e defina
`API_URL=https://<API_DOMAIN>`. O valor é lido no build.
