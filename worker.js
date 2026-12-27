const enc = new TextEncoder();
const json = (d, s = 200, h = {}) => Response.json(d, { status: s, headers: { 'Cache-Control': 'no-store', ...h } });
async function hmac(key, data, hash = 'SHA-256') {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, typeof data === 'string' ? enc.encode(data) : data));
}
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
function base32(s) {
  let bits = '';
  for (const c of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0');
  return new Uint8Array((bits.match(/.{8}/g) || []).map(b => parseInt(b, 2)));
}
async function totp(secret, step) {
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setUint32(4, step);
  const h = await hmac(base32(secret), msg, 'SHA-1'), o = h[19] & 15;
  return String((new DataView(h.buffer).getUint32(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
// Sessions are signed with the password too, so changing it logs everyone out.
const sign = async (env, exp) => hex(await hmac(env.SESSION_SECRET + env.ADMIN_PASSWORD, String(exp)));
async function isAdmin(req, env) {
  const m = (req.headers.get('Cookie') || '').match(/(?:^|; )s=(\d+)\.([a-f0-9]+)/);
  return !!m && +m[1] > Date.now() && m[2] === await sign(env, m[1]);
}
const webUrl = u => /^https?:\/\/\S+$/i.test(u || '');
const FIELDS = { entries: ['name', 'description', 'category_id', 'image', 'url', 'update_info', 'label'], categories: ['name', 'parent_id'] };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, db = env.DB;
    if (path === '/api/data') {
      const [s, c, e] = await db.batch(['SELECT * FROM settings', 'SELECT * FROM categories ORDER BY position,id', 'SELECT * FROM entries ORDER BY position,id'].map(q => db.prepare(q)));
      return json({ settings: Object.fromEntries(s.results.map(r => [r.key, r.value])), categories: c.results, entries: e.results });
    }
    if (!path.startsWith('/api/')) return new Response('Not found', { status: 404 });
    if (!env.ADMIN_PASSWORD || !env.TOTP_SECRET || !env.SESSION_SECRET) return json({ error: 'Admin secrets are not set' }, 500);
    if (req.method !== 'GET' && req.headers.get('Origin') !== url.origin) return json({ error: 'Bad origin' }, 403);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};

    if (path === '/api/login' && req.method === 'POST') {
      const ip = req.headers.get('CF-Connecting-IP') || 'local', now = Date.now();
      await db.prepare('DELETE FROM attempts WHERE at<?').bind(now - 9e5).run();
      const { n } = await db.prepare('SELECT COUNT(*) n FROM attempts WHERE ip=?').bind(ip).first();
      if (n >= 5) return json({ error: 'Too many tries. Wait 15 minutes.' }, 429);
      await db.prepare('INSERT INTO attempts VALUES(?,?)').bind(ip, now).run();
      const same = hex(await hmac(env.SESSION_SECRET, String(body.password))) === hex(await hmac(env.SESSION_SECRET, env.ADMIN_PASSWORD));
      const step = Math.floor(now / 30000);
      const codes = await Promise.all([step - 1, step, step + 1].map(t => totp(env.TOTP_SECRET, t)));
      if (!same || !codes.includes(String(body.code))) return json({ error: 'Wrong password or code' }, 401);
      await db.prepare('DELETE FROM attempts WHERE ip=?').bind(ip).run();
      const exp = now + 288e5;
      return json({ ok: true }, 200, { 'Set-Cookie': `s=${exp}.${await sign(env, exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800` });
    }
    if (!await isAdmin(req, env)) return json({ error: 'Log in first' }, 401);
    if (path === '/api/me') return json({ ok: true });
    if (path === '/api/logout') return json({ ok: true }, 200, { 'Set-Cookie': 's=; Path=/; Max-Age=0' });
    if (path === '/api/settings' && req.method === 'POST') {
      if (!webUrl(body.profile)) return json({ error: 'Profile link must start with https://' }, 400);
      await db.batch(['title', 'description', 'username', 'profile'].map(k => db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').bind(k, String(body[k] || ''))));
      return json({ ok: true });
    }
    const table = path.split('/')[2], fields = Object.hasOwn(FIELDS, table) && FIELDS[table];
    if (!fields) return json({ error: 'Not found' }, 404);
    if (req.method === 'DELETE') {
      const id = +url.searchParams.get('id');
      const q = [db.prepare(`DELETE FROM ${table} WHERE id=?`).bind(id)];
      if (table === 'categories') q.push(db.prepare('UPDATE entries SET category_id=NULL WHERE category_id=?').bind(id), db.prepare('UPDATE categories SET parent_id=NULL WHERE parent_id=?').bind(id));
      await db.batch(q);
      return json({ ok: true });
    }
    if (req.method !== 'POST') return json({ error: 'Not allowed' }, 405);
    if (path.endsWith('/order')) {
      if (!Array.isArray(body.ids) || !body.ids.length) return json({ error: 'No ids' }, 400);
      await db.batch(body.ids.map((id, i) => db.prepare(`UPDATE ${table} SET position=? WHERE id=?`).bind(i, id)));
      return json({ ok: true });
    }
    if (!String(body.name || '').trim()) return json({ error: 'Name is required' }, 400);
    if (table === 'entries' && !webUrl(body.url)) return json({ error: 'Download link must start with https://' }, 400);
    const vals = fields.map(f => body[f] || null);
    if (body.id) await db.prepare(`UPDATE ${table} SET ${fields.map(f => f + '=?')} WHERE id=?`).bind(...vals, body.id).run();
    else await db.prepare(`INSERT INTO ${table}(${fields},position) VALUES(${fields.map(() => '?')},(SELECT COALESCE(MAX(position),0)+1 FROM ${table}))`).bind(...vals).run();
    return json({ ok: true });
  }
};
