-- =============================================================================
-- Sincro · Migração 2: atendimentos (agenda)
--
-- Um atendimento pode ser avulso (sem paciente, só um título) ou vinculado a
-- uma paciente. Valor, taxa e prazo de recebimento são COPIADOS no momento da
-- marcação: mudar o preço do serviço ou a taxa do canal depois não altera o
-- histórico. O banco calcula a taxa, o líquido e a data prevista de
-- recebimento, para que tela, resumo financeiro e calculadora nunca discordem.
-- =============================================================================

create type public.appointment_modality as enum ('in_person', 'online');
create type public.appointment_status as enum ('scheduled', 'done', 'no_show', 'cancelled');
comment on type public.appointment_status is 'scheduled = agendado; done = realizado; no_show = falta; cancelled = cancelado';

create table public.appointments (
  id                   uuid primary key default gen_random_uuid(),
  workspace_id         uuid not null references public.workspaces (id) on delete cascade,
  patient_id           uuid,
  title                text check (title is null or char_length(btrim(title)) between 1 and 120),
  service_id           uuid,
  office_id            uuid,
  channel_id           uuid,
  modality             public.appointment_modality not null default 'in_person',
  starts_at            timestamptz not null,
  ends_at              timestamptz not null,
  status               public.appointment_status not null default 'scheduled',
  -- Valores copiados na marcação (centavos e pontos-base).
  price_cents          integer not null check (price_cents between 0 and 100000000),
  fee_bps              integer not null default 0 check (fee_bps between 0 and 10000),
  fee_fixed_cents      integer not null default 0 check (fee_fixed_cents between 0 and 100000000),
  payout_days          smallint not null default 0 check (payout_days between 0 and 365),
  -- Calculados pelo banco (trigger + coluna gerada).
  fee_cents            integer not null default 0,
  net_cents            integer generated always as (price_cents - fee_cents) stored,
  expected_payment_on  date,
  paid_at              timestamptz,
  notes                text check (notes is null or char_length(notes) <= 500),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (workspace_id, id),
  constraint appointments_time_order check (ends_at > starts_at),
  constraint appointments_max_duration check (ends_at - starts_at <= interval '12 hours'),
  constraint appointments_fee_not_above_price check (fee_cents between 0 and price_cents),
  -- Chaves compostas: nunca apontar para registro de outro espaço.
  foreign key (workspace_id, patient_id) references public.patients (workspace_id, id) on delete set null (patient_id),
  foreign key (workspace_id, service_id) references public.services (workspace_id, id) on delete set null (service_id),
  foreign key (workspace_id, office_id) references public.offices (workspace_id, id) on delete set null (office_id),
  foreign key (workspace_id, channel_id) references public.channels (workspace_id, id) on delete set null (channel_id)
);
comment on table public.appointments is 'Consultas. patient_id nulo = consulta avulsa (usa title). Valores copiados na marcação.';
comment on column public.appointments.paid_at is 'Quando o dinheiro foi recebido. Nulo = ainda não recebido.';
comment on column public.appointments.expected_payment_on is 'Data da consulta no fuso do espaço + payout_days do canal.';

create index appointments_workspace_starts_idx on public.appointments (workspace_id, starts_at);
create index appointments_patient_idx on public.appointments (workspace_id, patient_id, starts_at desc);
create index appointments_expected_payment_idx on public.appointments (workspace_id, expected_payment_on)
  where paid_at is null and status <> 'cancelled';

-- -----------------------------------------------------------------------------
-- Cálculos e regras de integridade
-- -----------------------------------------------------------------------------
create function private.appointment_compute()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz text;
begin
  -- Avulsa precisa de título; vinculada pode ter título opcional.
  if new.patient_id is null and (new.title is null or btrim(new.title) = '') then
    if tg_op = 'INSERT' then
      raise exception 'Consulta avulsa precisa de um título.' using errcode = '23514';
    end if;
    -- Paciente apagada depois: preserva um título neutro para o histórico.
    new.title := 'Paciente removida';
  end if;

  -- Taxa: percentual arredondado ao centavo + valor fixo, nunca acima do preço.
  new.fee_cents := least(
    new.price_cents,
    round(new.price_cents::numeric * new.fee_bps / 10000)::integer + new.fee_fixed_cents
  );

  select w.timezone into tz from public.workspaces w where w.id = new.workspace_id;
  new.expected_payment_on := (new.starts_at at time zone coalesce(tz, 'America/Sao_Paulo'))::date + new.payout_days;
  return new;
end;
$$;

create trigger appointments_compute before insert or update on public.appointments
  for each row execute function private.appointment_compute();
create trigger appointments_set_updated_at before update on public.appointments
  for each row execute function private.set_updated_at();
create trigger appointments_audit after insert or update or delete on public.appointments
  for each row execute function private.audit_row();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.appointments enable row level security;

create policy "membros leem" on public.appointments for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros criam" on public.appointments for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros alteram" on public.appointments for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));
-- Apagar de vez só depois de cancelada (dois passos).
create policy "membros apagam canceladas" on public.appointments for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)) and status = 'cancelled');

revoke all on public.appointments from anon, authenticated;
grant select on public.appointments to authenticated;
grant insert (workspace_id, patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at,
              status, price_cents, fee_bps, fee_fixed_cents, payout_days, paid_at, notes)
  on public.appointments to authenticated;
grant update (patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at,
              status, price_cents, fee_bps, fee_fixed_cents, payout_days, paid_at, notes)
  on public.appointments to authenticated;
grant delete on public.appointments to authenticated;
