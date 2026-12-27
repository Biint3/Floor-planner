// Furniture people ask for: a signed-in person describes a piece that is not in the catalogue, and it waits in a queue
// for the person who runs the app, who accepts or declines it and says when it is in the app.
//
//   GET  /api/requests                     this account's own requests; for the admin also the queue
//   POST /api/requests         { key, name, link, note, w, d, h, photos: [base64 JPEG] }   asks for a piece (sizes in cm);
//                                          `key` makes sending it again harmless
//   POST /api/requests/cancel  { id }      whoever asked takes it back, while it waits
//   POST /api/requests/answer  { id, state, reply }   the admin: accepted, declined, done (it is in the app) or waiting
//   GET  /api/requests/photo?id=<id>&i=<n> a photo, for whoever asked and the admin
//
// The admin is the account in the secret ADMIN_EMAIL, or IMPORT_EMAIL without it, so scripts/requests.mjs can work
// through the queue with the token of add-to-account.mjs. What is in a request comes from strangers: it is only ever
// stored and shown as text, links must be http(s), and photos must be JPEG files, which is what the app makes of them.

import { canSend, fail, foreign, json, normEmail, randomHex, schema, underLimit, who } from './sync.js';

const STATES = ['waiting', 'accepted', 'declined', 'done'];
const MAX_NAME = 120, MAX_LINK = 1000, MAX_NOTE = 2000, MAX_REPLY = 1000;
const MAX_CM = 2000;
const MAX_PHOTOS = 4;
const MAX_PHOTO = 700 * 1000;
const MAX_BODY = Math.ceil(MAX_PHOTOS * MAX_PHOTO * 4 / 3) + 20000;
const MAX_ALL_PHOTOS = 200 * 1000 * 1000; // of everybody together
const MAX_PER_HOUR = 10; // per account
const MAX_WAITING = 20; // per account
const KEEP_PHOTOS = 30 * 24 * 3600 * 1000; // after a request was declined or is in the app

let ready = null;
function tables(db) {
  if (!ready) {
    ready = schema(db).then(() => db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, email TEXT, key TEXT, at INTEGER, name TEXT, link TEXT, note TEXT,
        w REAL, d REAL, h REAL, state TEXT, reply TEXT, answered INTEGER, UNIQUE (email, key))`),
      db.prepare('CREATE INDEX IF NOT EXISTS requests_state ON requests (state, at)'),
      db.prepare('CREATE TABLE IF NOT EXISTS request_photos (request TEXT, i INTEGER, size INTEGER, data BLOB, PRIMARY KEY (request, i))'),
    ])).catch((e) => { ready = null; throw e; });
  }
  return ready;
}

const admin = (env) => normEmail(env.ADMIN_EMAIL || env.IMPORT_EMAIL);

/** Text on one line, or with its line breaks; without characters that cannot be seen. */
const text = (v, lines = false) => (typeof v === 'string' ? v : '').replace(lines ? /[^\P{C}\n]/gu : /\p{C}+/gu, lines ? '' : ' ').trim();

function webLink(v) {
  const s = text(v);
  if (!s) return '';
  try { const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username ? u.href : null; } catch { return null; }
}

/** A photo as the app sends it; null when it is anything else. */
function jpeg(v) {
  if (typeof v !== 'string' || v.length > Math.ceil(MAX_PHOTO / 3) * 4) return null;
  let s;
  try { s = atob(v); } catch { return null; }
  const b = Uint8Array.from(s, (c) => c.charCodeAt(0));
  return b.length > 100 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? b : null;
}

const FIELDS = `r.id, r.at, r.name, r.link, r.note, r.w, r.d, r.h, r.state, r.reply, r.answered, (SELECT COUNT(*) FROM request_photos p WHERE p.request = r.id) AS photos`;

async function overview(db, env, email) {
  const isAdmin = email === admin(env);
  const [mine, queue, open] = (await db.batch([
    db.prepare(`SELECT ${FIELDS} FROM requests r WHERE r.email = ? ORDER BY r.at DESC LIMIT 100`).bind(email),
    // what still needs something first and oldest on top, then the last answered
    db.prepare(`SELECT ${FIELDS}, r.email FROM requests r WHERE ? ORDER BY CASE r.state WHEN 'waiting' THEN 0 WHEN 'accepted' THEN 1 ELSE 2 END,
      CASE WHEN r.state IN ('waiting', 'accepted') THEN r.at ELSE -r.answered END LIMIT 300`).bind(isAdmin ? 1 : 0),
    db.prepare("SELECT COUNT(*) AS n FROM requests WHERE state = 'waiting' AND ?").bind(isAdmin ? 1 : 0),
  ])).map((r) => r.results);
  return { email, admin: isAdmin, mine, ...(isAdmin ? { queue, waiting: open[0].n } : {}) };
}

async function add(request, db, email, now) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return fail(413, 'The photos are too large.');
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return fail(413, 'The photos are too large.');
  let body = null;
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { /* answered below */ }
  if (!body || typeof body !== 'object') return fail(400, 'Bad request');

  const key = text(body.key).slice(0, 60) || randomHex(8);
  if (await db.prepare('SELECT 1 AS yes FROM requests WHERE email = ? AND key = ?').bind(email, key).first()) return null; // sent again

  const name = text(body.name), note = text(body.note, true), link = webLink(body.link);
  if (!name) return fail(400, 'Give the piece a name.');
  if (name.length > MAX_NAME) return fail(400, `The name can be ${MAX_NAME} characters at most.`);
  if (note.length > MAX_NOTE) return fail(400, `The description can be ${MAX_NOTE} characters at most.`);
  if (link === null || link.length > MAX_LINK) return fail(400, 'That doesn’t look like a link to a web page.');
  const size = [body.w, body.d, body.h].map((v) => (v === undefined || v === null || v === '' ? null : v));
  if (size.some((v) => v !== null && !(typeof v === 'number' && v > 0 && v <= MAX_CM))) return fail(400, 'Check the size: it is in centimetres.');
  const sent = Array.isArray(body.photos) ? body.photos : [];
  if (sent.length > MAX_PHOTOS) return fail(400, `Add ${MAX_PHOTOS} photos at most.`);
  const photos = sent.map(jpeg);
  if (photos.includes(null)) return fail(400, 'One of the photos can’t be used.');
  if (!link && !note && !photos.length) return fail(400, 'Add a link, a photo or a few words, so we know what it looks like.');

  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM requests WHERE email = ? AND state = 'waiting'").bind(email).first();
  if (n >= MAX_WAITING) return fail(429, `You have ${n} requests waiting already. Wait for an answer to one of them first.`);
  if (!(await underLimit(db, 'request:' + email, MAX_PER_HOUR, now))) return fail(429, 'Too many requests. Try again in an hour.');
  await db.prepare("DELETE FROM request_photos WHERE request IN (SELECT id FROM requests WHERE state IN ('declined', 'done') AND answered < ?)").bind(now - KEEP_PHOTOS).run();
  if (photos.length) {
    const used = await db.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM request_photos').first();
    if (used.n + photos.reduce((s, p) => s + p.length, 0) > MAX_ALL_PHOTOS) return fail(507, 'There is no room for photos right now. Send it with a link instead.');
  }

  const id = randomHex(12);
  await db.batch([
    db.prepare("INSERT INTO requests (id, email, key, at, name, link, note, w, d, h, state, reply, answered) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'waiting', '', 0)")
      .bind(id, email, key, now, name, link, note, ...size),
    ...photos.map((p, i) => db.prepare('INSERT INTO request_photos (request, i, size, data) VALUES (?, ?, ?, ?)').bind(id, i, p.length, p.buffer)),
  ]);
  return null;
}

/** Handles /api/requests*; returns null for any other path. */
export async function handleRequests(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*?(\/api\/requests\b)/, '$1');
  if (!/^\/api\/requests\b/.test(path)) return null;
  const db = env.SYNC_DB;
  if (!db || !canSend(env)) return fail(503, 'Sync is not set up on this server yet.');
  if (foreign(request)) return fail(403, 'Not allowed');
  await tables(db);
  const email = await who(request, db, env);
  if (!email) return fail(401, 'Sign in first.');
  const now = Date.now(), isAdmin = email === admin(env);

  if (request.method === 'GET') {
    if (path === '/api/requests') return json(200, await overview(db, env, email));
    if (path === '/api/requests/photo') {
      const p = await db.prepare('SELECT p.data, r.email FROM request_photos p JOIN requests r ON r.id = p.request WHERE p.request = ? AND p.i = ?')
        .bind(url.searchParams.get('id') || '', Number(url.searchParams.get('i')) || 0).first();
      if (!p || !(isAdmin || p.email === email)) return fail(404, 'No such photo');
      return new Response(new Uint8Array(p.data), { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, max-age=86400' } });
    }
    return fail(404, 'Not found');
  }
  if (request.method !== 'POST') return fail(404, 'Not found');

  if (path === '/api/requests') return (await add(request, db, email, now)) ?? json(200, await overview(db, env, email));

  const body = (await request.json().catch(() => null)) || {};
  const id = String(body.id || '');
  if (path === '/api/requests/cancel') {
    const [, gone] = await db.batch([
      db.prepare("DELETE FROM request_photos WHERE request IN (SELECT id FROM requests WHERE id = ? AND email = ? AND state = 'waiting')").bind(id, email),
      db.prepare("DELETE FROM requests WHERE id = ? AND email = ? AND state = 'waiting'").bind(id, email),
    ]);
    if (!gone.meta.changes) return fail(409, 'This request has been answered in the meantime.');
    return json(200, await overview(db, env, email));
  }
  if (path === '/api/requests/answer') {
    if (!isAdmin) return fail(403, 'Not allowed');
    if (!STATES.includes(body.state)) return fail(400, 'Bad state');
    const reply = text(body.reply, true);
    if (reply.length > MAX_REPLY) return fail(400, `The message can be ${MAX_REPLY} characters at most.`);
    const r = await db.prepare('UPDATE requests SET state = ?, reply = ?, answered = ? WHERE id = ?').bind(body.state, reply, body.state === 'waiting' ? 0 : now, id).run();
    if (!r.meta.changes) return fail(404, 'This request was taken back.');
    return json(200, await overview(db, env, email));
  }
  return fail(404, 'Not found');
}
