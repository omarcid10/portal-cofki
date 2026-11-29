const { rest, enc } = require('./lib/supa');
const { ROLES } = require('./lib/roles');
const { requireSocio, audit } = require('./lib/admin');
const { json, parseBody, safe } = require('./lib/http');

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;

function validar(b, parcial) {
  const out = {};
  if (!parcial || b.titulo !== undefined) {
    const t = String(b.titulo || '').trim();
    if (!t) return { error: 'Falta el título' };
    if (t.length > 100) return { error: 'El título es demasiado largo (máx. 100)' };
    out.titulo = t;
  }
  if (!parcial || b.mensaje !== undefined) {
    const m = String(b.mensaje || '').trim();
    if (m.length > 500) return { error: 'El mensaje es demasiado largo (máx. 500)' };
    out.mensaje = m;
  }
  if (!parcial || b.roles_destino !== undefined) {
    const r = Array.isArray(b.roles_destino) ? b.roles_destino : [];
    if (r.some((x) => !ROLES.includes(x))) return { error: 'Rol inválido' };
    out.roles_destino = r;
  }
  if (!parcial || b.vence !== undefined) {
    const v = b.vence ? String(b.vence) : null;
    if (v && !FECHA_RE.test(v)) return { error: 'Fecha inválida' };
    out.vence = v;
  }
  if (!parcial || b.activo !== undefined) out.activo = b.activo !== false;
  return { out };
}

exports.handler = safe(async (event) => {
  const gate = await requireSocio(event);
  if (gate.error) return gate.error;
  const { actor } = gate;
  const method = event.httpMethod;

  if (method === 'GET') {
    return json(200, { anuncios: await rest.select('portal_anuncios', 'order=id.desc&limit=100'), roles: ROLES });
  }

  if (method === 'DELETE') {
    const id = Number((event.queryStringParameters || {}).id);
    if (!Number.isInteger(id)) return json(400, { error: 'Falta el id' });
    await rest.remove('portal_anuncios', `id=eq.${enc(id)}`);
    await audit(actor, 'eliminar_anuncio', String(id), {});
    return json(200, { ok: true });
  }

  const b = parseBody(event);
  if (!b) return json(400, { error: 'JSON inválido' });

  if (method === 'POST') {
    const v = validar(b, false);
    if (v.error) return json(400, { error: v.error });
    const anuncio = await rest.insert('portal_anuncios', { ...v.out, creado_por: actor });
    await audit(actor, 'crear_anuncio', String(anuncio.id), { titulo: v.out.titulo });
    return json(201, { anuncio });
  }

  if (method === 'PUT') {
    const id = Number(b.id);
    if (!Number.isInteger(id)) return json(400, { error: 'Falta el id' });
    if (!(await rest.select('portal_anuncios', `id=eq.${id}`)).length) return json(404, { error: 'Anuncio no encontrado' });
    const v = validar(b, true);
    if (v.error) return json(400, { error: v.error });
    if (!Object.keys(v.out).length) return json(400, { error: 'No hay cambios' });
    const anuncio = await rest.patch('portal_anuncios', `id=eq.${id}`, v.out);
    await audit(actor, 'editar_anuncio', String(id), v.out);
    return json(200, { anuncio });
  }

  return json(405, { error: 'Método no permitido' });
});
