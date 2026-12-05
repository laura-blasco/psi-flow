-- Testes do perfil profissional: uma linha por espaço, isolamento entre
-- espaços, formatos aceitos e nada de alterar a chave nem apagar pelo cliente.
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
insert into professional_profiles (workspace_id, council_registration, pix_key)
  values (current_setting('teste.ws_bia')::uuid, 'CRP 06/000001', 'bia@exemplo.test');

-- ---------------------------------------------------------------- como Ana
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select lives_ok(
  $$ insert into professional_profiles (workspace_id, professional_title, council_registration, specialties,
       approach, audience, bio, phone, contact_email, website, instagram, pix_key)
     values (current_setting('teste.ws_ana')::uuid, 'Psicóloga clínica', 'CRP 06/123456', 'Ansiedade, luto',
       'TCC', 'Adultos', 'Atendo adultos.', '(11) 98888-7777', 'ana@exemplo.test', 'https://ana.exemplo.test',
       'ana.psi', 'ana@exemplo.test') $$,
  'Ana cria o próprio perfil com todos os campos');
select throws_ok(
  $$ insert into professional_profiles (workspace_id) values (current_setting('teste.ws_ana')::uuid) $$,
  '23505', null, 'só um perfil por espaço');
select lives_ok(
  $$ update professional_profiles set bio = null, website = null where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  'campos podem voltar a ficar vazios');

select throws_ok(
  $$ update professional_profiles set bio = '   ' where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '23514', null, 'texto só de espaços é recusado');
select throws_ok(
  $$ update professional_profiles set phone = 'liga pra mim' where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '23514', null, 'telefone só com dígitos e sinais');
select throws_ok(
  $$ update professional_profiles set contact_email = 'sem-arroba' where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '23514', null, 'e-mail precisa de @');
select throws_ok(
  $$ update professional_profiles set website = 'javascript:alert(1)' where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '23514', null, 'site só http(s)');
select throws_ok(
  $$ update professional_profiles set instagram = '@ana psi' where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '23514', null, 'Instagram só o nome de usuário');
select throws_ok(
  $$ update professional_profiles set bio = repeat('a', 1001) where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '23514', null, 'bio limitada a 1000 caracteres');

-- Isolamento --------------------------------------------------------------
select is((select count(*)::int from professional_profiles), 1, 'Ana só vê o próprio perfil');
select throws_ok(
  $$ insert into professional_profiles (workspace_id) values (current_setting('teste.ws_bia')::uuid) $$,
  '42501', null, 'Ana não cria perfil no espaço da Bia');
select is_empty(
  $$ update professional_profiles set pix_key = 'golpe' where workspace_id = current_setting('teste.ws_bia')::uuid returning 1 $$,
  'Ana não altera o perfil da Bia');
select throws_ok(
  $$ update professional_profiles set workspace_id = current_setting('teste.ws_bia')::uuid
     where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '42501', null, 'workspace_id não pode ser alterado');
select throws_ok(
  $$ delete from professional_profiles where workspace_id = current_setting('teste.ws_ana')::uuid $$,
  '42501', null, 'perfil não é apagado pelo cliente');

-- Auditoria guarda só nomes de campos -------------------------------------
reset role;
select ok(
  (select changed_fields from audit_log where table_name = 'professional_profiles' and action = 'update'
     order by id desc limit 1) = array['bio', 'website'],
  'auditoria registra só os nomes dos campos alterados');

-- Anônimo -----------------------------------------------------------------
set local role anon;
select throws_ok($$ select count(*) from professional_profiles $$, '42501', null, 'anônimo não lê perfis');

select * from finish();
rollback;
