# Calendário — planejamento editorial de atividades

Painel visual de planejamento: visão anual pelos destaques de cada dia, visão mensal ampliada e um painel diário com a lista completa de atividades.

Next.js 16 (App Router, React 19) · Tailwind CSS 4 · Firebase (Auth, Firestore, Cloud Messaging) · PWA.

## Rodando

```bash
npm install
cp .env.example .env.local   # preencha as chaves
npm run dev
```

## Funcionalidades

- **Visão anual** (`/year/2026`): 12 meses, dias com destaque preenchidos em vermelho e índice de destaques por mês.
- **Visão mensal** (`/month/2026/12`): grade ampliada com título do destaque e contagem por status em cada dia.
- **Painel do dia** (`?dia=2026-12-07`): adicionar, editar, reordenar, excluir com desfazer, filtrar por status, lembrete e destaque do dia (um por dia).
- **Status**: A fazer, Em andamento, Pausado, Feito.
- **Google Calendar (opcional)**: em Ajustes, conecte com o Google para importar eventos (mês/ano/dia) e enviar atividades. Sem conexão, o app funciona normalmente.
- **Lembretes soltos**: notas que ficam numa faixa discreta abaixo do cabeçalho, fora do kanban e do calendário. Podem notificar uma vez, todo dia ou toda semana.
- **PWA + notificações**: instalável; lembretes com horário disparam notificação no dispositivo. O app se atualiza sozinho a cada deploy (o `/sw.js` leva a versão do build e a página recarrega quando não há edição em andamento).

## Firebase (projeto `calendar-4f8d3`)

Já configurado: app web, login por email/senha e Google, Firestore com as regras de `firestore.rules`, chave VAPID do Cloud Messaging, Google Calendar API e escopo `calendar.events` na tela de consentimento OAuth.

### Pendente: push com o app fechado

O envio pelo servidor (`/api/push/test` e `/api/reminders/dispatch`) usa o Firebase Admin SDK e precisa de uma chave de conta de serviço. A criação de chaves está bloqueada pela política da organização no Google Cloud (`iam.disableServiceAccountKeyCreation`). Enquanto isso, os lembretes funcionam com o app aberto ou em segundo plano.

Para liberar:

1. No Google Cloud, em **IAM e administrador > Políticas da organização**, permita a criação de chaves para o projeto (ou peça ao administrador).
2. Firebase > Configurações do projeto > Contas de serviço > **Gerar nova chave privada**.
3. Preencha `FIREBASE_ADMIN_CLIENT_EMAIL` e `FIREBASE_ADMIN_PRIVATE_KEY` em `.env.local`, e defina um `CRON_SECRET`.
4. Agende uma chamada a cada 5 minutos para `GET /api/reminders/dispatch` com `Authorization: Bearer <CRON_SECRET>` (por exemplo, cron-job.org ou Vercel Cron em plano Pro).

### Google Calendar e o aviso “app não verificado”

O escopo `calendar.events` é sensível. Até o app passar pela verificação do Google, quem conectar verá a tela “o Google não verificou este app” (clicar em *Avançado > Acessar*). O limite é de 100 usuários.

## Estrutura

- `src/app` — rotas (`login`, `(app)/year`, `(app)/month`, `(app)/settings`, `api/*`, manifest e ícones)
- `src/components` — calendário, painel do dia, ajustes, UI
- `src/lib` — Firebase, atividades, datas, Google Calendar, push
- `design-system/MASTER.md` — paleta, tipografia, status e regras de motion
- `src/app/sw.js/route.ts` — service worker versionado (shell offline, push, clique na notificação, atualização automática)
