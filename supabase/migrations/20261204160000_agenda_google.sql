-- =============================================================================
-- Sincro · Migração 2b: agendas externas (Google Agenda; Microsoft depois)
--
-- Direção (decidida em 2026-12-04): mão única.
--   * O Sincro ENVIA os atendimentos para uma agenda "Sincro" criada na conta
--     Google da psicóloga (cria, altera e apaga eventos).
--   * O Sincro LÊ apenas os horários ocupados (free/busy) da agenda principal,
--     para mostrar na agenda do app. Não lê títulos nem detalhes de eventos.
--
-- Segurança:
--   * Tokens ficam criptografados (AES-256-GCM) pela aplicação, com chave que
--     só existe no servidor. As colunas de token não têm grant para o papel
--     authenticated: nem a própria dona lê o texto cifrado pela API.
--   * Gravação de tokens e o envio ao Google são feitos pelo servidor com a
--     chave secreta do Supabase, sempre filtrando por workspace_id.
--   * Nenhum dado de paciente é guardado aqui.
-- =============================================================================

create type public.calendar_provider as enum ('google', 'microsoft');
create type public.calendar_connection_status as enum ('active', 'needs_reconnect');
create type public.calendar_title_mode as enum ('generic', 'initials');
comment on type public.calendar_title_mode is
  'generic = "Atendimento" (padrão, nenhum dado de paciente sai do Sincro); initials = "Atendimento · J. P."';

-- -----------------------------------------------------------------------------
-- Conexões: uma por pessoa, espaço e provedor
-- -----------------------------------------------------------------------------
create table public.calendar_connections (
  id                        uuid primary key default gen_random_uuid(),
  workspace_id              uuid not null references public.workspaces (id) on delete cascade,
  user_id                   uuid not null references auth.users (id) on delete cascade,
  provider                  public.calendar_provider not null,
  account_email             text check (account_email is null or char_length(account_email) <= 254),
  status                    public.calendar_connection_status not null default 'active',
  -- Agenda secundária "Sincro" criada pelo app na conta da pessoa.
  external_calendar_id      text check (external_calendar_id is null or char_length(external_calendar_id) <= 1024),
  title_mode                public.calendar_title_mode not null default 'generic',
  push_enabled              boolean not null default true,
  busy_enabled              boolean not null default true,
  granted_scopes            text[] not null default '{}',
  -- Segredos: texto cifrado "v1.<iv>.<dados>", nunca o token puro.
  refresh_token_encrypted   text not null check (refresh_token_encrypted like 'v1.%'),
  access_token_encrypted    text check (access_token_encrypted is null or access_token_encrypted like 'v1.%'),
  access_token_expires_at   timestamptz,
  -- Só um código curto (ex.: "http_403"), nunca mensagens com dados.
  last_error                text check (last_error is null or char_length(last_error) <= 60),
  last_synced_at            timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, user_id, provider)
);
comment on table public.calendar_connections is
  'Conexão com agenda externa. Tokens cifrados pela aplicação; colunas de token sem acesso pela API do cliente.';

-- -----------------------------------------------------------------------------
-- Vínculo atendimento ↔ evento externo, que também serve de fila de envio
-- -----------------------------------------------------------------------------
create table public.appointment_calendar_events (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete cascade,
  connection_id      uuid not null,
  -- Nulo = o atendimento foi apagado: o evento externo precisa ser removido.
  appointment_id     uuid,
  external_event_id  text check (external_event_id is null or char_length(external_event_id) <= 1024),
  etag               text check (etag is null or char_length(etag) <= 200),
  pending            boolean not null default true,
  -- Incrementa a cada mudança; o envio só baixa "pending" se nada mudou no meio.
  revision           integer not null default 1,
  attempts           smallint not null default 0,
  next_attempt_at    timestamptz not null default now(),
  last_error         text check (last_error is null or char_length(last_error) <= 60),
  synced_at          timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (connection_id, appointment_id),
  foreign key (workspace_id, connection_id)
    references public.calendar_connections (workspace_id, id) on delete cascade,
  foreign key (workspace_id, appointment_id)
    references public.appointments (workspace_id, id) on delete set null (appointment_id)
);
comment on table public.appointment_calendar_events is
  'Evento externo de cada atendimento por conexão. pending = falta enviar a última versão.';

create index calendar_connections_user_idx on public.calendar_connections (user_id);
create index appointment_calendar_events_queue_idx on public.appointment_calendar_events (workspace_id, next_attempt_at)
  where pending;
create index appointment_calendar_events_appointment_idx on public.appointment_calendar_events (workspace_id, appointment_id);
create index appointment_calendar_events_connection_idx on public.appointment_calendar_events (workspace_id, connection_id);

-- -----------------------------------------------------------------------------
-- updated_at e auditoria (só nomes de campos, nunca valores)
-- -----------------------------------------------------------------------------
create trigger calendar_connections_set_updated_at before update on public.calendar_connections
  for each row execute function private.set_updated_at();
create trigger appointment_calendar_events_set_updated_at before update on public.appointment_calendar_events
  for each row execute function private.set_updated_at();
create trigger calendar_connections_audit after insert or update or delete on public.calendar_connections
  for each row execute function private.audit_row();

-- -----------------------------------------------------------------------------
-- Fila: marcar como pendente quando o atendimento muda
-- -----------------------------------------------------------------------------
create function private.enqueue_calendar_event(target_workspace uuid, target_appointment uuid, target_connection uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.appointment_calendar_events (workspace_id, connection_id, appointment_id)
  values (target_workspace, target_connection, target_appointment)
  on conflict (connection_id, appointment_id) do update
    set pending = true,
        revision = public.appointment_calendar_events.revision + 1,
        attempts = 0,
        next_attempt_at = now(),
        last_error = null;
$$;
revoke all on function private.enqueue_calendar_event(uuid, uuid, uuid) from public;

create function private.appointment_calendar_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  conn uuid;
begin
  if tg_op = 'UPDATE'
     and (new.starts_at, new.ends_at, new.status, new.modality, new.patient_id, new.title, new.office_id)
         is not distinct from
         (old.starts_at, old.ends_at, old.status, old.modality, old.patient_id, old.title, old.office_id) then
    return new; -- só valores, pagamento etc.: nada muda no evento
  end if;

  for conn in
    select c.id from public.calendar_connections c
     where c.workspace_id = new.workspace_id and c.status = 'active' and c.push_enabled
  loop
    -- Consulta criada já cancelada não vira evento.
    if tg_op = 'INSERT' and new.status = 'cancelled' then
      continue;
    end if;
    perform private.enqueue_calendar_event(new.workspace_id, new.id, conn);
  end loop;
  return new;
end;
$$;

-- AFTER: roda depois de appointments_compute (BEFORE) já ter preenchido o título.
create trigger appointments_calendar_sync after insert or update on public.appointments
  for each row execute function private.appointment_calendar_changed();

-- Atendimento apagado de vez: o vínculo fica com appointment_id nulo (FK);
-- aqui só marcamos como pendente para o servidor apagar o evento externo.
create function private.appointment_calendar_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.appointment_calendar_events
     set pending = true, revision = revision + 1, attempts = 0, next_attempt_at = now()
   where workspace_id = old.workspace_id and appointment_id = old.id;
  return old;
end;
$$;

create trigger appointments_calendar_delete before delete on public.appointments
  for each row execute function private.appointment_calendar_deleted();

-- Conexão nova, reconectada, reativada, com agenda recriada ou com outro
-- formato de título: reenviar os atendimentos de ontem em diante.
create function private.calendar_connection_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  appt uuid;
begin
  if new.status <> 'active' or not new.push_enabled then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and old.status = 'active' and old.push_enabled
     and new.external_calendar_id is not distinct from old.external_calendar_id
     and new.title_mode = old.title_mode then
    return new;
  end if;

  for appt in
    select a.id from public.appointments a
     where a.workspace_id = new.workspace_id
       and a.ends_at >= now() - interval '1 day'
       and a.status <> 'cancelled'
  loop
    perform private.enqueue_calendar_event(new.workspace_id, appt, new.id);
  end loop;
  return new;
end;
$$;

create trigger calendar_connections_enqueue after insert or update on public.calendar_connections
  for each row execute function private.calendar_connection_changed();

revoke all on function private.appointment_calendar_changed() from public;
revoke all on function private.appointment_calendar_deleted() from public;
revoke all on function private.calendar_connection_changed() from public;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.calendar_connections enable row level security;
alter table public.appointment_calendar_events enable row level security;

-- Cada pessoa vê e ajusta só a própria conexão, dentro de um espaço do qual é membro.
create policy "dona lê a própria conexão" on public.calendar_connections for select to authenticated
  using ((select private.is_workspace_member(workspace_id)) and user_id = (select auth.uid()));
create policy "dona ajusta a própria conexão" on public.calendar_connections for update to authenticated
  using ((select private.is_workspace_member(workspace_id)) and user_id = (select auth.uid()))
  with check ((select private.is_workspace_member(workspace_id)) and user_id = (select auth.uid()));
create policy "dona remove a própria conexão" on public.calendar_connections for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)) and user_id = (select auth.uid()));

-- Situação do envio de cada atendimento: membros do espaço consultam.
create policy "membros leem" on public.appointment_calendar_events for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

-- Privilégios mínimos. Sem insert pelo cliente: a conexão nasce no servidor,
-- depois do retorno do Google. Colunas de token: nenhum acesso.
revoke all on public.calendar_connections, public.appointment_calendar_events from anon, authenticated;
grant select (id, workspace_id, user_id, provider, account_email, status, external_calendar_id, title_mode,
              push_enabled, busy_enabled, granted_scopes, last_error, last_synced_at, created_at, updated_at)
  on public.calendar_connections to authenticated;
grant update (title_mode, push_enabled, busy_enabled) on public.calendar_connections to authenticated;
grant delete on public.calendar_connections to authenticated;
grant select (id, workspace_id, connection_id, appointment_id, pending, attempts, last_error, synced_at)
  on public.appointment_calendar_events to authenticated;
