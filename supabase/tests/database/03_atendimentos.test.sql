-- Testes dos atendimentos: isolamento entre espaços, chaves compostas e os
-- cálculos feitos pelo banco (taxa, líquido, data prevista de recebimento).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(20);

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
with p as (insert into patients (workspace_id, full_name)
  values (current_setting('teste.ws_bia')::uuid, 'Paciente da Bia') returning id)
select set_config('teste.pac_bia', (select id::text from p), true);
insert into appointments (workspace_id, title, starts_at, ends_at, price_cents)
  values (current_setting('teste.ws_bia')::uuid, 'Supervisão', '2026-12-10 13:00Z', '2026-12-10 14:00Z', 30000);

-- ---------------------------------------------------------------- como Ana
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
with p as (insert into patients (workspace_id, full_name)
  values (current_setting('teste.ws_ana')::uuid, 'Paciente da Ana') returning id)
select set_config('teste.pac_ana', (select id::text from p), true);

select lives_ok(
  $$ insert into appointments (workspace_id, patient_id, modality, starts_at, ends_at, price_cents, fee_bps, fee_fixed_cents, payout_days)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.pac_ana')::uuid, 'online',
             '2026-12-11 01:30Z', '2026-12-11 02:20Z', 20000, 1500, 150, 30) $$,
  'Ana marca consulta vinculada à paciente');

select is((select fee_cents from appointments where patient_id = current_setting('teste.pac_ana')::uuid), 3150,
  'taxa = 15% de 200,00 + 1,50 fixo');
select is((select net_cents from appointments where patient_id = current_setting('teste.pac_ana')::uuid), 16850,
  'líquido = valor - taxa');
select is((select expected_payment_on from appointments where patient_id = current_setting('teste.pac_ana')::uuid),
  '2027-01-09'::date, 'recebimento previsto conta a data no fuso de São Paulo (22h30 do dia 10) + 30 dias');

select lives_ok(
  $$ insert into appointments (workspace_id, title, starts_at, ends_at, price_cents, fee_fixed_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Avaliação', '2026-12-12 12:00Z', '2026-12-12 13:00Z', 100, 500) $$,
  'Ana marca consulta avulsa com título');
select is((select fee_cents from appointments where title = 'Avaliação'), 100, 'taxa nunca passa do valor');

select throws_ok(
  $$ insert into appointments (workspace_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, '2026-12-12 12:00Z', '2026-12-12 13:00Z', 0) $$,
  '23514', null, 'consulta avulsa sem título é recusada');
select throws_ok(
  $$ insert into appointments (workspace_id, title, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'x', '2026-12-12 13:00Z', '2026-12-12 12:00Z', 0) $$,
  '23514', null, 'fim antes do início é recusado');
select throws_ok(
  $$ insert into appointments (workspace_id, patient_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.pac_bia')::uuid,
             '2026-12-12 12:00Z', '2026-12-12 13:00Z', 0) $$,
  '23503', null, 'não dá para vincular paciente de outro espaço');
select throws_ok(
  $$ insert into appointments (workspace_id, title, starts_at, ends_at, price_cents, fee_cents)
     values (current_setting('teste.ws_ana')::uuid, 'x', '2026-12-12 12:00Z', '2026-12-12 13:00Z', 0, 0) $$,
  '42501', null, 'taxa calculada não pode ser enviada pelo cliente');

select is((select count(*)::int from appointments), 2, 'Ana só vê as próprias consultas');
select throws_ok(
  $$ insert into appointments (workspace_id, title, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_bia')::uuid, 'Invasão', '2026-12-12 12:00Z', '2026-12-12 13:00Z', 0) $$,
  '42501', null, 'Ana não cria consulta no espaço da Bia');

update appointments set status = 'cancelled' where workspace_id = current_setting('teste.ws_bia')::uuid;
reset role;
select is((select status::text from appointments where title = 'Supervisão'), 'scheduled', 'Ana não altera consulta da Bia');
set local role authenticated;

-- Atualizar recalcula a taxa e a data.
update appointments set price_cents = 10000, payout_days = 0 where patient_id = current_setting('teste.pac_ana')::uuid;
select is((select (fee_cents, net_cents, expected_payment_on)::text from appointments
  where patient_id = current_setting('teste.pac_ana')::uuid), '(1650,8350,2026-12-10)', 'alterar valor recalcula taxa, líquido e data');

update appointments set status = 'done', paid_at = now() where title = 'Avaliação';
select isnt((select paid_at from appointments where title = 'Avaliação'), null, 'marcar como paga grava paid_at');

-- Apagar só depois de cancelada.
delete from appointments where title = 'Avaliação';
select is((select count(*)::int from appointments where title = 'Avaliação'), 1, 'consulta não cancelada não é apagada');
update appointments set status = 'cancelled' where title = 'Avaliação';
delete from appointments where title = 'Avaliação';
select is((select count(*)::int from appointments where title = 'Avaliação'), 0, 'consulta cancelada pode ser apagada');

-- Paciente apagada: histórico fica, como consulta sem vínculo.
reset role;
delete from patients where id = current_setting('teste.pac_ana')::uuid;
select is((select title from appointments where workspace_id = current_setting('teste.ws_ana')::uuid),
  'Paciente removida', 'apagar paciente mantém a consulta com título neutro');

-- ---------------------------------------------------------------- anônimo
set local role anon;
select throws_ok($$ select count(*) from appointments $$, '42501', null, 'anônimo não lê consultas');
reset role;
select is((select count(*)::int from audit_log where table_name = 'appointments' and action = 'insert'), 3,
  'inserções ficam na auditoria');

select * from finish();
rollback;
