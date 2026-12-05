-- Testes das contas (bancos, carteiras, caixa): isolamento entre espaços, uma
-- conta padrão por espaço, vínculos só com contas do mesmo espaço, conta
-- preenchida ao marcar como pago e "conferido" só para o que foi pago.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(24);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'ana@exemplo.test', '{}'),
  ('22222222-2222-4222-8222-222222222222', 'bia@exemplo.test', '{}');
select set_config('teste.ws_ana', (select workspace_id::text from workspace_members
  where user_id = '11111111-1111-4111-8111-111111111111'), true);
select set_config('teste.ws_bia', (select workspace_id::text from workspace_members
  where user_id = '22222222-2222-4222-8222-222222222222'), true);

-- ---------------------------------------------------------------- como Bia
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}', true);
with c as (insert into accounts (workspace_id, name, kind, bank)
  values (current_setting('teste.ws_bia')::uuid, 'Conta da Bia', 'bank', 'Banco B') returning id)
select set_config('teste.conta_bia', (select id::text from c), true);

-- ---------------------------------------------------------------- como Ana
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select lives_ok(
  $$ insert into accounts (workspace_id, name, kind, bank, opening_balance_cents, opening_on, is_default)
     values (current_setting('teste.ws_ana')::uuid, 'Nubank PJ', 'bank', 'Nubank', 150000, '2026-12-01', true) $$,
  'Ana cadastra uma conta padrão com saldo inicial');
select set_config('teste.conta_padrao', (select id::text from accounts where name = 'Nubank PJ'), true);
select lives_ok(
  $$ insert into accounts (workspace_id, name, kind, opening_balance_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Dinheiro', 'cash', -2000) $$,
  'saldo inicial pode ser negativo (cheque especial)');
select set_config('teste.conta_caixa', (select id::text from accounts where name = 'Dinheiro'), true);
select lives_ok(
  $$ insert into accounts (workspace_id, name, kind) values (current_setting('teste.ws_ana')::uuid, 'Conexa repasses', 'wallet') $$,
  'carteira digital sem banco nem saldo');
select set_config('teste.conta_conexa', (select id::text from accounts where name = 'Conexa repasses'), true);

select throws_ok(
  $$ insert into accounts (workspace_id, name, is_default) values (current_setting('teste.ws_ana')::uuid, 'Outra', true) $$,
  '23505', null, 'só uma conta padrão por espaço');
select throws_ok(
  $$ insert into accounts (workspace_id, name, kind) values (current_setting('teste.ws_ana')::uuid, 'X', 'cartao') $$,
  '23514', null, 'tipo só banco, carteira ou dinheiro');
select throws_ok(
  $$ insert into accounts (workspace_id, name) values (current_setting('teste.ws_ana')::uuid, '   ') $$,
  '23514', null, 'nome em branco é recusado');
select throws_ok(
  $$ update accounts set archived_at = now() where id = current_setting('teste.conta_padrao')::uuid $$,
  '23514', null, 'conta padrão não pode ser arquivada sem deixar de ser padrão');

-- Isolamento --------------------------------------------------------------
select is((select count(*)::int from accounts), 3, 'Ana só vê as próprias contas');
select throws_ok(
  $$ insert into accounts (workspace_id, name) values (current_setting('teste.ws_bia')::uuid, 'Invasora') $$,
  '42501', null, 'Ana não cria conta no espaço da Bia');
select is_empty(
  $$ update accounts set name = 'x' where id = current_setting('teste.conta_bia')::uuid returning id $$,
  'Ana não altera conta da Bia');
select throws_ok(
  $$ delete from accounts where id = current_setting('teste.conta_padrao')::uuid $$,
  '42501', null, 'contas não são apagadas (só arquivadas)');

-- Vínculos ------------------------------------------------------------------
with o as (insert into channels (workspace_id, name, kind, account_id)
  values (current_setting('teste.ws_ana')::uuid, 'Conexa', 'platform', current_setting('teste.conta_conexa')::uuid) returning id)
select set_config('teste.canal_conexa', (select id::text from o), true);
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents, account_id)
     values (current_setting('teste.ws_ana')::uuid, 'in', 500, current_setting('teste.conta_bia')::uuid) $$,
  '23503', null, 'lançamento não usa conta de outro espaço');
select throws_ok(
  $$ update channels set account_id = current_setting('teste.conta_bia')::uuid
     where id = current_setting('teste.canal_conexa')::uuid $$,
  '23503', null, 'canal não usa conta de outro espaço');
select lives_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents, account_id, reconciled_at)
     values (current_setting('teste.ws_ana')::uuid, 'out', 3000, current_setting('teste.conta_caixa')::uuid, now()) $$,
  'saída avulsa com conta, já conferida');

-- Pagamento preenche a conta ---------------------------------------------------
insert into appointments (workspace_id, title, starts_at, ends_at, status, price_cents, channel_id)
values
  (current_setting('teste.ws_ana')::uuid, 'Via Conexa', '2026-12-03 13:00-03', '2026-12-03 13:50-03', 'done', 9000,
   current_setting('teste.canal_conexa')::uuid),
  (current_setting('teste.ws_ana')::uuid, 'Particular', '2026-12-03 15:00-03', '2026-12-03 15:50-03', 'done', 20000, null),
  (current_setting('teste.ws_ana')::uuid, 'Pix na conta escolhida', '2026-12-04 15:00-03', '2026-12-04 15:50-03', 'done', 20000, null);

select is((select account_id from appointments where title = 'Particular'), null, 'não pago: sem conta');
update appointments set paid_at = now() where title in ('Via Conexa', 'Particular');
select is((select account_id::text from appointments where title = 'Via Conexa'),
  current_setting('teste.conta_conexa'), 'pago pelo canal: cai na conta do canal');
select is((select account_id::text from appointments where title = 'Particular'),
  current_setting('teste.conta_padrao'), 'pago sem canal: cai na conta padrão');
update appointments set paid_at = now(), account_id = current_setting('teste.conta_caixa')::uuid
 where title = 'Pix na conta escolhida';
select is((select account_id::text from appointments where title = 'Pix na conta escolhida'),
  current_setting('teste.conta_caixa'), 'conta escolhida ao pagar é respeitada');

-- Conciliação ----------------------------------------------------------------
insert into appointments (workspace_id, title, starts_at, ends_at, price_cents)
values (current_setting('teste.ws_ana')::uuid, 'Futuro', '2026-12-20 10:00-03', '2026-12-20 10:50-03', 100);
update appointments set reconciled_at = now() where title = 'Futuro';
select is((select reconciled_at from appointments where title = 'Futuro'), null,
  'não dá para conferir o que não foi pago');
update appointments set reconciled_at = now() where title = 'Particular';
select isnt((select reconciled_at from appointments where title = 'Particular'), null, 'pago pode ser conferido');
update appointments set paid_at = null where title = 'Particular';
select is((select reconciled_at from appointments where title = 'Particular'), null,
  'desmarcar o pagamento desfaz o conferido');
select is((select account_id::text from appointments where title = 'Particular'), current_setting('teste.conta_padrao'),
  'a conta fica lembrada para quando pagar de novo');

-- Pacote pago também ganha a conta padrão.
insert into packages (workspace_id, title, name, sessions_total, price_cents, paid_at)
values (current_setting('teste.ws_ana')::uuid, 'Quem contratou', 'Pacote 4', 4, 72000, now());
select is((select account_id::text from packages where name = 'Pacote 4'), current_setting('teste.conta_padrao'),
  'pacote que nasce pago cai na conta padrão');

-- Anônimo -----------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select count(*) from accounts $$, '42501', null, 'anônimo não lê contas');

select * from finish();
rollback;
