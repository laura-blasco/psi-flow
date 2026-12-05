-- Testes dos lançamentos avulsos (entradas e saídas rápidas): isolamento entre
-- espaços, valores sempre positivos, categoria coerente com a direção e
-- consultório do mesmo espaço.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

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
with o as (insert into offices (workspace_id, name, kind)
  values (current_setting('teste.ws_bia')::uuid, 'Sala da Bia', 'own') returning id)
select set_config('teste.office_bia', (select id::text from o), true);
with l as (insert into cash_entries (workspace_id, direction, amount_cents, occurred_on, category)
  values (current_setting('teste.ws_bia')::uuid, 'out', 8000, '2026-12-05', 'material') returning id)
select set_config('teste.lanc_bia', (select id::text from l), true);

-- ---------------------------------------------------------------- como Ana
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
with o as (insert into offices (workspace_id, name, kind)
  values (current_setting('teste.ws_ana')::uuid, 'Sala Centro', 'own') returning id)
select set_config('teste.office_ana', (select id::text from o), true);

select lives_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents, occurred_on, category, description, office_id)
     values (current_setting('teste.ws_ana')::uuid, 'in', 20000, '2026-12-05', 'sala', 'Aluguel da sala',
             current_setting('teste.office_ana')::uuid) $$,
  'Ana lança uma entrada com categoria, descrição e consultório');
select lives_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents)
     values (current_setting('teste.ws_ana')::uuid, 'out', 8000) $$,
  'só valor e direção bastam (data padrão hoje)');
select isnt((select occurred_on from cash_entries where amount_cents = 8000 and workspace_id = current_setting('teste.ws_ana')::uuid),
  null, 'data padrão preenchida');

select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents) values (current_setting('teste.ws_ana')::uuid, 'in', 0) $$,
  '23514', null, 'valor zero é recusado');
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents) values (current_setting('teste.ws_ana')::uuid, 'out', -500) $$,
  '23514', null, 'valor negativo é recusado (o sinal vem da direção)');
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents) values (current_setting('teste.ws_ana')::uuid, 'talvez', 500) $$,
  '23514', null, 'direção só entrada ou saída');
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents, category)
     values (current_setting('teste.ws_ana')::uuid, 'in', 500, 'material') $$,
  '23514', null, 'categoria de saída não serve para entrada');
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents, description)
     values (current_setting('teste.ws_ana')::uuid, 'in', 500, '   ') $$,
  '23514', null, 'descrição só de espaços é recusada');
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents, office_id)
     values (current_setting('teste.ws_ana')::uuid, 'out', 500, current_setting('teste.office_bia')::uuid) $$,
  '23503', null, 'não dá para usar o consultório de outro espaço');

-- Isolamento --------------------------------------------------------------
select is((select count(*)::int from cash_entries), 2, 'Ana só vê os próprios lançamentos');
select throws_ok(
  $$ insert into cash_entries (workspace_id, direction, amount_cents)
     values (current_setting('teste.ws_bia')::uuid, 'in', 100) $$,
  '42501', null, 'Ana não lança no espaço da Bia');
select is_empty(
  $$ update cash_entries set amount_cents = 1 where id = current_setting('teste.lanc_bia')::uuid returning id $$,
  'Ana não altera lançamento da Bia');
select is_empty(
  $$ delete from cash_entries where id = current_setting('teste.lanc_bia')::uuid returning id $$,
  'Ana não apaga lançamento da Bia');
select throws_ok(
  $$ update cash_entries set workspace_id = current_setting('teste.ws_bia')::uuid
     where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '42501', null, 'workspace_id não pode ser alterado');

select lives_ok(
  $$ delete from cash_entries where amount_cents = 8000 $$, 'Ana apaga o próprio lançamento');

-- Anônimo -----------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select count(*) from cash_entries $$, '42501', null, 'anônimo não lê lançamentos');

select * from finish();
rollback;
