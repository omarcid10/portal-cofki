const { ROLE_LEVEL } = require('./lib/auth');
const STATIC_APPS = require('./lib/apps');
const { getSession } = require('./lib/session');
const { rest } = require('./lib/supa');
const { accentFor, ROLE_LABEL } = require('./lib/roles');
const { json, safe } = require('./lib/http');

exports.handler = safe(async (event) => {
  const session = await getSession(event);
  if (!session) return json(401, { error: 'No autenticado' });

  // Sesión temporal por nivel: catálogo estático de lib/apps.js (comportamiento anterior)
  if (session.legacy) {
    const userLevel = ROLE_LEVEL[session.role] || 0;
    const visible = STATIC_APPS
      .filter((app) => {
        if (Array.isArray(app.onlyTiers)) return app.onlyTiers.includes(session.role);
        return (ROLE_LEVEL[app.minTier] || 0) <= userLevel;
      })
      .map((app) => ({ id: app.id, name: app.name, description: app.description, url: app.url, minTier: app.minTier }));
    return json(200, { role: session.role, roleLabel: session.role, legacy: true, isAdmin: session.role === 'socios', apps: visible });
  }

  // Sesión individual: catálogo en Supabase, filtrado por rol y sucursal
  const rows = await rest.select('portal_apps', 'estado=eq.disponible&order=orden.asc,nombre.asc');
  const esSocio = session.role === 'socios';
  const apps = rows
    .filter((a) => (a.roles_autorizados || []).includes(session.role))
    .filter((a) => {
      const suc = a.sucursales_autorizadas || [];
      if (!suc.length || esSocio) return true; // vacío = todas las sucursales; socios ven todas
      return suc.some((s) => (session.sucursales || []).includes(s));
    })
    .map((a) => ({ id: a.id, name: a.nombre, description: a.descripcion, url: a.url, modulo: a.modulo || null, minTier: accentFor(a.roles_autorizados) }));

  // Módulos (Fase B1). Si la tabla aún no existe, el portal sigue funcionando sin módulos.
  // Cada persona ve solo los módulos con apps para ella; los socios ven además los vacíos como "próximamente".
  let modulos = [];
  try {
    const mods = await rest.select('portal_modulos', 'visible=eq.true&order=orden.asc,nombre.asc');
    modulos = mods
      .map((m) => ({ id: m.id, nombre: m.nombre, descripcion: m.descripcion, total: apps.filter((a) => a.modulo === m.id).length }))
      .filter((m) => m.total > 0 || esSocio)
      .map((m) => ({ ...m, proximamente: m.total === 0 }));
  } catch (e) {
    console.error('portal error: modulos no disponibles -', e.message);
  }

  // Anuncios vigentes para este rol (Fase B3). Si la tabla aún no existe, se omiten.
  let anuncios = [];
  try {
    const hoy = new Date().toISOString().slice(0, 10);
    anuncios = (await rest.select('portal_anuncios', 'activo=eq.true&order=id.desc&limit=20'))
      .filter((n) => !n.vence || n.vence >= hoy)
      .filter((n) => !(n.roles_destino || []).length || n.roles_destino.includes(session.role))
      .slice(0, 5)
      .map((n) => ({ id: n.id, titulo: n.titulo, mensaje: n.mensaje }));
  } catch (e) {
    console.error('portal error: anuncios no disponibles -', e.message);
  }

  // Nombres de sucursales para el saludo de Inicio
  let sucursalesNombres = [];
  try {
    const catalogo = await rest.select('portal_sucursales', 'order=orden.asc');
    sucursalesNombres = catalogo.filter((c) => esSocio || (session.sucursales || []).includes(c.codigo)).map((c) => c.nombre);
  } catch (e) { /* sin nombres: el saludo omite las sucursales */ }

  return json(200, {
    role: session.role,
    roleLabel: ROLE_LABEL[session.role] || session.role,
    nombre: session.nombre,
    sucursales: session.sucursales,
    legacy: false,
    isAdmin: esSocio,
    modulos,
    anuncios,
    sucursalesNombres,
    apps,
  });
});
