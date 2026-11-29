import crypto from 'node:crypto';

/* ---- Cloudflare D1 (free tier) via REST API ---- */
const CF_ACCOUNT = process.env.CF_ACCOUNT_ID;
const CF_DB = process.env.CF_D1_DATABASE_ID;
const CF_TOKEN = process.env.CF_API_TOKEN;

async function d1(sql, params = []) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/d1/database/${CF_DB}/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${CF_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const j = await r.json().catch(() => null);
  if (!j || !j.success) throw new Error('db: ' + JSON.stringify((j && j.errors) || r.status).slice(0, 200));
  return j.result[0];
}
const readEvent = async (id) => {
  const r = await d1('SELECT data FROM events WHERE id = ?', [id]);
  return r.results[0] ? JSON.parse(r.results[0].data) : null;
};
const writeEvent = (ev) =>
  d1('INSERT INTO events (id, data, admin_hash, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, admin_hash = excluded.admin_hash',
    [ev.id, JSON.stringify(ev), ev.adminHash, ev.createdAt]);
const readGuest = async (id, gid) => {
  const r = await d1('SELECT data FROM guests WHERE event_id = ? AND id = ?', [id, gid]);
  return r.results[0] ? JSON.parse(r.results[0].data) : null;
};
async function writeGuests(id, guests) {
  for (let i = 0; i < guests.length; i += 40) {
    const chunk = guests.slice(i, i + 40);
    const sql = 'INSERT INTO guests (event_id, id, data, created_at) VALUES ' + chunk.map(() => '(?, ?, ?, ?)').join(', ') +
      ' ON CONFLICT(event_id, id) DO UPDATE SET data = excluded.data';
    await d1(sql, chunk.flatMap((g) => [id, g.id, JSON.stringify(g), g.createdAt || Date.now()]));
  }
}
const writeGuest = (id, g) => writeGuests(id, [g]);

/* ---- optional account system (login) ---- */
let authReady = false;
async function ensureAuth() {
  if (authReady) return;
  await d1('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, pass_hash TEXT, salt TEXT, created_at INTEGER)');
  await d1('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT, created_at INTEGER, expires_at INTEGER)');
  authReady = true;
}
const hashPass = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');
async function newSession(uid) {
  await ensureAuth();
  await d1('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
  const tok = crypto.randomBytes(32).toString('base64url');
  await d1('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [tok, uid, Date.now(), Date.now() + 90 * 864e5]);
  return tok;
}
async function sessionUser(req) {
  const h = req.headers['authorization'] || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  await ensureAuth();
  const r = await d1('SELECT user_id, expires_at FROM sessions WHERE token = ?', [clip(m[1], 100)]);
  const s = r.results[0];
  if (!s || s.expires_at < Date.now()) return null;
  const u = await d1('SELECT id, email, name FROM users WHERE id = ?', [s.user_id]);
  return u.results[0] || null;
}
const listGuests = async (id) => {
  const r = await d1('SELECT data FROM guests WHERE event_id = ? ORDER BY created_at ASC', [id]);
  return r.results.map((x) => JSON.parse(x.data)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
};

/* ---- helpers (unchanged semantics) ---- */
const rid = (n = 10) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n).toLowerCase();
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const clip = (s, n) => String(s ?? '').slice(0, n);

/* ---- SEO helpers: per-event invite page (Open Graph) ---- */
const BASE = 'https://vemprafesta.vercel.app';
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
function fmtPt(d, t) {
  const [y, m, da] = String(d || '').split('-').map(Number);
  if (!y || !m || !da) return '';
  const wd = DIAS[new Date(y, m - 1, da).getDay()];
  const s = `${wd}, ${da} de ${MESES[m - 1]} de ${y}`;
  return t ? `${s} às ${t}` : s;
}
function inviteHtml({ title, desc, url, ogImg }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${escH(title)}</title>
<meta name="description" content="${escH(desc)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#1a73e8">
<meta name="robots" content="noindex,nofollow">
<link rel="canonical" href="${escH(url)}">
<meta property="og:site_name" content="Vem pra Festa">
<meta property="og:locale" content="pt_BR">
<meta property="og:type" content="website">
<meta property="og:title" content="${escH(title)}">
<meta property="og:description" content="${escH(desc)}">
<meta property="og:url" content="${escH(url)}">
<meta property="og:image" content="${escH(ogImg)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escH(title)}">
<meta name="twitter:description" content="${escH(desc)}">
<meta name="twitter:image" content="${escH(ogImg)}">
<link rel="apple-touch-icon" href="/img/icone-app.png">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<div id="app"></div>
<div id="toast" class="toast"></div>
<script src="/qrcode.js"></script>
<script src="/app.js"></script>
</body>
</html>`;
}

function publicEvent(ev) {
  const { adminHash, userId, managePassHash, managePassSalt, ...rest } = ev;
  return { ...rest, hasOwner: !!userId, hasManagePass: !!managePassHash };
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
  if (b.bannerImg !== undefined) {
    if (typeof b.bannerImg === 'string' && b.bannerImg.startsWith('data:image/') && b.bannerImg.length < 1400000) ev.bannerImg = b.bannerImg;
    else delete ev.bannerImg;
  }
  if (b.profileImg !== undefined) {
    if (typeof b.profileImg === 'string' && b.profileImg.startsWith('data:image/') && b.profileImg.length < 500000) ev.profileImg = b.profileImg;
    else delete ev.profileImg;
  }
  return ev;
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}
async function adminEvent(id, token, user) {
  const ev = await readEvent(id);
  if (!ev) return null;
  if (token && sha(token) === ev.adminHash) return ev;
  if (user && ev.userId && ev.userId === user.id) return ev;
  return null;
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
    const user = await sessionUser(req);
    const send = (code, o) => res.status(code).json(o);

    if (a === 'signup' && req.method === 'POST') {
      await ensureAuth();
      const name = clip(b.name, 80).trim();
      const email = clip(b.email, 120).trim().toLowerCase();
      const pw = String(b.password || '');
      if (!name) return send(400, { error: 'Informe seu nome' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return send(400, { error: 'Informe um e-mail válido' });
      if (pw.length < 6) return send(400, { error: 'A senha precisa ter pelo menos 6 caracteres' });
      const dup = await d1('SELECT id FROM users WHERE email = ?', [email]);
      if (dup.results[0]) return send(409, { error: 'Já existe uma conta com esse e-mail. Faça login.' });
      const uid = rid(12);
      const salt = crypto.randomBytes(16).toString('hex');
      await d1('INSERT INTO users (id, email, name, pass_hash, salt, created_at) VALUES (?, ?, ?, ?, ?, ?)', [uid, email, name, hashPass(pw, salt), salt, Date.now()]);
      const tok = await newSession(uid);
      return send(200, { token: tok, user: { name, email } });
    }
    if (a === 'login' && req.method === 'POST') {
      await ensureAuth();
      const email = clip(b.email, 120).trim().toLowerCase();
      const pw = String(b.password || '');
      const r = await d1('SELECT id, name, email, pass_hash, salt FROM users WHERE email = ?', [email]);
      const u = r.results[0];
      const ok = u && crypto.timingSafeEqual(Buffer.from(hashPass(pw, u.salt)), Buffer.from(u.pass_hash));
      if (!ok) return send(401, { error: 'E-mail ou senha incorretos' });
      const tok = await newSession(u.id);
      return send(200, { token: tok, user: { name: u.name, email: u.email } });
    }
    if (a === 'logout' && req.method === 'POST') {
      const h = req.headers['authorization'] || '';
      const m = h.match(/^Bearer\s+(.+)$/i);
      if (m) { await ensureAuth(); await d1('DELETE FROM sessions WHERE token = ?', [clip(m[1], 100)]); }
      return send(200, { ok: true });
    }
    if (a === 'me') {
      if (!user) return send(401, { error: 'Sessão expirada. Faça login de novo.' });
      return send(200, { user: { name: user.name, email: user.email } });
    }
    if (a === 'myevents') {
      if (!user) return send(401, { error: 'Faça login para ver seus eventos' });
      const r = await d1(`SELECT data FROM events WHERE json_extract(data, '$.userId') = ? ORDER BY created_at DESC LIMIT 100`, [user.id]);
      const events = r.results.map((x) => { const e = JSON.parse(x.data); return { id: e.id, title: e.title, date: e.date, time: e.time, location: e.location, createdAt: e.createdAt }; });
      return send(200, { events });
    }

    if (a === 'create') {
      const ev = cleanEvent(b, { allowCompanions: true, maxCompanions: 3, tags: [], contributions: { enabled: false, gifts: [], currency: 'BRL' } });
      if (!ev.title) return send(400, { error: 'Informe o nome do evento' });
      ev.id = rid(8);
      const adminToken = rid(24);
      ev.adminHash = sha(adminToken);
      ev.createdAt = Date.now();
      if (user) ev.userId = user.id;
      await writeEvent(ev);
      return send(200, { id: ev.id, adminToken });
    }
    if (a === 'event') {
      const ev = await readEvent(id);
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
      const ev = await readEvent(id);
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
      const guest = existing || { id: rid(10), createdAt: Date.now(), tags: [] };
      guest.name = existing && existing.nominal ? existing.name : name;
      guest.status = status;
      guest.companions = companions;
      guest.answeredAt = Date.now();
      if (b.proof && typeof b.proof === 'string' && b.proof.length < 600000 && b.proof.startsWith('data:')) guest.proof = b.proof;
      if (b.gift) guest.gift = clip(b.gift, 100);
      await writeGuest(id, guest);
      return send(200, { ok: true, guestId: guest.id });
    }
    if (a === 'admin') {
      const ev = await adminEvent(id, token, user);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const guests = await listGuests(id);
      return send(200, { event: publicEvent(ev), guests });
    }
    if (a === 'update' && req.method === 'POST') {
      const ev = await adminEvent(id, token, user);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const n = cleanEvent(b, ev);
      await writeEvent(n);
      return send(200, { event: publicEvent(n) });
    }
    if (a === 'invite' && req.method === 'POST') {
      const ev = await adminEvent(id, token, user);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const names = (Array.isArray(b.names) ? b.names : []).map((x) => clip(x, 80).trim()).filter(Boolean).slice(0, 300);
      const existing = await listGuests(id);
      const have = new Set(existing.map((g) => norm(g.name)));
      const created = [];
      for (const name of names) {
        if (have.has(norm(name))) continue;
        have.add(norm(name));
        created.push({ id: rid(10), name, nominal: true, status: 'pending', companions: [], tags: [], createdAt: Date.now() });
      }
      if (created.length) await writeGuests(id, created);
      return send(200, { created });
    }
    if (a === 'bulk' && req.method === 'POST') {
      const ev = await adminEvent(id, token, user);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      const ids = (Array.isArray(b.ids) ? b.ids : []).map((x) => clip(x, 24));
      const tag = clip(b.tag, 30);
      if (b.op === 'delete') {
        if (user && ev.userId && user.id === ev.userId) {
          const pw = String(b.password || '');
          const ur = await d1('SELECT pass_hash, salt FROM users WHERE id = ?', [user.id]);
          const u = ur.results[0];
          if (!u || !pw || hashPass(pw, u.salt) !== u.pass_hash) return send(401, { error: 'Senha incorreta. Nada foi excluído.' });
        } else if (String(b.confirmText || '').trim().toUpperCase() !== 'EXCLUIR') {
          return send(400, { error: 'Digite EXCLUIR para confirmar a exclusão.' });
        }
        for (let i = 0; i < ids.length; i += 40) {
          const chunk = ids.slice(i, i + 40);
          await d1(`DELETE FROM guests WHERE event_id = ? AND id IN (${chunk.map(() => '?').join(',')})`, [id, ...chunk]);
        }
        return send(200, { ok: true });
      }
      const guests = (await Promise.all(ids.map((gid) => readGuest(id, gid)))).filter(Boolean);
      for (const g of guests) {
        if (b.op === 'addTag' && tag) g.tags = [...new Set([...(g.tags || []), tag])];
        if (b.op === 'removeTag') g.tags = (g.tags || []).filter((t) => t !== tag);
        if (b.op === 'status' && ['yes', 'no', 'pending'].includes(b.status)) g.status = b.status;
      }
      if (guests.length) await writeGuests(id, guests);
      if (b.op === 'addTag' && tag && !(ev.tags || []).includes(tag)) { ev.tags = [...(ev.tags || []), tag]; await writeEvent(ev); }
      return send(200, { ok: true });
    }
    if (a === 'delete' && req.method === 'POST') {
      const ev = await adminEvent(id, token, user);
      if (!ev) return send(403, { error: 'Link de administração inválido' });
      if (user && ev.userId && user.id === ev.userId) {
        const pw = String(b.password || '');
        const ur = await d1('SELECT pass_hash, salt FROM users WHERE id = ?', [user.id]);
        const u = ur.results[0];
        if (!u || !pw || hashPass(pw, u.salt) !== u.pass_hash) return send(401, { error: 'Senha incorreta. Nada foi excluído.' });
      } else if (ev.managePassHash) {
        const pw = String(b.password || '');
        if (!pw || hashPass(pw, ev.managePassSalt) !== ev.managePassHash) return send(401, { error: 'Senha de gestão incorreta. Nada foi excluído.' });
      } else {
        const p1 = String(b.newPassword || ''), p2 = String(b.newPassword2 || '');
        if (p1.length < 4) return send(400, { error: 'A senha de gestão precisa ter pelo menos 4 caracteres.' });
        if (p1 !== p2) return send(400, { error: 'As senhas não coincidem.' });
      }
      await d1('DELETE FROM guests WHERE event_id = ?', [id]);
      await d1('DELETE FROM events WHERE id = ?', [id]);
      return send(200, { ok: true });
    }
    if (a === 'og-img' && req.method === 'GET') {
      const ev = id ? await readEvent(id).catch(() => null) : null;
      const du = ev && typeof ev.bannerImg === 'string' ? ev.bannerImg : '';
      const mm = du.match(/^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/);
      if (!mm) {
        res.setHeader('Cache-Control', 'public, max-age=300');
        return res.redirect(302, '/img/og.jpg');
      }
      res.setHeader('Content-Type', mm[1] === 'png' ? 'image/png' : 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(200).send(Buffer.from(mm[2], 'base64'));
    }
    if (a === 'invite-page' && req.method === 'GET') {
      const ev = id ? await readEvent(id).catch(() => null) : null;
      const name = clip((ev && ev.title) || 'Convite', 120);
      const when = ev && ev.date ? fmtPt(ev.date, ev.time) : '';
      const where = ev && ev.location ? clip(ev.location, 120) : '';
      let desc = when ? `Você foi convidado: ${when}` : 'Você foi convidado!';
      if (where) desc += ` · ${where}`;
      desc += ' Confirme sua presença pelo link.';
      const ogImg = ev ? `${BASE}/api?a=og-img&id=${id}` : `${BASE}/img/og.jpg`;
      const html = inviteHtml({ title: `${name} | Vem pra Festa`, desc, url: `${BASE}/e/${id}`, ogImg });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.status(200).send(html);
    }
    return send(404, { error: 'not found' });
  } catch (e) {
    return res.status(500).json({ error: 'Erro interno', detail: String(e && e.message || e).slice(0, 200) });
  }
}
