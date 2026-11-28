-- =====================================================================
-- Portal Cofki · Fase B1 (módulos de Cofki OS)
-- Pégalo completo en Supabase > SQL Editor > New query > Run.
-- Es seguro correrlo más de una vez. No toca tus otras tablas.
-- =====================================================================

-- 1) Catálogo de módulos
create table if not exists public.portal_modulos (
  id text primary key,
  nombre text not null,
  descripcion text not null default '',
  orden int not null default 0,
  visible boolean not null default true
);

insert into public.portal_modulos (id, nombre, descripcion, orden) values
  ('rrhh',          'Recursos Humanos',  'Personal, contratación y capacitación',            20),
  ('operaciones',   'Operaciones',       'Operación diaria de las sucursales',               30),
  ('compras',       'Compras',           'Solicitudes, proveedores y abastecimiento',        40),
  ('finanzas',      'Finanzas',          'Cuentas, facturas y estados financieros',          50),
  ('bi',            'Indicadores / BI',  'Dashboards e indicadores del negocio',             60),
  ('clientes',      'Clientes',          'Reservas, experiencia y servicio al cliente',      70),
  ('marketing',     'Marketing',         'Campañas, redes y promociones',                    80),
  ('franquicias',   'Franquicias',       'Esquema y seguimiento de franquicias',             90),
  ('administracion','Administración',    'Gestión administrativa y legal',                  100),
  ('configuracion', 'Configuración',     'Ajustes del sistema',                             110),
  ('ia',            'IA Cofki',          'Asistentes e inteligencia artificial',            120)
on conflict (id) do nothing;

-- 2) Permisos y seguridad (RLS)
alter table public.portal_modulos enable row level security;
drop policy if exists portal_modulos_lectura on public.portal_modulos;
create policy portal_modulos_lectura on public.portal_modulos
  for select to authenticated
  using (exists (select 1 from public.portal_perfiles p where p.id = auth.uid() and p.activo));

grant all on table public.portal_modulos to service_role;
grant select on public.portal_modulos to authenticated;

-- 3) Asignar las apps actuales a su módulo (solo si aún no tienen uno)
update public.portal_apps set modulo = 'operaciones' where modulo is null and id in
  ('inventarios-diarios','inventarios-semanales','checklist-apertura-cierre','llegadas-hostess-pueblo-serena',
   'auditorias-operativas','auditorias-semanales','estandarizacion-recetas');
update public.portal_apps set modulo = 'clientes'   where modulo is null and id = 'reservas';
update public.portal_apps set modulo = 'rrhh'       where modulo is null and id = 'entrevistas';
update public.portal_apps set modulo = 'compras'    where modulo is null and id = 'solicitudes-compras';
update public.portal_apps set modulo = 'finanzas'   where modulo is null and id in ('cuentas-por-pagar','registro-facturas-proveedores');
update public.portal_apps set modulo = 'bi'         where modulo is null and id = 'dashboards-comerciales-financieros';
update public.portal_apps set modulo = 'marketing'  where modulo is null and id = 'christmas-tracker';
