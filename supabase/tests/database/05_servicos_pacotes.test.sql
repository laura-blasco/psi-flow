-- Testes de serviços por hora/pacote/sublocação e de pacotes contratados:
-- isolamento entre espaços, regras do serviço, valor zero nas consultas do
-- pacote, limite de encontros (cancelada devolve, falta consome) e sublocação
-- sem paciente.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(26);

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
with p as (insert into packages (workspace_id, title, name, sessions_total, price_cents)
  values (current_setting('teste.ws_bia')::uuid, 'Cliente da Bia', 'Pacote', 4, 60000) returning id)
select set_config('teste.pacote_bia', (select id::text from p), true);

-- ---------------------------------------------------------------- como Ana
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

-- Serviços ----------------------------------------------------------------
select lives_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents, pricing)
     values (current_setting('teste.ws_ana')::uuid, 'Supervisão por hora', 60, 18000, 'per_hour') $$,
  'serviço cobrado por hora');

select lives_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents, pricing, package_sessions)
     values (current_setting('teste.ws_ana')::uuid, 'Pacote mensal', 50, 60000, 'package', 4) $$,
  'serviço de pacote com 4 encontros');

select throws_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents, pricing)
     values (current_setting('teste.ws_ana')::uuid, 'Pacote sem número', 50, 60000, 'package') $$,
  '23514', null, 'pacote precisa do número de encontros');

select throws_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents, package_sessions)
     values (current_setting('teste.ws_ana')::uuid, 'Sessão', 50, 20000, 3) $$,
  '23514', null, 'número de encontros só em pacote');

select set_config('teste.sala_ana', (select id::text from offices
  where workspace_id = current_setting('teste.ws_ana')::uuid limit 1), true);
reset role;
select set_config('teste.sala_bia', (select id::text from offices
  where workspace_id = current_setting('teste.ws_bia')::uuid limit 1), true);
set local role authenticated;

select lives_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents, kind, pricing, office_id)
     values (current_setting('teste.ws_ana')::uuid, 'Sublocação sala 1', 240, 4000, 'room_rental', 'per_hour',
             current_setting('teste.sala_ana')::uuid) $$,
  'sublocação por hora ligada à sala');

select throws_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents, kind, office_id)
     values (current_setting('teste.ws_ana')::uuid, 'Sala alheia', 60, 4000, 'room_rental',
             current_setting('teste.sala_bia')::uuid) $$,
  '23503', null, 'serviço não aponta para sala de outro espaço');

-- Pacotes ------------------------------------------------------------------
select lives_ok(
  $$ with p as (insert into packages (workspace_id, title, name, sessions_total, price_cents, fee_bps, sold_at)
       values (current_setting('teste.ws_ana')::uuid, 'Carla', 'Pacote mensal', 2, 60000, 500, '2026-12-05 02:00Z')
       returning id)
     select set_config('teste.pacote', (select id::text from p), true) $$,
  'Ana vende um pacote de 2 encontros');

select results_eq(
  $$ select fee_cents, net_cents, expected_payment_on from packages where id = current_setting('teste.pacote')::uuid $$,
  $$ values (3000, 57000, '2026-12-04'::date) $$,
  'banco calcula taxa, líquido e previsão no fuso do espaço');

select throws_ok(
  $$ insert into packages (workspace_id, name, sessions_total, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Sem dono', 2, 1000) $$,
  '23514', null, 'pacote sem paciente precisa do nome de quem contratou');

select is((select count(*)::int from packages), 1, 'Ana só vê os próprios pacotes');

select throws_ok(
  $$ insert into packages (workspace_id, title, name, sessions_total, price_cents)
     values (current_setting('teste.ws_bia')::uuid, 'x', 'x', 2, 1000) $$,
  '42501', null, 'Ana não cria pacote no espaço da Bia');

select throws_ok(
  $$ update packages set fee_cents = 1 where id = current_setting('teste.pacote')::uuid $$,
  '42501', null, 'taxa calculada não é alterada pelo cliente');

-- Consultas do pacote --------------------------------------------------------
select throws_ok(
  $$ insert into appointments (workspace_id, title, package_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Carla', current_setting('teste.pacote')::uuid,
             '2026-12-08 13:00Z', '2026-12-08 13:50Z', 15000) $$,
  '23514', null, 'consulta do pacote não pode ter valor (não conta duas vezes)');

select lives_ok(
  $$ insert into appointments (workspace_id, title, package_id, starts_at, ends_at, price_cents, status)
     values (current_setting('teste.ws_ana')::uuid, 'Carla', current_setting('teste.pacote')::uuid,
             '2026-12-08 13:00Z', '2026-12-08 13:50Z', 0, 'no_show'),
            (current_setting('teste.ws_ana')::uuid, 'Carla', current_setting('teste.pacote')::uuid,
             '2026-12-15 13:00Z', '2026-12-15 13:50Z', 0, 'scheduled') $$,
  'usa os 2 encontros (a falta consome)');

select throws_ok(
  $$ insert into appointments (workspace_id, title, package_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Carla', current_setting('teste.pacote')::uuid,
             '2026-12-22 13:00Z', '2026-12-22 13:50Z', 0) $$,
  '23514', null, 'não passa do número de encontros');

select throws_ok(
  $$ update packages set sessions_total = 1 where id = current_setting('teste.pacote')::uuid $$,
  '23514', null, 'não reduz o pacote abaixo do que já foi marcado');

update appointments set status = 'cancelled' where starts_at = '2026-12-15 13:00Z';
select lives_ok(
  $$ insert into appointments (workspace_id, title, package_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Carla', current_setting('teste.pacote')::uuid,
             '2026-12-22 13:00Z', '2026-12-22 13:50Z', 0) $$,
  'cancelar devolve o encontro');

select throws_ok(
  $$ update appointments set status = 'scheduled' where starts_at = '2026-12-15 13:00Z' $$,
  '23514', null, 'reativar a cancelada não estoura o pacote');

select throws_ok(
  $$ insert into appointments (workspace_id, title, package_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'x', current_setting('teste.pacote_bia')::uuid,
             '2026-12-09 12:00Z', '2026-12-09 13:00Z', 0) $$,
  '23503', null, 'não usa pacote de outro espaço');

update packages set cancelled_at = now(), sessions_total = 3 where id = current_setting('teste.pacote')::uuid;
select throws_ok(
  $$ insert into appointments (workspace_id, title, package_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Carla', current_setting('teste.pacote')::uuid,
             '2026-12-29 13:00Z', '2026-12-29 13:50Z', 0) $$,
  '23514', null, 'pacote cancelado não aceita encontros');

-- Sublocação -------------------------------------------------------------------
select lives_ok(
  $$ insert into appointments (workspace_id, title, kind, office_id, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Dra. Paula', 'room_rental', current_setting('teste.sala_ana')::uuid,
             '2026-12-10 12:00Z', '2026-12-10 16:00Z', 16000) $$,
  'sublocação entra como consulta sem paciente');

with p as (insert into patients (workspace_id, full_name) values (current_setting('teste.ws_ana')::uuid, 'Paciente')
  returning id)
select set_config('teste.paciente', (select id::text from p), true);

select throws_ok(
  $$ insert into appointments (workspace_id, patient_id, kind, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.paciente')::uuid, 'room_rental',
             '2026-12-11 12:00Z', '2026-12-11 13:00Z', 4000) $$,
  '23514', null, 'sublocação não tem paciente');

select throws_ok(
  $$ insert into packages (workspace_id, patient_id, kind, name, sessions_total, price_cents)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.paciente')::uuid, 'room_rental', 'x', 4, 1) $$,
  '23514', null, 'pacote de sublocação não tem paciente');

delete from packages where id = current_setting('teste.pacote')::uuid;
select is((select count(*)::int from packages where id = current_setting('teste.pacote')::uuid), 1,
  'pacote com encontros não é apagado');
select lives_ok(
  $$ with p as (insert into packages (workspace_id, title, name, sessions_total, price_cents)
       values (current_setting('teste.ws_ana')::uuid, 'Engano', 'Pacote', 4, 1000) returning id)
     delete from packages where id in (select id from p) $$,
  'pacote sem encontros pode ser apagado');

set local role anon;
select throws_ok($$ select count(*) from packages $$, '42501', null, 'anônimo não lê pacotes');
reset role;

select * from finish();
rollback;
