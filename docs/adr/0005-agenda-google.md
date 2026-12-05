# 0005 · Google Agenda: mão única, escopos mínimos e tokens cifrados

**Status:** aceita · 2026-12-04

**Contexto.** A integração com o Google Agenda é prioridade da Laura (etapa 2b). Atendimentos são dado de saúde
(LGPD): o Google não pode virar uma segunda cópia do consultório. Precisamos deixar espaço para a Microsoft depois.

**Decisão.**

- **Direção:** mão única. O Sincro cria, altera e apaga eventos numa agenda secundária "Sincro" criada pelo app, e lê
  só os horários **ocupados** (free/busy) da agenda principal, para mostrar na agenda do app. Não importamos eventos
  do Google como atendimentos.
- **Escopos:** `calendar.app.created` (só a agenda criada pelo app), `calendar.freebusy` (só livre/ocupado), `openid`
  e `email`. Nada de `calendar` ou `calendar.events`, que dariam acesso a todas as agendas.
- **Privacidade:** título "Atendimento" (ou "Atendimento online"), evento `private`, sem convidados. Iniciais da
  paciente só se a psicóloga escolher; nome completo e título livre de consulta avulsa nunca saem. O nome só é lido
  do banco quando o modo "iniciais" está ligado.
- **Tokens:** AES-256-GCM na aplicação, chave `CALENDAR_TOKEN_KEY` só no servidor, com o id da conexão como dado
  associado (o texto cifrado não serve em outra linha). As colunas de token não têm grant para `authenticated`; só o
  servidor as lê, com `SUPABASE_SECRET_KEY` (`src/lib/supabase/admin.ts`), sempre filtrando por `workspace_id`.
- **OAuth:** fluxo de servidor web com PKCE e `state` num cookie cifrado, httpOnly, de 10 minutos, ligado à usuária.
- **Fila no banco:** `appointment_calendar_events` é o vínculo atendimento ↔ evento e também a fila. Triggers em
  `appointments` e `calendar_connections` marcam pendências; o código das telas de agenda não precisa saber do Google.
  O envio roda com `after()` depois de salvar e ao abrir telas; `revision` evita perder mudança feita durante o envio;
  falhas esperam 1, 2, 4… minutos (até 6 h). Ids de evento determinísticos tornam o reenvio idempotente.
- **Microsoft depois:** o enum `calendar_provider` já tem `microsoft`; tipos neutros em `src/modules/agenda-google/types.ts`.

**Consequências.** Mudanças feitas direto no evento do Google são sobrescritas no próximo envio (o Sincro é a fonte da
verdade). Sem Vercel Cron no plano gratuito, uma pendência que falhou é reenviada na próxima vez que alguém salvar um
atendimento ou abrir a agenda. Para sair do modo de teste do Google (mais de 100 usuárias), o app precisa passar pela
verificação do Google para escopos sensíveis.
