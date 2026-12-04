-- Testes de isolamento dos cadastros (consultórios, custos, serviços, canais,
-- pacientes, links e comentários). Se algum falhar, uma psicóloga pode ver ou
-- alterar dados de outra. Roda com `supabase test db` ou scripts/db/test-plain.sh.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(37);

-- ---------------------------------------------------------------- preparação
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'ana@exemplo.test', '{"full_name": "Ana Souza"}'),
  ('22222222-2222-4222-8222-222222222222', 'bia@exemplo.test', '{}');

select set_config('teste.ws_ana', (select workspace_id::text from workspace_members
  where user_id = '11111111-1111-4111-8111-111111111111'), true);
select set_config('teste.ws_bia', (select workspace_id::text from workspace_members
  where user_id = '22222222-2222-4222-8222-222222222222'), true);

-- ---------------------------------------------------------------- ponto de partida
select is(
  (select array_agg(name || ':' || kind order by name) from offices where workspace_id = current_setting('teste.ws_ana')::uuid),
  array['Online:virtual'], 'cadastro cria o consultório virtual "Online"');
select is(
  (select array_agg(name || ':' || kind order by name) from channels where workspace_id = current_setting('teste.ws_ana')::uuid),
  array['Particular:private'], 'cadastro cria o canal "Particular"');

-- ---------------------------------------------------------------- como Ana
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

with o as (
  insert into offices (workspace_id, name, kind, hourly_rate_cents)
  values (current_setting('teste.ws_ana')::uuid, 'Sala Centro', 'hourly', 3500) returning id)
select set_config('teste.office_ana', (select id::text from o), true);

with c as (
  insert into costs (workspace_id, office_id, description, amount_cents, recurrence, due_day)
  values (current_setting('teste.ws_ana')::uuid, current_setting('teste.office_ana')::uuid, 'Condomínio', 45000, 'monthly', 10)
  returning id)
select set_config('teste.cost_ana', (select id::text from c), true);

with p as (
  insert into patients (workspace_id, full_name)
  values (current_setting('teste.ws_ana')::uuid, 'Paciente Teste') returning id)
select set_config('teste.pac_ana', (select id::text from p), true);

select lives_ok(
  $$ insert into services (workspace_id, name, duration_minutes, price_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Sessão individual', 50, 20000) $$,
  'Ana cadastra serviço');
select lives_ok(
  $$ insert into channels (workspace_id, name, kind, fee_bps, payout_days)
     values (current_setting('teste.ws_ana')::uuid, 'Plataforma X', 'platform', 1500, 30) $$,
  'Ana cadastra canal');
select lives_ok(
  $$ insert into costs (workspace_id, description, amount_cents, recurrence)
     values (current_setting('teste.ws_ana')::uuid, 'Anuidade CRP', 60000, 'yearly') $$,
  'Ana cadastra custo geral (sem consultório)');
select lives_ok(
  $$ insert into patient_links (workspace_id, patient_id, kind, label, url)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.pac_ana')::uuid,
             'document', 'Contrato', 'https://drive.google.com/file/d/abc') $$,
  'Ana adiciona link de documento à paciente');
select lives_ok(
  $$ insert into patient_notes (workspace_id, patient_id, body)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.pac_ana')::uuid, 'Primeiro contato pelo site.') $$,
  'Ana adiciona comentário à paciente');

select is((select created_by from patient_notes limit 1), '11111111-1111-4111-8111-111111111111'::uuid,
  'o autor do comentário é quem está logada');

select throws_ok(
  $$ insert into patient_notes (workspace_id, patient_id, body, created_by)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.pac_ana')::uuid, 'x',
             '22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'não dá para assinar um comentário em nome de outra pessoa');

select throws_ok(
  $$ insert into patient_links (workspace_id, patient_id, label, url)
     values (current_setting('teste.ws_ana')::uuid, current_setting('teste.pac_ana')::uuid, 'x', 'javascript:alert(1)') $$,
  '23514', null, 'link que não é http(s) é recusado pelo banco');

select throws_ok(
  $$ insert into offices (workspace_id, name, kind, hourly_rate_cents)
     values (current_setting('teste.ws_ana')::uuid, 'Sala própria', 'own', 100) $$,
  '23514', null, 'valor por hora só vale para sala sublocada por hora');

select throws_ok(
  $$ update patients set workspace_id = current_setting('teste.ws_bia')::uuid
     where id = current_setting('teste.pac_ana')::uuid $$,
  '42501', null, 'cliente não muda o espaço de uma paciente');

select throws_ok(
  $$ insert into patients (workspace_id, full_name, archived_at)
     values (current_setting('teste.ws_ana')::uuid, 'x', now()) $$,
  '42501', null, 'cliente só preenche as colunas permitidas ao criar');

select is_empty(
  $$ delete from patients where id = current_setting('teste.pac_ana')::uuid returning id $$,
  'paciente ativa não pode ser apagada (precisa arquivar antes)');

select lives_ok(
  $$ update patients set phone = '(11) 99999-0000', summary = 'Resumo'
     where id = current_setting('teste.pac_ana')::uuid $$,
  'Ana completa o perfil da paciente');

select ok(
  exists (select 1 from audit_log where table_name = 'patients' and action = 'update'
          and changed_fields = array['phone', 'summary']),
  'auditoria registra só os nomes dos campos alterados da paciente');


-- ---------------------------------------------------------------- como Bia
select set_config('request.jwt.claims', '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}', true);

select is((select count(*)::int from patients), 0, 'Bia não vê pacientes da Ana');
select is((select count(*)::int from patient_links), 0, 'Bia não vê links da Ana');
select is((select count(*)::int from patient_notes), 0, 'Bia não vê comentários da Ana');
select is((select count(*)::int from costs), 0, 'Bia não vê custos da Ana');
select is((select count(*)::int from services), 0, 'Bia não vê serviços da Ana');
select is((select count(*)::int from offices), 1, 'Bia vê só o próprio consultório "Online"');
select is((select count(*)::int from channels), 1, 'Bia vê só o próprio canal "Particular"');

select throws_ok(
  $$ insert into patients (workspace_id, full_name) values (current_setting('teste.ws_ana')::uuid, 'intrusa') $$,
  '42501', null, 'Bia não cria paciente no espaço da Ana');

select is_empty(
  $$ update patients set full_name = 'invadido' where id = current_setting('teste.pac_ana')::uuid returning id $$,
  'Bia não altera paciente da Ana');

select is_empty(
  $$ delete from costs where id = current_setting('teste.cost_ana')::uuid returning id $$,
  'Bia não apaga custo da Ana');

select throws_ok(
  $$ insert into costs (workspace_id, office_id, description, amount_cents)
     values (current_setting('teste.ws_bia')::uuid, current_setting('teste.office_ana')::uuid, 'x', 100) $$,
  '23503', null, 'Bia não liga um custo dela ao consultório da Ana');

select throws_ok(
  $$ insert into patient_notes (workspace_id, patient_id, body)
     values (current_setting('teste.ws_bia')::uuid, current_setting('teste.pac_ana')::uuid, 'x') $$,
  '23503', null, 'Bia não comenta na paciente da Ana, nem pelo próprio espaço');

select throws_ok(
  $$ insert into patient_links (workspace_id, patient_id, label, url)
     values (current_setting('teste.ws_bia')::uuid, current_setting('teste.pac_ana')::uuid, 'x', 'https://exemplo.test') $$,
  '23503', null, 'Bia não adiciona link na paciente da Ana');

select is((select count(*)::int from audit_log where workspace_id = current_setting('teste.ws_ana')::uuid),
  0, 'Bia não vê a auditoria dos cadastros da Ana');

-- ---------------------------------------------------------------- Ana arquiva e apaga
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select lives_ok(
  $$ update patients set archived_at = now() where id = current_setting('teste.pac_ana')::uuid $$,
  'Ana arquiva a paciente');
select isnt_empty(
  $$ delete from patients where id = current_setting('teste.pac_ana')::uuid returning id $$,
  'paciente arquivada pode ser apagada de vez');
select is((select count(*)::int from patient_notes), 0, 'apagar a paciente apaga os comentários dela');
select is((select count(*)::int from patient_links), 0, 'apagar a paciente apaga os links dela');

select throws_ok(
  $$ delete from offices where id = current_setting('teste.office_ana')::uuid $$,
  '42501', null, 'consultório não é apagado, só arquivado (histórico)');

-- ---------------------------------------------------------------- anônimo
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);

select throws_ok($$ select count(*) from patients $$, '42501', null, 'visitante anônimo não lê pacientes');
select throws_ok($$ select count(*) from costs $$, '42501', null, 'visitante anônimo não lê custos');

select * from finish();
rollback;
