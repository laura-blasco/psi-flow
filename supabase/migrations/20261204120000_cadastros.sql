-- =============================================================================
-- Sincro · Migração 1: cadastros
--
-- Consultórios (com custos recorrentes), serviços, canais de origem e pacientes
-- (perfil com links e comentários). Mesmo padrão da fundação:
--   * toda tabela tem workspace_id e RLS via private.is_workspace_member();
--   * chaves estrangeiras compostas (workspace_id, id) impedem que um registro
--     aponte para outro de um espaço diferente, mesmo com um bug no código;
--   * workspace_id e colunas de controle não podem ser alterados pelo cliente;
--   * dinheiro em centavos inteiros; percentuais em pontos-base (2,9% = 290);
--   * cadastros são arquivados (archived_at) em vez de apagados, para não
--     quebrar o histórico de atendimentos da etapa 2.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.office_kind as enum ('own', 'hourly', 'virtual');
comment on type public.office_kind is 'own = sala própria/alugada; hourly = sublocada por hora; virtual = atendimento online';

create type public.cost_kind as enum ('fixed', 'variable');
create type public.cost_recurrence as enum ('monthly', 'yearly');

create type public.channel_kind as enum ('private', 'platform', 'insurance');
comment on type public.channel_kind is 'private = particular; platform = intermediador; insurance = plano de saúde';

create type public.patient_link_kind as enum ('document', 'useful');

-- -----------------------------------------------------------------------------
-- Consultórios
-- -----------------------------------------------------------------------------
create table public.offices (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete cascade,
  name               text not null check (char_length(btrim(name)) between 1 and 80),
  kind               public.office_kind not null default 'own',
  hourly_rate_cents  integer check (hourly_rate_cents is null or hourly_rate_cents between 0 and 100000000),
  address            text check (address is null or char_length(address) <= 300),
  archived_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (workspace_id, id),
  -- Valor por hora só faz sentido em sala sublocada por hora.
  constraint offices_hourly_rate_only_hourly check (kind = 'hourly' or hourly_rate_cents is null)
);
comment on table public.offices is 'Locais de atendimento. "Online" é um consultório virtual sem custo de sala.';

-- -----------------------------------------------------------------------------
-- Custos recorrentes (de um consultório ou gerais: CRP, contador, software)
-- -----------------------------------------------------------------------------
create table public.costs (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  office_id     uuid,
  description   text not null check (char_length(btrim(description)) between 1 and 120),
  amount_cents  integer not null check (amount_cents between 1 and 100000000),
  kind          public.cost_kind not null default 'fixed',
  recurrence    public.cost_recurrence not null default 'monthly',
  due_day       smallint check (due_day is null or due_day between 1 and 31),
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, office_id) references public.offices (workspace_id, id) on delete cascade
);
comment on column public.costs.office_id is 'Nulo = custo geral do espaço, não ligado a um consultório.';
comment on column public.costs.kind is 'variable = o valor muda de mês a mês; amount_cents é a estimativa.';

-- -----------------------------------------------------------------------------
-- Serviços
-- -----------------------------------------------------------------------------
create table public.services (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces (id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  duration_minutes  smallint not null default 50 check (duration_minutes between 5 and 600),
  price_cents       integer not null check (price_cents between 0 and 100000000),
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (workspace_id, id)
);
comment on column public.services.price_cents is 'Valor padrão. O atendimento copia o valor no momento da marcação.';

-- -----------------------------------------------------------------------------
-- Canais de origem: particular, intermediador (plataforma) ou plano de saúde
-- -----------------------------------------------------------------------------
create table public.channels (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces (id) on delete cascade,
  name             text not null check (char_length(btrim(name)) between 1 and 80),
  kind             public.channel_kind not null default 'private',
  fee_bps          integer not null default 0 check (fee_bps between 0 and 10000),
  fee_fixed_cents  integer not null default 0 check (fee_fixed_cents between 0 and 100000000),
  payout_days      smallint not null default 0 check (payout_days between 0 and 365),
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (workspace_id, id)
);
comment on column public.channels.fee_bps is 'Taxa percentual em pontos-base: 2,9% = 290.';
comment on column public.channels.payout_days is 'Dias entre o atendimento e o dinheiro cair na conta.';

-- -----------------------------------------------------------------------------
-- Pacientes: perfil. Só o nome é obrigatório. Dado pessoal sensível (LGPD).
-- -----------------------------------------------------------------------------
create table public.patients (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  full_name     text not null check (char_length(btrim(full_name)) between 1 and 160),
  phone         text check (phone is null or char_length(phone) <= 40),
  email         text check (email is null or (char_length(email) <= 254 and email like '%_@_%')),
  address       text check (address is null or char_length(address) <= 300),
  summary       text check (summary is null or char_length(summary) <= 2000),
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, id)
);
comment on table public.patients is 'Perfil da paciente. Dado sensível: nunca registrar em logs.';

create table public.patient_links (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null,
  patient_id    uuid not null,
  kind          public.patient_link_kind not null default 'document',
  label         text not null check (char_length(btrim(label)) between 1 and 120),
  -- Só http(s): bloqueia javascript:, data: e afins já no banco.
  url           text not null check (char_length(url) <= 2000 and url ~* '^https?://[^\s/]+'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (workspace_id) references public.workspaces (id) on delete cascade,
  foreign key (workspace_id, patient_id) references public.patients (workspace_id, id) on delete cascade
);
comment on table public.patient_links is 'Links para documentos (Drive, OneDrive) e links úteis. O Sincro guarda o link, não o arquivo.';

create table public.patient_notes (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null,
  patient_id    uuid not null,
  body          text not null check (char_length(btrim(body)) between 1 and 5000),
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (workspace_id) references public.workspaces (id) on delete cascade,
  foreign key (workspace_id, patient_id) references public.patients (workspace_id, id) on delete cascade
);
comment on table public.patient_notes is 'Comentários datados sobre a paciente. Regra de guarda (prontuário x administrativo) a definir.';

-- -----------------------------------------------------------------------------
-- Índices (listas sempre filtram por espaço)
-- -----------------------------------------------------------------------------
create index offices_workspace_idx on public.offices (workspace_id, name);
create index costs_workspace_office_idx on public.costs (workspace_id, office_id);
create index services_workspace_idx on public.services (workspace_id, name);
create index channels_workspace_idx on public.channels (workspace_id, name);
create index patients_workspace_name_idx on public.patients (workspace_id, full_name);
create index patient_links_patient_idx on public.patient_links (workspace_id, patient_id);
create index patient_notes_patient_idx on public.patient_notes (workspace_id, patient_id, created_at desc);
create index patient_notes_created_by_idx on public.patient_notes (created_by);

-- -----------------------------------------------------------------------------
-- updated_at e auditoria (só nomes de campos, nunca valores)
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['offices', 'costs', 'services', 'channels', 'patients', 'patient_links', 'patient_notes']
  loop
    execute format('create trigger %1$s_set_updated_at before update on public.%1$I
                      for each row execute function private.set_updated_at()', t);
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$I
                      for each row execute function private.audit_row()', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.offices       enable row level security;
alter table public.costs         enable row level security;
alter table public.services      enable row level security;
alter table public.channels      enable row level security;
alter table public.patients      enable row level security;
alter table public.patient_links enable row level security;
alter table public.patient_notes enable row level security;

-- Membros do espaço leem, criam e alteram. with check impede mover um
-- registro para um espaço do qual a pessoa não faz parte.
do $$
declare
  t text;
begin
  foreach t in array array['offices', 'costs', 'services', 'channels', 'patients', 'patient_links', 'patient_notes']
  loop
    execute format('create policy "membros leem" on public.%I for select to authenticated
                      using ((select private.is_workspace_member(workspace_id)))', t);
    execute format('create policy "membros criam" on public.%I for insert to authenticated
                      with check ((select private.is_workspace_member(workspace_id)))', t);
    execute format('create policy "membros alteram" on public.%I for update to authenticated
                      using ((select private.is_workspace_member(workspace_id)))
                      with check ((select private.is_workspace_member(workspace_id)))', t);
  end loop;
end;
$$;

-- Exclusão definitiva:
--  * custos, links e comentários podem ser apagados por membros;
--  * paciente só pode ser apagada depois de arquivada (dois passos, evita
--    exclusão acidental de dado sensível);
--  * consultórios, serviços e canais só são arquivados (o histórico depende deles).
create policy "membros apagam" on public.costs for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros apagam" on public.patient_links for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros apagam" on public.patient_notes for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros apagam arquivadas" on public.patients for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)) and archived_at is not null);

-- -----------------------------------------------------------------------------
-- Privilégios mínimos. workspace_id, ids e datas de controle nunca são
-- alterados pelo cliente (só as colunas listadas em "update").
-- -----------------------------------------------------------------------------
revoke all on public.offices, public.costs, public.services, public.channels,
              public.patients, public.patient_links, public.patient_notes from anon, authenticated;

grant select on public.offices, public.costs, public.services, public.channels,
                public.patients, public.patient_links, public.patient_notes to authenticated;

grant insert (workspace_id, name, kind, hourly_rate_cents, address) on public.offices to authenticated;
grant insert (workspace_id, office_id, description, amount_cents, kind, recurrence, due_day) on public.costs to authenticated;
grant insert (workspace_id, name, duration_minutes, price_cents) on public.services to authenticated;
grant insert (workspace_id, name, kind, fee_bps, fee_fixed_cents, payout_days) on public.channels to authenticated;
grant insert (workspace_id, full_name, phone, email, address, summary) on public.patients to authenticated;
grant insert (workspace_id, patient_id, kind, label, url) on public.patient_links to authenticated;
grant insert (workspace_id, patient_id, body) on public.patient_notes to authenticated;

grant update (name, kind, hourly_rate_cents, address, archived_at) on public.offices to authenticated;
grant update (office_id, description, amount_cents, kind, recurrence, due_day, archived_at) on public.costs to authenticated;
grant update (name, duration_minutes, price_cents, archived_at) on public.services to authenticated;
grant update (name, kind, fee_bps, fee_fixed_cents, payout_days, archived_at) on public.channels to authenticated;
grant update (full_name, phone, email, address, summary, archived_at) on public.patients to authenticated;
grant update (kind, label, url) on public.patient_links to authenticated;
grant update (body) on public.patient_notes to authenticated;

grant delete on public.costs, public.patients, public.patient_links, public.patient_notes to authenticated;

-- O autor do comentário é sempre quem está logado (não dá para assinar por outra pessoa).
create function private.force_note_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_by := (select auth.uid());
  return new;
end;
$$;

create trigger patient_notes_force_author before insert on public.patient_notes
  for each row execute function private.force_note_author();

-- -----------------------------------------------------------------------------
-- Ponto de partida para quem se cadastra: consultório "Online" e canal
-- "Particular", para marcar a primeira consulta sem configurar nada.
-- -----------------------------------------------------------------------------
create function private.seed_workspace(target_workspace uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.offices (workspace_id, name, kind) values (target_workspace, 'Online', 'virtual');
  insert into public.channels (workspace_id, name, kind) values (target_workspace, 'Particular', 'private');
$$;
revoke all on function private.seed_workspace(uuid) from public;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  display_name text := nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '');
  new_workspace_id uuid;
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(display_name, 120));

  insert into public.workspaces (name)
  values (coalesce(left(display_name, 120), 'Meu consultório'))
  returning id into new_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_workspace_id, new.id, 'owner');

  perform private.seed_workspace(new_workspace_id);

  return new;
end;
$$;

-- Espaços que já existiam também recebem o ponto de partida.
do $$
declare
  ws uuid;
begin
  for ws in select id from public.workspaces where deleted_at is null loop
    perform private.seed_workspace(ws);
  end loop;
end;
$$;
