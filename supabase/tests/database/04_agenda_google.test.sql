-- Testes da integração com agendas externas: tokens fora do alcance do
-- cliente, isolamento entre pessoas e espaços, e a fila de envio ao Google.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(25);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'ana@exemplo.test', '{}'),
  ('22222222-2222-4222-8222-222222222222', 'bia@exemplo.test', '{}');
select set_config('teste.ws_ana', (select workspace_id::text from workspace_members
  where user_id = '11111111-1111-4111-8111-111111111111'), true);
select set_config('teste.ws_bia', (select workspace_id::text from workspace_members
  where user_id = '22222222-2222-4222-8222-222222222222'), true);

-- Um atendimento futuro e um passado de Ana, antes de conectar.
insert into appointments (workspace_id, title, starts_at, ends_at, price_cents) values
  (current_setting('teste.ws_ana')::uuid, 'Futuro', now() + interval '2 days', now() + interval '2 days 50 minutes', 0),
  (current_setting('teste.ws_ana')::uuid, 'Antigo', now() - interval '10 days', now() - interval '10 days' + interval '50 minutes', 0);

-- ---------------------------------------------------------------- conexão (feita pelo servidor)
with c as (
  insert into calendar_connections (workspace_id, user_id, provider, account_email, refresh_token_encrypted)
  values (current_setting('teste.ws_ana')::uuid, '11111111-1111-4111-8111-111111111111', 'google',
          'ana@gmail.test', 'v1.iv.cifrado') returning id)
select set_config('teste.conn_ana', (select id::text from c), true);
insert into calendar_connections (workspace_id, user_id, provider, refresh_token_encrypted)
  values (current_setting('teste.ws_bia')::uuid, '22222222-2222-4222-8222-222222222222', 'google', 'v1.iv.bia');

select is(
  (select array_agg(a.title order by a.title) from appointment_calendar_events e
     join appointments a on a.id = e.appointment_id where e.connection_id = current_setting('teste.conn_ana')::uuid),
  array['Futuro'], 'ao conectar, só atendimentos de ontem em diante entram na fila');

select throws_ok(
  $$ insert into calendar_connections (workspace_id, user_id, provider, refresh_token_encrypted)
     values (current_setting('teste.ws_ana')::uuid, '11111111-1111-4111-8111-111111111111', 'google', 'token-puro') $$,
  '23514', null, 'o banco recusa token que não esteja cifrado');

-- ---------------------------------------------------------------- como Ana
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select is((select count(*)::int from calendar_connections), 1, 'Ana vê só a própria conexão');
select is((select account_email from calendar_connections), 'ana@gmail.test', 'Ana vê o e-mail conectado');

select throws_ok($$ select refresh_token_encrypted from calendar_connections $$, '42501', null,
  'Ana não lê o token de atualização, nem cifrado');
select throws_ok($$ select access_token_encrypted from calendar_connections $$, '42501', null,
  'Ana não lê o token de acesso, nem cifrado');
select throws_ok($$ select * from calendar_connections $$, '42501', null,
  'select * também é barrado (colunas de token)');

select throws_ok(
  $$ insert into calendar_connections (workspace_id, user_id, provider, refresh_token_encrypted)
     values (current_setting('teste.ws_ana')::uuid, '11111111-1111-4111-8111-111111111111', 'microsoft', 'v1.a.b') $$,
  '42501', null, 'o cliente não cria conexão (só o servidor, depois do Google)');
select throws_ok(
  $$ update calendar_connections set refresh_token_encrypted = 'v1.x.y' $$,
  '42501', null, 'o cliente não troca tokens');
select throws_ok(
  $$ update calendar_connections set user_id = '22222222-2222-4222-8222-222222222222' $$,
  '42501', null, 'o cliente não muda a dona da conexão');

select lives_ok($$ update calendar_connections set busy_enabled = false $$, 'Ana ajusta as próprias preferências');

-- Fila: mudar horário marca pendente e aumenta a revisão.
select throws_ok($$ update appointment_calendar_events set pending = false $$, '42501', null,
  'o cliente não mexe na fila de envio');

reset role;
update appointment_calendar_events set pending = false, attempts = 3, last_error = 'http_500';
set local role authenticated;

update appointments set paid_at = now() where title = 'Futuro';
select is((select pending from appointment_calendar_events where connection_id = current_setting('teste.conn_ana')::uuid),
  false, 'marcar como paga não reenvia o evento (nada muda na agenda)');

update appointments set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour'
  where title = 'Futuro';
reset role; -- revision não é visível para o cliente
select is(
  (select pending::text || ':' || revision || ':' || attempts || ':' || coalesce(last_error, '-')
     from appointment_calendar_events where connection_id = current_setting('teste.conn_ana')::uuid),
  'true:2:0:-', 'mudar o horário marca pendente, sobe a revisão e zera as tentativas');
set local role authenticated;

insert into appointments (workspace_id, title, starts_at, ends_at, price_cents)
  values (current_setting('teste.ws_ana')::uuid, 'Nova', now() + interval '3 days', now() + interval '3 days 1 hour', 0);
select is((select count(*)::int from appointment_calendar_events where connection_id = current_setting('teste.conn_ana')::uuid),
  2, 'atendimento novo entra na fila');

insert into appointments (workspace_id, title, status, starts_at, ends_at, price_cents)
  values (current_setting('teste.ws_ana')::uuid, 'Já cancelada', 'cancelled', now() + interval '4 days', now() + interval '4 days 1 hour', 0);
select is((select count(*)::int from appointment_calendar_events where connection_id = current_setting('teste.conn_ana')::uuid),
  2, 'atendimento criado já cancelado não vira evento');

-- Apagar de vez: o vínculo fica, sem atendimento, pendente (para apagar o evento no Google).
reset role;
update appointment_calendar_events set pending = false;
set local role authenticated;
update appointments set status = 'cancelled' where title = 'Nova';
delete from appointments where title = 'Nova';
select is(
  (select count(*)::int from appointment_calendar_events
    where connection_id = current_setting('teste.conn_ana')::uuid and appointment_id is null and pending),
  1, 'apagar o atendimento deixa o vínculo pendente, sem atendimento');

-- Trocar o formato do título reenvia os atendimentos futuros.
reset role;
update appointment_calendar_events set pending = false;
set local role authenticated;
update calendar_connections set title_mode = 'initials';
select is((select count(*)::int from appointment_calendar_events e join appointments a on a.id = e.appointment_id
            where e.pending and a.title = 'Futuro'), 1, 'mudar para iniciais reenvia os futuros');

-- ---------------------------------------------------------------- como Bia
select set_config('request.jwt.claims', '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}', true);
select is((select count(*)::int from calendar_connections where workspace_id = current_setting('teste.ws_ana')::uuid), 0,
  'Bia não vê a conexão de Ana');
select is((select count(*)::int from appointment_calendar_events where workspace_id = current_setting('teste.ws_ana')::uuid), 0,
  'Bia não vê a fila de Ana');
select is_empty($$ update calendar_connections set push_enabled = false
                   where workspace_id = current_setting('teste.ws_ana')::uuid returning id $$,
  'Bia não altera a conexão de Ana');
select is_empty($$ delete from calendar_connections where workspace_id = current_setting('teste.ws_ana')::uuid returning id $$,
  'Bia não apaga a conexão de Ana');

-- Membro do mesmo espaço também não vê a conexão de outra pessoa.
reset role;
insert into workspace_members (workspace_id, user_id, role)
  values (current_setting('teste.ws_ana')::uuid, '22222222-2222-4222-8222-222222222222', 'member');
set local role authenticated;
select is((select count(*)::int from calendar_connections where workspace_id = current_setting('teste.ws_ana')::uuid), 0,
  'colega do mesmo espaço não vê a conexão de Ana');

-- ---------------------------------------------------------------- anônimo
reset role;
set local role anon;
select throws_ok($$ select id from calendar_connections $$, '42501', null, 'anônimo não acessa conexões');

-- ---------------------------------------------------------------- desconectar
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
delete from calendar_connections;
reset role;
select is((select count(*)::int from appointment_calendar_events where workspace_id = current_setting('teste.ws_ana')::uuid), 0,
  'desconectar apaga os vínculos da conexão');

select * from finish();
rollback;
