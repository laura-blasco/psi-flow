-- Índice para a chave estrangeira canal → conta (channels_account_fk), criada na
-- migração das contas bancárias depois da migração de índices. Sem ele, arquivar
-- ou apagar uma conta varre a tabela de canais. Só aditiva.
create index if not exists channels_account_idx on public.channels (workspace_id, account_id);
