-- Testes de isolamento entre contas (RLS). Se algum falhar, há risco de uma
-- psicóloga ver dados de outra. Roda com `supabase test db` ou scripts/db/test-plain.sh.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

-- ---------------------------------------------------------------- preparação
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'ana@exemplo.test', '{"full_name": "Ana Souza"}'),
  ('22222222-2222-4222-8222-222222222222', 'bia@exemplo.test', '{}');

select set_config('teste.ws_ana', (select workspace_id::text from workspace_members
  where user_id = '11111111-1111-4111-8111-111111111111'), true);
select set_config('teste.ws_bia', (select workspace_id::text from workspace_members
  where user_id = '22222222-2222-4222-8222-222222222222'), true);

-- ---------------------------------------------------------------- estrutura
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'todas as tabelas do schema public têm RLS ativo');

select is((select name from workspaces where id = current_setting('teste.ws_ana')::uuid),
  'Ana Souza', 'cadastro cria espaço com o nome da usuária');
select is((select name from workspaces where id = current_setting('teste.ws_bia')::uuid),
  'Meu consultório', 'sem nome, o espaço recebe um nome padrão');
select is((select role::text from workspace_members where user_id = '11111111-1111-4111-8111-111111111111'),
  'owner', 'quem se cadastra é dona do próprio espaço');

-- ---------------------------------------------------------------- como Ana
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select is((select count(*)::int from workspaces), 1, 'Ana vê só o próprio espaço');
select is((select count(*)::int from workspace_members), 1, 'Ana vê só os membros do próprio espaço');
select is((select count(*)::int from profiles), 1, 'Ana vê só o próprio perfil');

select is_empty(
  $$ update workspaces set name = 'invadido' where id = current_setting('teste.ws_bia')::uuid returning id $$,
  'Ana não consegue alterar o espaço da Bia');

select throws_ok(
  $$ insert into workspaces (name) values ('espaço clandestino') $$,
  '42501', null, 'cliente não cria espaços diretamente');

select throws_ok(
  $$ update workspaces set deleted_at = now() where id = current_setting('teste.ws_ana')::uuid $$,
  '42501', null, 'cliente não altera colunas protegidas (exclusão lógica)');

select throws_ok(
  $$ insert into audit_log (table_name, record_id, action) values ('x', 'y', 'insert') $$,
  '42501', null, 'cliente não escreve na auditoria');

select lives_ok(
  $$ update workspaces set name = 'Consultório Ana' where id = current_setting('teste.ws_ana')::uuid $$,
  'Ana altera o nome do próprio espaço');

select ok(
  exists (select 1 from audit_log where action = 'update' and table_name = 'workspaces'
          and changed_fields = array['name'] and actor_id = '11111111-1111-4111-8111-111111111111'),
  'a alteração fica na auditoria, só com o nome do campo e quem alterou');

-- ---------------------------------------------------------------- como Bia
select set_config('request.jwt.claims', '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}', true);

select is((select count(*)::int from workspaces), 1, 'Bia vê só o próprio espaço');
select is((select count(*)::int from audit_log where workspace_id = current_setting('teste.ws_ana')::uuid),
  0, 'Bia não vê a auditoria da Ana');
select is_empty(
  $$ update profiles set full_name = 'invadido' where id = '11111111-1111-4111-8111-111111111111' returning id $$,
  'Bia não altera o perfil da Ana');

-- ---------------------------------------------------------------- anônimo
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);

select throws_ok($$ select count(*) from workspaces $$, '42501', null, 'visitante anônimo não lê espaços');
select throws_ok($$ select count(*) from profiles $$, '42501', null, 'visitante anônimo não lê perfis');

select * from finish();
rollback;
