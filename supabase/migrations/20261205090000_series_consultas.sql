-- =============================================================================
-- Sincro · Migração 3: consultas recorrentes
--
-- Uma série agrupa as consultas criadas de uma vez ("toda terça às 14h").
-- Cada ocorrência continua sendo uma linha comum em appointments, com valores
-- copiados como qualquer consulta: editar ou cancelar uma não mexe nas outras.
-- A série só guarda o intervalo, para mostrar "semanal" ou "quinzenal" e
-- permitir alterar "esta e as próximas".
-- =============================================================================

create table public.appointment_series (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  interval_weeks  smallint not null check (interval_weeks between 1 and 4),
  created_at      timestamptz not null default now(),
  unique (workspace_id, id)
);
comment on table public.appointment_series is 'Série de consultas recorrentes. interval_weeks: 1 = semanal, 2 = quinzenal.';

create trigger appointment_series_audit after insert or update or delete on public.appointment_series
  for each row execute function private.audit_row();

alter table public.appointment_series enable row level security;

create policy "membros leem" on public.appointment_series for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros criam" on public.appointment_series for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros apagam" on public.appointment_series for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)));

revoke all on public.appointment_series from anon, authenticated;
grant select, delete on public.appointment_series to authenticated;
grant insert (workspace_id, interval_weeks) on public.appointment_series to authenticated;

-- -----------------------------------------------------------------------------
-- Vínculo da consulta com a série (chave composta: nunca de outro espaço)
-- -----------------------------------------------------------------------------
alter table public.appointments add column series_id uuid;
alter table public.appointments
  add constraint appointments_series_fk foreign key (workspace_id, series_id)
  references public.appointment_series (workspace_id, id) on delete set null (series_id);
comment on column public.appointments.series_id is 'Série recorrente de origem. Nulo = consulta única.';

create index appointments_series_idx on public.appointments (workspace_id, series_id, starts_at)
  where series_id is not null;

grant insert (series_id) on public.appointments to authenticated;
