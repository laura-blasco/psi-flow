-- =============================================================================
-- Sincro · Migração 5: lançamentos avulsos (entradas e saídas rápidas)
--
-- Dinheiro que entrou ou saiu sem vínculo com paciente, serviço ou
-- atendimento: "recebi R$ 200 de aluguel de sala", "paguei R$ 80 de
-- material". Cada linha é um valor positivo com direção (entrada/saída), uma
-- data (dia do calendário no fuso do espaço) e, opcionalmente, categoria,
-- descrição curta e consultório.
--
-- No financeiro: entrada soma no previsto do mês da data (e no recebido
-- quando a data já chegou); saída soma nos custos do mês, no consultório
-- escolhido ou nos custos gerais. Valores líquidos, antes de impostos.
--
-- Mesmo padrão das migrações anteriores: workspace_id + RLS, chave composta
-- com consultório, dinheiro em centavos, auditoria só com nomes de campos.
-- =============================================================================

create table public.cash_entries (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  direction     text not null check (direction in ('in', 'out')),
  amount_cents  integer not null check (amount_cents between 1 and 100000000),
  occurred_on   date not null default (now() at time zone 'America/Sao_Paulo')::date,
  category      text,
  description   text check (description is null or char_length(btrim(description)) between 1 and 120),
  office_id     uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, id),
  -- Categorias fixas por direção (a tela mostra só as da direção escolhida).
  constraint cash_entries_category check (
    category is null
    or (direction = 'in' and category in ('sala', 'atendimento', 'reembolso', 'outra'))
    or (direction = 'out' and category in ('material', 'sala', 'transporte', 'formacao', 'outra'))
  ),
  foreign key (workspace_id, office_id) references public.offices (workspace_id, id) on delete set null (office_id)
);
comment on table public.cash_entries is
  'Lançamento avulso: entrada ou saída de dinheiro sem paciente, serviço ou atendimento.';
comment on column public.cash_entries.direction is 'in = entrada; out = saída.';
comment on column public.cash_entries.amount_cents is 'Sempre positivo; o sinal vem de direction.';
comment on column public.cash_entries.occurred_on is 'Dia em que o dinheiro entrou/saiu (calendário do fuso do espaço).';
comment on column public.cash_entries.office_id is 'Nulo = geral (saída vai para os custos gerais).';

create index cash_entries_workspace_day_idx on public.cash_entries (workspace_id, occurred_on desc);
create index cash_entries_office_idx on public.cash_entries (workspace_id, office_id) where office_id is not null;

create trigger cash_entries_set_updated_at before update on public.cash_entries
  for each row execute function private.set_updated_at();
create trigger cash_entries_audit after insert or update or delete on public.cash_entries
  for each row execute function private.audit_row();

alter table public.cash_entries enable row level security;

create policy "membros leem" on public.cash_entries for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros criam" on public.cash_entries for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros alteram" on public.cash_entries for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros apagam" on public.cash_entries for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)));

revoke all on public.cash_entries from anon, authenticated;
grant select, delete on public.cash_entries to authenticated;
grant insert (workspace_id, direction, amount_cents, occurred_on, category, description, office_id)
  on public.cash_entries to authenticated;
grant update (direction, amount_cents, occurred_on, category, description, office_id)
  on public.cash_entries to authenticated;
