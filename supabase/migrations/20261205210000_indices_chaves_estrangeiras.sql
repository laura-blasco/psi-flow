-- Índices para as chaves estrangeiras compostas que ainda não tinham um.
-- Sem eles, apagar ou arquivar um serviço, consultório ou canal obriga o banco a
-- varrer atendimentos e pacotes inteiros para aplicar o "on delete set null".
-- Achado do advisor de desempenho do Supabase (unindexed_foreign_keys) na auditoria de 2026-12-05.
-- Migração só aditiva: não muda dados nem permissões.

create index if not exists appointments_service_idx on public.appointments (workspace_id, service_id);
create index if not exists appointments_office_idx on public.appointments (workspace_id, office_id);
create index if not exists appointments_channel_idx on public.appointments (workspace_id, channel_id);

create index if not exists packages_service_idx on public.packages (workspace_id, service_id);
create index if not exists packages_office_idx on public.packages (workspace_id, office_id);
create index if not exists packages_channel_idx on public.packages (workspace_id, channel_id);

create index if not exists services_office_idx on public.services (workspace_id, office_id);
