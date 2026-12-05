-- Índice para a chave estrangeira channels -> accounts criada em contas_bancarias.
-- O teste 09_indices_chaves_estrangeiras exige índice em toda FK do schema public.
-- Migração só aditiva: não muda dados nem permissões.
create index if not exists channels_account_idx on public.channels (workspace_id, account_id);
