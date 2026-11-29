-- =====================================================================
-- Portal Cofki · Fase B3 (anuncios del equipo)
-- Pégalo completo en Supabase > SQL Editor > New query > Run.
-- Es seguro correrlo más de una vez. No toca tus otras tablas.
-- (Los módulos ya existen desde la Fase B1; no requieren SQL nuevo.)
-- =====================================================================

create table if not exists public.portal_anuncios (
  id bigint generated always as identity primary key,
  titulo text not null,
  mensaje text not null default '',
  roles_destino text[] not null default '{}',   -- vacío = lo ven todos los roles
  activo boolean not null default true,
  vence date,                                   -- opcional: último día que se muestra
  creado_por text,
  creado_en timestamptz not null default now()
);

-- Solo el servidor (service_role) lee y escribe; el navegador nunca toca esta tabla directo.
alter table public.portal_anuncios enable row level security;
grant all on table public.portal_anuncios to service_role;
grant usage, select on sequence public.portal_anuncios_id_seq to service_role;
