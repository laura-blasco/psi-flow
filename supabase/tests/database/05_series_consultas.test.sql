-- Testes das séries de consultas recorrentes: isolamento entre espaços,
-- vínculo só com série do mesmo espaço e o que acontece ao apagar a série.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(11);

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
with s as (insert into appointment_series (workspace_id, interval_weeks)
  values (current_setting('teste.ws_bia')::uuid, 1) returning id)
select set_config('teste.serie_bia', (select id::text from s), true);

-- ---------------------------------------------------------------- como Ana
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select lives_ok(
  $$ with s as (insert into appointment_series (workspace_id, interval_weeks)
       values (current_setting('teste.ws_ana')::uuid, 2) returning id)
     select set_config('teste.serie_ana', (select id::text from s), true) $$,
  'Ana cria uma série quinzenal');

select throws_ok(
  $$ insert into appointment_series (workspace_id, interval_weeks) values (current_setting('teste.ws_ana')::uuid, 9) $$,
  '23514', null, 'intervalo fora de 1 a 4 semanas é recusado');

select throws_ok(
  $$ insert into appointment_series (workspace_id, interval_weeks) values (current_setting('teste.ws_bia')::uuid, 1) $$,
  '42501', null, 'Ana não cria série no espaço da Bia');

select is((select count(*)::int from appointment_series), 1, 'Ana só vê as próprias séries');

select lives_ok(
  $$ insert into appointments (workspace_id, series_id, title, starts_at, ends_at, price_cents)
     select current_setting('teste.ws_ana')::uuid, current_setting('teste.serie_ana')::uuid, 'Grupo',
            d, d + interval '50 minutes', 15000
       from generate_series('2026-12-08 17:00Z'::timestamptz, '2027-01-05 17:00Z', interval '14 days') d $$,
  'Ana marca as ocorrências da série de uma vez');
select is((select count(*)::int from appointments where series_id = current_setting('teste.serie_ana')::uuid), 3,
  'três ocorrências quinzenais em quatro semanas');

select throws_ok(
  $$ insert into appointments (workspace_id, series_id, title, starts_at, ends_at, price_cents)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.serie_bia')::uuid, 'x',
             '2026-12-09 12:00Z', '2026-12-09 13:00Z', 0) $$,
  '23503', null, 'não dá para vincular consulta a série de outro espaço');

select throws_ok(
  $$ update appointments set series_id = null where title = 'Grupo' $$,
  '42501', null, 'o vínculo com a série não é alterado pelo cliente');

-- Apagar a série não apaga as consultas: só desfaz o vínculo.
delete from appointment_series where id = current_setting('teste.serie_ana')::uuid;
select is((select count(*)::int from appointments where title = 'Grupo' and series_id is null), 3,
  'apagar a série mantém as consultas, sem vínculo');

delete from appointment_series where id = current_setting('teste.serie_bia')::uuid;
reset role;
select is((select count(*)::int from appointment_series where id = current_setting('teste.serie_bia')::uuid), 1,
  'Ana não apaga série da Bia');

set local role anon;
select throws_ok($$ select count(*) from appointment_series $$, '42501', null, 'anônimo não lê séries');
reset role;

select * from finish();
rollback;
