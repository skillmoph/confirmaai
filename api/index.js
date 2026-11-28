import { put, get, list, del } from '@vercel/blob';
import crypto from 'node:crypto';

const rid = (n = 10) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n).toLowerCase();
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const clip = (s, n) => String(s ?? '').slice(0, n);

async function readJson(path) {
  try {
    const r = await get(path, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch (e) { return null; }
}
async function writeJson(path, data) {
  await put(path, JSON.stringify(data), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 });
}
async function listGuests(id) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: `events/${id}/guests/`, cursor, limit: 1000 });
    const items = await Promise.all(r.blobs.map((b) => readJson(b.pathname)));
    out.push(...items.filter(Boolean));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
function publicEvent(ev) {
  const { adminHash, ...rest } = ev;
  return rest;
}
function cleanEvent(b, base = {}) {
  const ev = { ...base };
  if (b.title !== undefined) ev.title = clip(b.title, 120);
  if (b.date !== undefined) ev.date = clip(b.date, 10);
  if (b.time !== undefined) ev.time = clip(b.time, 5);
  if (b.deadline !== undefined) ev.deadline = clip(b.deadline, 16);
  if (b.location !== undefined) ev.location = clip(b.location, 300);
  if (b.type !== undefined) ev.type = clip(b.type, 40);
  if (b.message !== undefined) ev.message = clip(b.message, 1000);
  if (b.canva !== undefined) ev.canva = clip(b.canva, 300);
  if (b.allowCompanions !== undefined) ev.allowCompanions = !!b.allowCompanions;
  if (b.maxCompanions !== undefined) ev.maxCompanions = Math.max(0, Math.min(10, parseInt(b.maxCompanions) || 0));
  if (b.contributions !== undefined) {
    const c = b.contributions || {};
    ev.contributions = {
      enabled: !!c.enabled,
      pixKey: clip(c.pixKey, 140),
      receiver: clip(c.receiver, 100),
      requireProof: !!c.requireProof,
      currency: ['BRL', 'USD', 'EUR', 'GBP'].includes(c.currency) ? c.currency : 'BRL',
      gifts: (Array.isArray(c.gifts) ? c.gifts : []).slice(0, 60).map((g) => ({ id: clip(g.id || rid(6), 12), name: clip(g.name, 100), value: Math.max(0, Number(g.value) || 0) })).filter((g) => g.name),
    };
  }
  if (b.tags !== undefined) ev.tags = (Array.isArray(b.tags) ? b.tags : []).map((t) => clip(t, 30)).filter(Boolean).slice(0, 40);
  return ev;
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}
async function adminEvent(id, token) {
  const ev = await readJson(`events/${id}/event.json`);
  if (!ev || !token || sha(token) !== ev.adminHash) return null;
  return ev;
}
function deadlinePassed(ev) {
  if (!ev.deadline) return false;
  const d = ev.deadline.length <= 10 ? ev.deadline + 'T23:55:00' : ev.deadline;
  return Date.now() > new Date(d + '-03:00').getTime();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const url = new URL(req.url, 'http://x');
    const a = url.searchParams.get('a');
    const id = clip(url.searchParams.get('id'), 24);
    const b = req.method === 'POST' ? await body(req) : {};
    const token = req.headers['x-admin'] || '';
    const send = (code, o) => res.status(code).json(o);

    if (a === 'create') {
      const ev = cleanEvent(b, { allowCompanions: true, maxCompanions: 3, tags: [], contributions: { enabled: false, gifts: [], currency: 'BRL' } });
      if (!ev.title) return send(400, { error: 'Informe o nome do evento' });
      ev.id = rid(8);
      const adminToken = rid(24);
      ev.adminHash = sha(adminToken);
      ev.createdAt = Date.now();
      await writeJson(`events/${ev.id}/event.json`, ev);
      return send(200, { id: ev.id, adminToken });
    }
    if (a === 'event') {
      const ev = await readJson(`events/${id}/event.json`);
      if (!ev) return send(404, { error: 'Evento não encontrado' });
      const out = publicEvent(ev);
      const guests = await listGuests(id);
      out.confirmedCount = guests.filter((g) => g.status === 'yes').reduce((n, g) => n + 1 + (g.companions || []).length, 0);
      out.closed = deadlinePassed(ev);
      const g = url.searchParams.get('g');
      if (g) {
        const guest = guests.find((x) => x.id === g);
        if (guest) out.invited = { id: guest.id, name: guest.name, status: guest.status, companions: guest.companions || [] };
      }
      return send(200, out);
    }
    if (a === 'rsvp' && req.method === 'POST') {
      const ev = await readJson(`events/${id}/event.json`);
      if (!ev) return send(404, { error: 'Evento não encontrado' });
      if (deadlinePassed(ev)) return send(400, { error: 'O prazo para confirmar presença já acabou.' });
      const name = clip(b.name, 80).trim();
      if (name.split(' ').filter(Boolean).length < 2) return send(400, { error: 'Informe nome e sobrenome.' });
      const status = b.status === 'no' ? 'no' : 'yes';
      let companions = [];
      if (ev.allowCompanions && status === 'yes') companions = (Array.isArray(b.companions) ? b.companions : []).map((c) => clip(c, 80).trim()).filter(Boolean).slice(0, ev.maxCompanions || 10);
      const guests = await listGuests(id);
      let existing = b.inviteId ? guests.find((g) => g.id === b.inviteId) : null;
      if (!existing) {
        const dup = guests.find((g) => norm(g.name) === norm(name) && g.status !== 'pending');
        if (dup) return send(409, { error: 'Já existe uma confirmação com esse nome. Se for você, fale com o organizador.' });
        const pend = guests.find((g) => norm(g.name) === norm(name) && g.status === 'pending');
        if (pend) existing = pend;
      }
      if (existing && existing.status !== 'pending' && b.inviteId && !b.update) {
        // allow changing own answer through the personal link
      }
      const guest = existing || { id: rid(10), createdAt: Date.now(), tags: [] };
      guest.name = existing && existing.nominal ? existing.name : name;
      guest.status = status;
      guest.companions = companions;
      guest.answeredAt = Date.now();
      if (b.proof && typeof b.proof === 'string' && b.proof.length < 1500000 && b.proof.startsWith('data:')) guest.proof = b.proof;
      if (b.gift) guest.gift = clip(b.gift, 100);
      await writeJson(`events/${id}/guests/${guest.id}.json`, guest);
      return send(200, { ok: true, guestId: guest.id });
    }
    if (a === 'admin') {
      const ev = await adminEvent(id, token);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const guests = await listGuests(id);
      return send(200, { event: publicEvent(ev), guests });
    }
    if (a === 'update' && req.method === 'POST') {
      const ev = await adminEvent(id, token);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const n = cleanEvent(b, ev);
      await writeJson(`events/${id}/event.json`, n);
      return send(200, { event: publicEvent(n) });
    }
    if (a === 'invite' && req.method === 'POST') {
      const ev = await adminEvent(id, token);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const names = (Array.isArray(b.names) ? b.names : []).map((x) => clip(x, 80).trim()).filter(Boolean).slice(0, 300);
      const existing = await listGuests(id);
      const have = new Set(existing.map((g) => norm(g.name)));
      const created = [];
      for (const name of names) {
        if (have.has(norm(name))) continue;
        have.add(norm(name));
        const g = { id: rid(10), name, nominal: true, status: 'pending', companions: [], tags: [], createdAt: Date.now() };
        await writeJson(`events/${id}/guests/${g.id}.json`, g);
        created.push(g);
      }
      return send(200, { created });
    }
    if (a === 'bulk' && req.method === 'POST') {
      const ev = await adminEvent(id, token);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const ids = (Array.isArray(b.ids) ? b.ids : []).map((x) => clip(x, 24));
      const tag = clip(b.tag, 30);
      for (const gid of ids) {
        const path = `events/${id}/guests/${gid}.json`;
        const g = await readJson(path);
        if (!g) continue;
        if (b.op === 'delete') { await del(path); continue; }
        if (b.op === 'addTag' && tag) g.tags = [...new Set([...(g.tags || []), tag])];
        if (b.op === 'removeTag') g.tags = (g.tags || []).filter((t) => t !== tag);
        if (b.op === 'status' && ['yes', 'no', 'pending'].includes(b.status)) g.status = b.status;
        await writeJson(path, g);
      }
      if (b.op === 'addTag' && tag && !(ev.tags || []).includes(tag)) { ev.tags = [...(ev.tags || []), tag]; await writeJson(`events/${id}/event.json`, ev); }
      return send(200, { ok: true });
    }
    if (a === 'delete' && req.method === 'POST') {
      const ev = await adminEvent(id, token);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const r = await list({ prefix: `events/${id}/`, limit: 1000 });
      if (r.blobs.length) await del(r.blobs.map((x) => x.url));
      return send(200, { ok: true });
    }
    return send(404, { error: 'not found' });
  } catch (e) {
    return res.status(500).json({ error: 'Erro interno', detail: String(e && e.message || e).slice(0, 200) });
  }
}
