-- =============================================================================
-- Sincro · Migração 6: perfil profissional
--
-- Dados de apresentação e de trabalho da psicóloga dona do espaço: como ela
-- se apresenta (título, registro no conselho, especialidades, abordagem,
-- público, bio), como é encontrada (telefone, e-mail, site, Instagram) e como
-- recebe (chave PIX). Tudo opcional; o nome continua em profiles.full_name e
-- o nome do consultório/marca em workspaces.name.
--
-- Uma linha por espaço de trabalho (chave = workspace_id), criada na primeira
-- vez que ela salva. Migração só aditiva: nenhuma tabela existente muda.
-- Mesmo padrão das anteriores: workspace_id + RLS, auditoria só com nomes de
-- campos, privilégios por coluna.
-- =============================================================================

create table public.professional_profiles (
  workspace_id           uuid primary key references public.workspaces (id) on delete cascade,
  professional_title     text check (professional_title is null or char_length(btrim(professional_title)) between 1 and 80),
  council_registration   text check (council_registration is null or char_length(btrim(council_registration)) between 1 and 40),
  specialties            text check (specialties is null or char_length(btrim(specialties)) between 1 and 300),
  approach               text check (approach is null or char_length(btrim(approach)) between 1 and 120),
  audience               text check (audience is null or char_length(btrim(audience)) between 1 and 120),
  bio                    text check (bio is null or char_length(btrim(bio)) between 1 and 1000),
  phone                  text check (phone is null or phone ~ '^[0-9 ()+.-]{8,40}$'),
  contact_email          text check (contact_email is null or (char_length(contact_email) <= 254 and contact_email ~ '^[^@\s]+@[^@\s]+$')),
  website                text check (website is null or (char_length(website) <= 300 and website ~* '^https?://')),
  instagram              text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  pix_key                text check (pix_key is null or char_length(btrim(pix_key)) between 1 and 140),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
comment on table public.professional_profiles is
  'Perfil profissional da dona do espaço: apresentação, contato de trabalho e chave PIX. Tudo opcional.';
comment on column public.professional_profiles.council_registration is 'Registro no conselho, ex.: CRP 06/123456.';
comment on column public.professional_profiles.instagram is 'Só o nome de usuário, sem @.';
comment on column public.professional_profiles.pix_key is 'Chave PIX para receber dos pacientes (e-mail, telefone, CPF/CNPJ ou aleatória).';

create trigger professional_profiles_set_updated_at before update on public.professional_profiles
  for each row execute function private.set_updated_at();
create trigger professional_profiles_audit after insert or update or delete on public.professional_profiles
  for each row execute function private.audit_row();

alter table public.professional_profiles enable row level security;

create policy "membros leem" on public.professional_profiles for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "membros criam" on public.professional_profiles for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));
create policy "membros alteram" on public.professional_profiles for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));

-- Sem delete pelo cliente: limpar o perfil é salvar os campos vazios.
revoke all on public.professional_profiles from anon, authenticated;
grant select on public.professional_profiles to authenticated;
grant insert (workspace_id, professional_title, council_registration, specialties, approach, audience, bio,
              phone, contact_email, website, instagram, pix_key)
  on public.professional_profiles to authenticated;
grant update (professional_title, council_registration, specialties, approach, audience, bio,
              phone, contact_email, website, instagram, pix_key)
  on public.professional_profiles to authenticated;
