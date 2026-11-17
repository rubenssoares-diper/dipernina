create table public.avisos_equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null default '',
  telefone text not null unique,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.avisos_equipe to authenticated;
grant all on public.avisos_equipe to service_role;
alter table public.avisos_equipe enable row level security;
create policy "admins gerenciam avisos" on public.avisos_equipe
  for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

alter table public.configuracao add column if not exists aviso_template_nome text;
alter table public.configuracao add column if not exists aviso_template_status text;
alter table public.conversas add column if not exists aviso_equipe_em timestamptz;