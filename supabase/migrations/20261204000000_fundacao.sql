-- =============================================================================
-- Sincro · Migração 0: fundação multi-inquilino
--
-- Todo dado de negócio pertence a um "espaço de trabalho" (workspace). Hoje cada
-- psicóloga tem o seu; no futuro uma clínica terá vários membros. O isolamento
-- entre espaços é garantido pelo próprio Postgres (RLS), não só pelo código.
-- =============================================================================

-- Funções auxiliares ficam num schema que NÃO é exposto pela API do Supabase.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Defesa em profundidade: o papel anônimo não acessa nada no schema public.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;

-- -----------------------------------------------------------------------------
-- Utilitário: mantém updated_at sempre correto
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Espaços de trabalho e membros
-- -----------------------------------------------------------------------------
create type public.workspace_role as enum ('owner', 'member');

create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  timezone    text not null default 'America/Sao_Paulo',
  currency    char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
comment on table public.workspaces is 'Conta de uma profissional ou clínica. Raiz do isolamento de dados.';

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         public.workspace_role not null default 'member',
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_id_idx on public.workspace_members (user_id);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (full_name is null or char_length(full_name) <= 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger workspaces_set_updated_at before update on public.workspaces
  for each row execute function private.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Funções de autorização usadas nas políticas RLS.
-- security definer evita recursão de RLS ao consultar workspace_members.
-- (select auth.uid()) é avaliado uma vez por consulta, não por linha.
-- -----------------------------------------------------------------------------
create function private.is_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    where m.workspace_id = target_workspace
      and m.user_id = (select auth.uid())
      and w.deleted_at is null
  );
$$;

create function private.is_workspace_owner(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    where m.workspace_id = target_workspace
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
      and w.deleted_at is null
  );
$$;

revoke all on function private.is_workspace_member(uuid) from public;
revoke all on function private.is_workspace_owner(uuid) from public;
grant execute on function private.is_workspace_member(uuid) to authenticated;
grant execute on function private.is_workspace_owner(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Trilha de auditoria: registra QUEM mudou O QUÊ e QUANDO.
-- Guarda só os nomes dos campos alterados, nunca os valores, para não criar
-- uma segunda cópia de dados sensíveis de pacientes.
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id              bigint generated always as identity primary key,
  workspace_id    uuid, -- sem FK de propósito: o registro sobrevive à exclusão do espaço
  actor_id        uuid,
  table_name      text not null,
  record_id       text not null,
  action          text not null check (action in ('insert', 'update', 'delete')),
  changed_fields  text[],
  occurred_at     timestamptz not null default now()
);
create index audit_log_workspace_occurred_idx on public.audit_log (workspace_id, occurred_at desc);

create function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  row_data jsonb := coalesce(new_row, old_row);
  fields text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key)
      into fields
      from jsonb_each(new_row) n
     where n.key not in ('updated_at')
       and n.value is distinct from old_row -> n.key;
    if fields is null then
      return new; -- nada mudou de fato
    end if;
  end if;

  insert into public.audit_log (workspace_id, actor_id, table_name, record_id, action, changed_fields)
  values (
    coalesce((row_data ->> 'workspace_id')::uuid,
             case when tg_table_name = 'workspaces' then (row_data ->> 'id')::uuid end),
    (select auth.uid()),
    tg_table_name,
    coalesce(row_data ->> 'id', row_data ->> 'user_id', ''),
    lower(tg_op),
    fields
  );
  return coalesce(new, old);
end;
$$;

create trigger workspaces_audit after insert or update or delete on public.workspaces
  for each row execute function private.audit_row();
create trigger workspace_members_audit after insert or update or delete on public.workspace_members
  for each row execute function private.audit_row();

-- -----------------------------------------------------------------------------
-- Cadastro: toda nova usuária ganha um perfil e um espaço de trabalho próprio.
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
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

  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;
alter table public.profiles          enable row level security;
alter table public.audit_log         enable row level security;

-- workspaces: membros leem; só a dona altera. Criação e exclusão não são
-- feitas pelo cliente (criação vem do cadastro; exclusão é processo próprio).
create policy "membros leem o espaço"
  on public.workspaces for select to authenticated
  using ((select private.is_workspace_member(id)));

create policy "dona altera o espaço"
  on public.workspaces for update to authenticated
  using ((select private.is_workspace_owner(id)))
  with check ((select private.is_workspace_owner(id)));

-- workspace_members: cada membro vê quem está no mesmo espaço.
create policy "membros veem membros do espaço"
  on public.workspace_members for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

-- profiles: cada pessoa lê e altera só o próprio perfil.
create policy "ler o próprio perfil"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "alterar o próprio perfil"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- audit_log: só a dona do espaço consulta; ninguém escreve pelo cliente.
create policy "dona consulta a auditoria"
  on public.audit_log for select to authenticated
  using ((select private.is_workspace_owner(workspace_id)));

-- Privilégios mínimos para o papel autenticado (RLS filtra as linhas).
revoke all on public.workspaces, public.workspace_members, public.profiles, public.audit_log from authenticated;
grant select on public.workspaces, public.workspace_members, public.audit_log to authenticated;
grant update (name, timezone, currency) on public.workspaces to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
