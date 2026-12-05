-- =============================================================================
-- Sincro · Migração 7: contas (bancos, carteiras digitais e dinheiro em caixa)
--
-- Opcional: quem não cadastra conta nenhuma continua usando o financeiro como
-- antes. Quem cadastra pode dizer em qual conta cada dinheiro caiu ou de qual
-- saiu, ver o saldo de cada uma e marcar o que já conferiu no extrato do banco
-- (conciliação).
--
-- O que muda (só acréscimos, nada é apagado ou renomeado):
--   * tabela accounts (nome, tipo, banco, saldo inicial numa data, padrão);
--   * account_id opcional em atendimentos, pacotes, lançamentos avulsos e
--     canais (canal = conta onde o repasse costuma cair);
--   * reconciled_at opcional em atendimentos, pacotes e lançamentos avulsos
--     ("conferido no extrato").
--
-- Ao marcar um atendimento ou pacote como pago sem conta escolhida, o banco
-- preenche a conta do canal ou, sem ela, a conta padrão. Desmarcar o pagamento
-- desfaz o "conferido". Dinheiro em centavos; auditoria só com nomes de campos.
-- =============================================================================

create table public.accounts (
  id                     uuid primary key default gen_random_uuid(),
  workspace_id           uuid not null references public.workspaces (id) on delete cascade,
  name                   text not null check (char_length(btrim(name)) between 1 and 60),
  kind                   text not null default 'bank' check (kind in ('bank', 'wallet', 'cash')),
  bank                   text check (bank is null or char_length(btrim(bank)) between 1 and 60),
  opening_balance_cents  integer not null default 0
                           check (opening_balance_cents between -1000000000 and 1000000000),
  opening_on             date not null default (now() at time zone 'America/Sao_Paulo')::date,
  is_default             boolean not null default false,
  archived_at            timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (workspace_id, id),
  -- Conta arquivada não pode ser a padrão.
  constraint accounts_default_active check (not (is_default and archived_at is not null))
);
comment on table public.accounts is
  'Conta onde o dinheiro entra/sai: banco, carteira digital ou dinheiro em caixa. Opcional.';
comment on column public.accounts.kind is 'bank = conta em banco; wallet = carteira digital; cash = dinheiro (caixa).';
comment on column public.accounts.bank is 'Instituição (texto livre). Nunca guardar número de conta ou agência.';
comment on column public.accounts.opening_balance_cents is 'Saldo no início do dia opening_on. Pode ser negativo.';
comment on column public.accounts.opening_on is 'A partir deste dia os movimentos somam no saldo.';
comment on column public.accounts.is_default is 'Conta usada quando o pagamento não diz outra. No máximo uma por espaço.';

create unique index accounts_one_default_idx on public.accounts (workspace_id) where is_default;
create index accounts_workspace_idx on public.accounts (workspace_id) where archived_at is null;

create trigger accounts_set_updated_at before update on public.accounts
  for each row execute function private.set_updated_at();
create trigger accounts_audit after insert or update or delete on public.accounts
  for each row execute function private.audit_row();

alter table public.accounts enable row level security;

create policy "membros leem" on public.accounts for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros criam" on public.accounts for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros alteram" on public.accounts for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));

-- Sem exclusão: conta com histórico é arquivada, não apagada.
revoke all on public.accounts from anon, authenticated;
grant select on public.accounts to authenticated;
grant insert (workspace_id, name, kind, bank, opening_balance_cents, opening_on, is_default)
  on public.accounts to authenticated;
grant update (name, kind, bank, opening_balance_cents, opening_on, is_default, archived_at)
  on public.accounts to authenticated;

-- -----------------------------------------------------------------------------
-- Vínculos opcionais
-- -----------------------------------------------------------------------------
alter table public.channels
  add column account_id uuid,
  add constraint channels_account_fk foreign key (workspace_id, account_id)
    references public.accounts (workspace_id, id) on delete set null (account_id);
comment on column public.channels.account_id is 'Conta onde o repasse deste canal costuma cair.';

alter table public.appointments
  add column account_id     uuid,
  add column reconciled_at  timestamptz,
  add constraint appointments_account_fk foreign key (workspace_id, account_id)
    references public.accounts (workspace_id, id) on delete set null (account_id),
  add constraint appointments_reconciled_paid check (reconciled_at is null or paid_at is not null);
comment on column public.appointments.account_id is 'Conta onde o pagamento caiu.';
comment on column public.appointments.reconciled_at is 'Quando foi conferido no extrato da conta.';

alter table public.packages
  add column account_id     uuid,
  add column reconciled_at  timestamptz,
  add constraint packages_account_fk foreign key (workspace_id, account_id)
    references public.accounts (workspace_id, id) on delete set null (account_id),
  add constraint packages_reconciled_paid check (reconciled_at is null or paid_at is not null);
comment on column public.packages.account_id is 'Conta onde o pagamento caiu.';
comment on column public.packages.reconciled_at is 'Quando foi conferido no extrato da conta.';

alter table public.cash_entries
  add column account_id     uuid,
  add column reconciled_at  timestamptz,
  add constraint cash_entries_account_fk foreign key (workspace_id, account_id)
    references public.accounts (workspace_id, id) on delete set null (account_id);
comment on column public.cash_entries.account_id is 'Conta de onde saiu ou para onde foi o dinheiro.';
comment on column public.cash_entries.reconciled_at is 'Quando foi conferido no extrato da conta.';

create index appointments_account_idx on public.appointments (workspace_id, account_id, paid_at)
  where account_id is not null;
create index packages_account_idx on public.packages (workspace_id, account_id, paid_at)
  where account_id is not null;
create index cash_entries_account_idx on public.cash_entries (workspace_id, account_id, occurred_on)
  where account_id is not null;

grant insert (account_id) on public.channels to authenticated;
grant update (account_id) on public.channels to authenticated;
grant insert (account_id) on public.appointments, public.packages to authenticated;
grant update (account_id, reconciled_at) on public.appointments, public.packages to authenticated;
grant insert (account_id, reconciled_at) on public.cash_entries to authenticated;
grant update (account_id, reconciled_at) on public.cash_entries to authenticated;

-- -----------------------------------------------------------------------------
-- Pagamento: conta preenchida sozinha e "conferido" desfeito ao desmarcar
-- -----------------------------------------------------------------------------
create function private.payment_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.paid_at is null then
    -- Não pago: nada para conferir.
    new.reconciled_at := null;
    return new;
  end if;

  -- Acabou de ser pago (ou já nasceu pago) e ninguém escolheu a conta.
  if new.account_id is null and (tg_op = 'INSERT' or old.paid_at is null) then
    select coalesce(
      (select c.account_id from public.channels c
         join public.accounts a on a.workspace_id = c.workspace_id and a.id = c.account_id
        where c.workspace_id = new.workspace_id and c.id = new.channel_id and a.archived_at is null),
      (select a.id from public.accounts a
        where a.workspace_id = new.workspace_id and a.is_default and a.archived_at is null)
    ) into new.account_id;
  end if;
  return new;
end;
$$;

create trigger appointments_payment_account before insert or update of paid_at, account_id, reconciled_at
  on public.appointments for each row execute function private.payment_account();
create trigger packages_payment_account before insert or update of paid_at, account_id, reconciled_at
  on public.packages for each row execute function private.payment_account();
