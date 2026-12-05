-- Toda chave estrangeira das tabelas de negócio tem um índice que começa pelas
-- mesmas colunas, para que apagar um cadastro não varra tabelas inteiras.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(10);

select has_index('public', 'appointments', 'appointments_service_idx', array['workspace_id', 'service_id']);
select has_index('public', 'appointments', 'appointments_office_idx', array['workspace_id', 'office_id']);
select has_index('public', 'appointments', 'appointments_channel_idx', array['workspace_id', 'channel_id']);
select has_index('public', 'packages', 'packages_service_idx', array['workspace_id', 'service_id']);
select has_index('public', 'packages', 'packages_office_idx', array['workspace_id', 'office_id']);
select has_index('public', 'packages', 'packages_channel_idx', array['workspace_id', 'channel_id']);
select has_index('public', 'services', 'services_office_idx', array['workspace_id', 'office_id']);
select has_index('public', 'appointment_calendar_events', 'appointment_calendar_events_connection_idx',
  array['workspace_id', 'connection_id']);

select has_index('public', 'channels', 'channels_account_idx', array['workspace_id', 'account_id']);

-- Varredura geral: nenhuma FK do schema public sem índice que a cubra.
select is_empty(
  $$
    select c.conrelid::regclass::text || ' ' || c.conname
    from pg_constraint c
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and not exists (
        select 1
        from pg_index i
        where i.indrelid = c.conrelid
          and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
          and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] <@ c.conkey
      )
  $$,
  'toda chave estrangeira do schema public tem índice'
);

select * from finish();
rollback;
