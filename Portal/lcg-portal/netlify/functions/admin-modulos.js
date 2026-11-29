const { rest, enc } = require('./lib/supa');
const { requireSocio, audit } = require('./lib/admin');
const { json, parseBody, safe } = require('./lib/http');

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;

function validar(b, parcial) {
  const out = {};
  if (!parcial || b.nombre !== undefined) {
    const n = String(b.nombre || '').trim();
    if (!n) return { error: 'Falta el nombre' };
    if (n.length > 60) return { error: 'El nombre es demasiado largo' };
    out.nombre = n;
  }
  if (!parcial || b.descripcion !== undefined) out.descripcion = String(b.descripcion || '').trim().slice(0, 200);
  if (!parcial || b.orden !== undefined) {
    const o = Number(b.orden === undefined || b.orden === '' ? 0 : b.orden);
    if (!Number.isInteger(o)) return { error: 'El orden debe ser un número entero' };
    out.orden = o;
  }
  if (!parcial || b.visible !== undefined) out.visible = b.visible !== false;
  return { out };
}

exports.handler = safe(async (event) => {
  const gate = await requireSocio(event);
  if (gate.error) return gate.error;
  const { actor } = gate;
  const method = event.httpMethod;

  if (method === 'GET') {
    const [modulos, apps] = await Promise.all([
      rest.select('portal_modulos', 'order=orden.asc,nombre.asc'),
      rest.select('portal_apps'),
    ]);
    return json(200, { modulos: modulos.map((m) => ({ ...m, apps: apps.filter((a) => a.modulo === m.id).length })) });
  }

  const b = parseBody(event);
  if (!b) return json(400, { error: 'JSON inválido' });

  if (method === 'POST') {
    const id = String(b.id || '').trim().toLowerCase();
    if (!SLUG_RE.test(id)) return json(400, { error: 'El identificador solo puede tener minúsculas, números y guiones (ej. calidad)' });
    if ((await rest.select('portal_modulos', `id=eq.${enc(id)}`)).length) return json(409, { error: 'Ya existe un módulo con ese identificador' });
    const v = validar(b, false);
    if (v.error) return json(400, { error: v.error });
    const modulo = await rest.insert('portal_modulos', { id, ...v.out });
    await audit(actor, 'crear_modulo', id, v.out);
    return json(201, { modulo });
  }

  if (method === 'PUT') {
    if (!b.id) return json(400, { error: 'Falta el id' });
    if (!(await rest.select('portal_modulos', `id=eq.${enc(b.id)}`)).length) return json(404, { error: 'Módulo no encontrado' });
    const v = validar(b, true);
    if (v.error) return json(400, { error: v.error });
    if (!Object.keys(v.out).length) return json(400, { error: 'No hay cambios' });
    const modulo = await rest.patch('portal_modulos', `id=eq.${enc(b.id)}`, v.out);
    await audit(actor, 'editar_modulo', b.id, v.out);
    return json(200, { modulo });
  }

  return json(405, { error: 'Método no permitido' });
});
