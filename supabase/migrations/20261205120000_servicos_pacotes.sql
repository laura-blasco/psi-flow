-- =============================================================================
-- Sincro · Migração 4: serviços por hora, pacotes e sublocação de sala
--
-- Serviço ganha dois eixos independentes:
--   * kind (o que é): 'session' = atendimento; 'room_rental' = sublocação de
--     sala para outra profissional (entrada sem paciente, ligada a um
--     consultório);
--   * pricing (como cobra): 'per_session' = valor fixo; 'per_hour' = valor da
--     hora × duração; 'package' = N encontros por um valor fechado.
--
-- Pacote contratado (tabela packages) é UMA entrada no financeiro: o valor
-- fechado, com taxa e prazo copiados do canal, pago de uma vez. As consultas
-- que usam o pacote apontam para ele e têm valor zero (o banco exige), para
-- que o dinheiro nunca seja contado duas vezes. O banco também impede usar
-- mais encontros do que o pacote tem (cancelada devolve o encontro; falta
-- consome).
--
-- Mesmo padrão das migrações anteriores: workspace_id + RLS, chaves compostas,
-- dinheiro em centavos, valores copiados no momento da venda/marcação.
-- =============================================================================

create type public.service_kind as enum ('session', 'room_rental');
comment on type public.service_kind is 'session = atendimento; room_rental = sublocação de sala (sem paciente)';

create type public.service_pricing as enum ('per_session', 'per_hour', 'package');
comment on type public.service_pricing is 'per_session = valor fixo; per_hour = valor da hora × duração; package = N encontros por um valor';

-- -----------------------------------------------------------------------------
-- Serviços
-- -----------------------------------------------------------------------------
alter table public.services
  add column kind              public.service_kind not null default 'session',
  add column pricing           public.service_pricing not null default 'per_session',
  add column package_sessions  smallint,
  add column office_id         uuid,
  add constraint services_package_sessions check ((pricing = 'package') = (package_sessions is not null)),
  add constraint services_package_sessions_range check (package_sessions is null or package_sessions between 2 and 100),
  add constraint services_office_fk foreign key (workspace_id, office_id)
    references public.offices (workspace_id, id) on delete set null (office_id);

comment on column public.services.price_cents is
  'Valor padrão (por sessão, por hora ou do pacote inteiro, conforme pricing). Copiado na marcação/venda.';
comment on column public.services.package_sessions is 'Encontros no pacote. Só quando pricing = package.';
comment on column public.services.office_id is 'Sala sugerida (obrigatória na tela para sublocação).';

grant insert (kind, pricing, package_sessions, office_id) on public.services to authenticated;
grant update (kind, pricing, package_sessions, office_id) on public.services to authenticated;

-- -----------------------------------------------------------------------------
-- Pacotes contratados
-- -----------------------------------------------------------------------------
create table public.packages (
  id                   uuid primary key default gen_random_uuid(),
  workspace_id         uuid not null references public.workspaces (id) on delete cascade,
  -- Quem contratou: paciente ou, sem paciente, um nome (ex.: quem subloca).
  patient_id           uuid,
  title                text check (title is null or char_length(btrim(title)) between 1 and 120),
  service_id           uuid,
  office_id            uuid,
  channel_id           uuid,
  kind                 public.service_kind not null default 'session',
  name                 text not null check (char_length(btrim(name)) between 1 and 80),
  sessions_total       smallint not null check (sessions_total between 1 and 100),
  sold_at              timestamptz not null default now(),
  -- Valores copiados na venda (centavos e pontos-base).
  price_cents          integer not null check (price_cents between 0 and 100000000),
  fee_bps              integer not null default 0 check (fee_bps between 0 and 10000),
  fee_fixed_cents      integer not null default 0 check (fee_fixed_cents between 0 and 100000000),
  payout_days          smallint not null default 0 check (payout_days between 0 and 365),
  fee_cents            integer not null default 0,
  net_cents            integer generated always as (price_cents - fee_cents) stored,
  expected_payment_on  date,
  paid_at              timestamptz,
  cancelled_at         timestamptz,
  notes                text check (notes is null or char_length(notes) <= 500),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (workspace_id, id),
  constraint packages_fee_not_above_price check (fee_cents between 0 and price_cents),
  constraint packages_rental_no_patient check (kind = 'session' or patient_id is null),
  foreign key (workspace_id, patient_id) references public.patients (workspace_id, id) on delete set null (patient_id),
  foreign key (workspace_id, service_id) references public.services (workspace_id, id) on delete set null (service_id),
  foreign key (workspace_id, office_id) references public.offices (workspace_id, id) on delete set null (office_id),
  foreign key (workspace_id, channel_id) references public.channels (workspace_id, id) on delete set null (channel_id)
);
comment on table public.packages is
  'Pacote contratado: uma entrada no financeiro (valor fechado, pago de uma vez). Consultas do pacote têm valor zero.';
comment on column public.packages.sold_at is 'Data da venda: o pacote entra no previsto do mês desta data.';
comment on column public.packages.cancelled_at is 'Cancelado: não aceita novos encontros e sai do previsto (se não pago).';

create index packages_workspace_sold_idx on public.packages (workspace_id, sold_at desc);
create index packages_patient_idx on public.packages (workspace_id, patient_id) where patient_id is not null;
create index packages_paid_idx on public.packages (workspace_id, paid_at) where paid_at is not null;

create function private.package_compute()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz text;
  used integer;
begin
  if new.patient_id is null and (new.title is null or btrim(new.title) = '') then
    if tg_op = 'INSERT' then
      raise exception 'Pacote sem paciente precisa do nome de quem contratou.' using errcode = '23514';
    end if;
    new.title := 'Paciente removida';
  end if;

  if tg_op = 'UPDATE' and new.sessions_total < old.sessions_total then
    select count(*) into used from public.appointments a
     where a.workspace_id = new.workspace_id and a.package_id = new.id and a.status <> 'cancelled';
    if used > new.sessions_total then
      raise exception 'O pacote já tem % encontros marcados.', used using errcode = '23514';
    end if;
  end if;

  new.fee_cents := least(
    new.price_cents,
    round(new.price_cents::numeric * new.fee_bps / 10000)::integer + new.fee_fixed_cents
  );
  select w.timezone into tz from public.workspaces w where w.id = new.workspace_id;
  new.expected_payment_on := (new.sold_at at time zone coalesce(tz, 'America/Sao_Paulo'))::date + new.payout_days;
  return new;
end;
$$;

create trigger packages_compute before insert or update on public.packages
  for each row execute function private.package_compute();
create trigger packages_set_updated_at before update on public.packages
  for each row execute function private.set_updated_at();
create trigger packages_audit after insert or update or delete on public.packages
  for each row execute function private.audit_row();

alter table public.packages enable row level security;

create policy "membros leem" on public.packages for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros criam" on public.packages for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros alteram" on public.packages for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));
-- Exclusão: ver o fim do arquivo (depende de appointments.package_id).

revoke all on public.packages from anon, authenticated;
grant select, delete on public.packages to authenticated;
grant insert (workspace_id, patient_id, title, service_id, office_id, channel_id, kind, name, sessions_total,
              sold_at, price_cents, fee_bps, fee_fixed_cents, payout_days, paid_at, notes)
  on public.packages to authenticated;
grant update (patient_id, title, office_id, channel_id, name, sessions_total, sold_at, price_cents, fee_bps,
              fee_fixed_cents, payout_days, paid_at, cancelled_at, notes)
  on public.packages to authenticated;

-- -----------------------------------------------------------------------------
-- Atendimentos: tipo copiado do serviço e vínculo com o pacote
-- -----------------------------------------------------------------------------
alter table public.appointments
  add column kind        public.service_kind not null default 'session',
  add column package_id  uuid,
  add constraint appointments_package_fk foreign key (workspace_id, package_id)
    references public.packages (workspace_id, id) on delete set null (package_id),
  -- O dinheiro do pacote está no pacote: a consulta dele não soma de novo.
  add constraint appointments_package_free check (package_id is null or price_cents = 0),
  add constraint appointments_rental_no_patient check (kind = 'session' or patient_id is null);

comment on column public.appointments.kind is 'Copiado do serviço: atendimento ou sublocação de sala.';
comment on column public.appointments.package_id is 'Pacote usado. Com pacote, price_cents é sempre 0.';

create index appointments_package_idx on public.appointments (workspace_id, package_id)
  where package_id is not null;

grant insert (kind, package_id) on public.appointments to authenticated;
grant update (kind, package_id) on public.appointments to authenticated;

-- Nunca usar mais encontros do que o pacote tem. Trava a linha do pacote para
-- que duas marcações ao mesmo tempo não passem juntas do limite.
create function private.appointment_package_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  total smallint;
  cancelled timestamptz;
  used integer;
begin
  if new.package_id is null or new.status = 'cancelled' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.package_id is not distinct from new.package_id and old.status <> 'cancelled' then
    return new;
  end if;

  select p.sessions_total, p.cancelled_at into total, cancelled
    from public.packages p
   where p.id = new.package_id and p.workspace_id = new.workspace_id
     for update;
  if not found then
    return new; -- a chave estrangeira recusa logo depois
  end if;
  if cancelled is not null then
    raise exception 'Este pacote foi cancelado.' using errcode = '23514';
  end if;

  select count(*) into used from public.appointments a
   where a.workspace_id = new.workspace_id and a.package_id = new.package_id
     and a.status <> 'cancelled' and a.id <> new.id;
  if used >= total then
    raise exception 'Os % encontros deste pacote já foram usados.', total using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger appointments_package_guard before insert or update of package_id, status on public.appointments
  for each row execute function private.appointment_package_guard();

-- -----------------------------------------------------------------------------
-- Pacote com encontros é histórico financeiro: cancela-se (cancelled_at).
-- Só dá para apagar pacote sem nenhum encontro (criado por engano, ou desfeito
-- quando a marcação que o criou falha).
create policy "membros apagam sem encontros" on public.packages for delete to authenticated
  using (
    (select private.is_workspace_member(workspace_id))
    and not exists (select 1 from public.appointments a
                     where a.workspace_id = packages.workspace_id and a.package_id = packages.id)
  );
