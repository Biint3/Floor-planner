// Cases shared between accounts. A shared case is kept once, in the account of the person who shared it (the owner).
// The people who joined see its projects in /api/sync as if they were their own, and what they save goes to the
// owner's copy, so everybody always works on the same plans. Nobody else can reach them.
//
//   GET  /api/share?here=<share>&open=<project>   this account's shared cases, who is in them, and its invitations;
//                                                 `here` says which case is open on the screen right now
//   GET  /api/share?away=1                      the app was closed or put away on this device: not online any more
//   GET  /api/share/live?id=<share>               a WebSocket to the others who have the case open (room.js)
//   POST /api/share         { caseId, name, docs: [project ids], email }   the owner invites someone
//   POST /api/share/answer  { id, join }          the invited account joins or declines
//   POST /api/share/remove  { id, email }         the owner takes someone out, or someone leaves
//   POST /api/share/stop    { id }                the owner stops sharing: only the owner keeps the case
//   GET  /api/share/chat?id=<share>[&after=<n>|&before=<n>]   messages of the case's chat, oldest first
//   POST /api/share/chat    { id, text, key }     writes one; `key` makes sending it again harmless
//   POST /api/share/read    { id, n }             this account has read up to message n
//
// An invitation is for one email address: only who signs in with it (a code sent to that address) can join.
// A new variant (its caseId is the shared case's) joins the case by itself, whoever makes it. A project the owner
// moves to another case leaves it. When someone loses a case, their devices are told that its projects are deleted.

import { clean } from '../src/clean.js';
import { allowed, canSend, docRow, fail, foreign, json, normEmail, randomHex, readDoc, schema, sendMail, underLimit, validEmail, who, writeDoc } from './sync.js';

const MAX_PEOPLE = 20;
const MAX_INVITES_PER_HOUR = 20;
const MAX_TEXT = 4000; // characters in a chat message
const MAX_MESSAGES_PER_HOUR = 500; // per account
const PAGE = 50; // messages in one answer
const HERE = 30 * 1000; // someone is "here" this long after their page last asked
const ONLINE = 100 * 1000; // and "online", in whatever case: with an unshared one open a page asks once a minute

let ready = null;
function tables(db) {
  if (!ready) {
    ready = schema(db).then(() => db.batch([
      db.prepare('CREATE TABLE IF NOT EXISTS shares (id TEXT PRIMARY KEY, owner TEXT, case_id TEXT, name TEXT, created INTEGER)'),
      db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS shares_case ON shares (owner, case_id)'),
      db.prepare('CREATE TABLE IF NOT EXISTS share_docs (owner TEXT, k TEXT, share TEXT, PRIMARY KEY (owner, k))'),
      db.prepare('CREATE INDEX IF NOT EXISTS share_docs_share ON share_docs (share)'),
      // state: owner, in (joined) or invited
      db.prepare('CREATE TABLE IF NOT EXISTS share_people (share TEXT, email TEXT, state TEXT, seen INTEGER, open TEXT, PRIMARY KEY (share, email))'),
      db.prepare('CREATE INDEX IF NOT EXISTS share_people_email ON share_people (email)'),
      // when each account last had the app open, in any case
      db.prepare('CREATE TABLE IF NOT EXISTS share_online (email TEXT PRIMARY KEY, seen INTEGER)'),
      // the chat of a case, and how far each person has read it
      db.prepare('CREATE TABLE IF NOT EXISTS share_chat (n INTEGER PRIMARY KEY AUTOINCREMENT, share TEXT, email TEXT, at INTEGER, text TEXT, key TEXT, UNIQUE (share, email, key))'),
      db.prepare('CREATE INDEX IF NOT EXISTS share_chat_share ON share_chat (share, n)'),
      db.prepare('CREATE TABLE IF NOT EXISTS share_read (share TEXT, email TEXT, n INTEGER, PRIMARY KEY (share, email))'),
    ])).catch((e) => { ready = null; throw e; });
  }
  return ready;
}

const all = async (stmt) => (await stmt.all()).results;

/** The projects an account sees through a shared case, one row per key. */
async function sharedRows(db, email, k = null) {
  const rows = await all(db.prepare(`SELECT d.k, d.u, d.del, d.size, d.chunks, s.owner, s.id AS share FROM share_people p
    JOIN shares s ON s.id = p.share JOIN share_docs x ON x.share = s.id JOIN docs d ON d.email = s.owner AND d.k = x.k
    WHERE p.email = ? AND p.state != 'invited' ${k ? 'AND x.k = ?' : ''} ORDER BY s.created DESC, s.id`).bind(...(k ? [email, k] : [email])));
  return new Map(rows.map((r) => [r.k, r]));
}

/** Tells the people who joined (or one of them) that the projects of a share (or one of them) are gone for them. */
async function gone(db, share, now, { email = null, k = null } = {}) {
  const people = email ? [email] : (await all(db.prepare("SELECT email FROM share_people WHERE share = ? AND state = 'in'").bind(share))).map((p) => p.email);
  // a project of their own under the same key stays
  return people.map((p) => db.prepare(`INSERT INTO docs (email, k, u, del, size, chunks)
    SELECT ?, x.k, MAX(?, COALESCE(d.u, 0) + 1), 1, 0, 0 FROM share_docs x LEFT JOIN docs d ON d.email = x.owner AND d.k = x.k
    WHERE x.share = ? ${k ? 'AND x.k = ?' : ''} ON CONFLICT (email, k) DO UPDATE SET u = MAX(excluded.u, docs.u + 1) WHERE docs.del = 1`)
    .bind(...[p, now, share, ...(k ? [k] : [])]));
}

const parse = (body) => { try { const p = JSON.parse(new TextDecoder().decode(body)); return p && typeof p === 'object' && Array.isArray(p.floors) ? p : null; } catch { return null; } };

/** What sync.js needs to know of shared cases. */
export const sharing = {
  /** Someone invited by an account that may sign in may sign in too. */
  async invited(db, email, env) {
    await tables(db);
    const rows = await all(db.prepare('SELECT s.owner FROM share_people p JOIN shares s ON s.id = p.share WHERE p.email = ?').bind(email));
    return rows.some((r) => allowed(env, r.owner));
  },

  async list(db, email, rows) {
    await tables(db);
    const out = new Map(rows.map((r) => [r.k, r]));
    for (const [k, r] of await sharedRows(db, email)) if (!out.has(k) || out.get(k).del) out.set(k, r);
    return [...out.values()];
  },

  async route(db, email, k, method, body) {
    await tables(db);
    const own = await docRow(db, email, k);
    const here = { cur: own, target: own, to: email, body, after: () => [] };
    if (!k.startsWith('project:')) return here;
    const seen = own && !own.del ? null : (await sharedRows(db, email, k)).get(k);
    // someone else's: it stays theirs
    if (seen && seen.owner !== email) {
      const p = body && parse(body);
      return { ...here, cur: seen, target: seen, to: seen.owner, body: p ? new TextEncoder().encode(JSON.stringify(clean(p))) : body };
    }
    const p = method === 'PUT' ? parse(body) : null;
    if (!p) return here;
    const was = await db.prepare('SELECT s.id, s.case_id FROM share_docs x JOIN shares s ON s.id = x.share WHERE x.owner = ? AND x.k = ?').bind(email, k).first();
    const into = await db.prepare(`SELECT s.id, s.owner FROM shares s JOIN share_people p ON p.share = s.id
      WHERE p.email = ? AND p.state != 'invited' AND s.case_id = ? ORDER BY s.owner = ? DESC, s.created LIMIT 1`).bind(email, String(p.caseId || p.id || ''), email).first();
    if (was ? was.id === into?.id || (!into && (!p.caseId || p.caseId === was.case_id)) : !into) return here;
    const now = Date.now();
    const leave = was ? [...(await gone(db, was.id, now, { k })), db.prepare('DELETE FROM share_docs WHERE owner = ? AND k = ?').bind(email, k)] : [];
    if (!into) return { ...here, after: () => leave };
    const join = (u) => db.prepare('INSERT OR REPLACE INTO share_docs (owner, k, share) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM docs WHERE email = ? AND k = ? AND u = ?)').bind(into.owner, k, into.id, into.owner, k, u);
    if (into.owner === email) return { ...here, after: (u) => [...leave, join(u)] };
    // into someone else's case: from now on it is kept with that case
    const target = await docRow(db, into.owner, k);
    if (target && !target.del) return here; // they have another project under this key: leave that alone
    const kept = 'EXISTS (SELECT 1 FROM docs WHERE email = ? AND k = ? AND u = ? AND del = 0)';
    return {
      ...here, target, to: into.owner, body: new TextEncoder().encode(JSON.stringify(clean(p))),
      after: (u) => [...leave, join(u),
        db.prepare(`UPDATE docs SET del = 1, size = 0, chunks = 0, u = ? WHERE email = ? AND k = ? AND ${kept}`).bind(u, email, k, into.owner, k, u),
        db.prepare(`DELETE FROM chunks WHERE email = ? AND k = ? AND ${kept}`).bind(email, k, into.owner, k, u)],
    };
  },
};

const pick = (c) => c && { last: c.last ?? 0, unread: c.unread };

/** Everything an account may know about its shared cases. */
async function overview(db, email, now) {
  const mine = "SELECT share FROM share_people WHERE email = ? AND state != 'invited'";
  const [shares, people, docs, invites, chats, online] = (await db.batch([
    db.prepare(`SELECT id, owner, case_id FROM shares WHERE id IN (${mine}) ORDER BY created, id`).bind(email),
    db.prepare(`SELECT share, email, state, seen, open FROM share_people WHERE share IN (${mine}) ORDER BY state = 'owner' DESC, email`).bind(email),
    db.prepare(`SELECT x.share, x.k, d.u, d.del FROM share_docs x JOIN docs d ON d.email = x.owner AND d.k = x.k WHERE x.share IN (${mine}) ORDER BY x.k`).bind(email),
    db.prepare(`SELECT s.id, s.owner, s.name FROM share_people p JOIN shares s ON s.id = p.share WHERE p.email = ? AND p.state = 'invited'
      AND EXISTS (SELECT 1 FROM share_docs x JOIN docs d ON d.email = x.owner AND d.k = x.k WHERE x.share = s.id AND d.del = 0) ORDER BY s.created`).bind(email),
    // counting stops at 100: it is asked every few seconds
    db.prepare(`SELECT p.share, (SELECT MAX(c.n) FROM share_chat c WHERE c.share = p.share) AS last,
      (SELECT COUNT(*) FROM (SELECT 1 FROM share_chat c WHERE c.share = p.share AND c.n > COALESCE(r.n, 0) AND c.email != p.email LIMIT 100)) AS unread
      FROM share_people p LEFT JOIN share_read r ON r.share = p.share AND r.email = p.email WHERE p.email = ? AND p.state != 'invited'`).bind(email),
    db.prepare(`SELECT email FROM share_online WHERE seen > ? AND email IN (SELECT email FROM share_people WHERE share IN (${mine}) AND state != 'invited')`).bind(now - ONLINE, email),
  ])).map((r) => r.results);
  return {
    email,
    invites,
    shares: shares.map((s) => {
      const ds = docs.filter((d) => d.share === s.id);
      return {
        id: s.id, caseId: s.case_id, owner: s.owner, mine: s.owner === email,
        docs: ds.filter((d) => !d.del).map((d) => d.k.slice('project:'.length)),
        chat: { last: 0, unread: 0, ...pick(chats.find((c) => c.share === s.id)) },
        // changes whenever any of its projects does
        v: `${ds.length}:${Math.max(0, ...ds.map((d) => d.u))}`,
        people: people.filter((p) => p.share === s.id).map((p) => {
          const here = p.state !== 'invited' && p.email !== email && now - (p.seen || 0) < HERE;
          // of someone who has not joined, nothing is told
          const on = here || (p.state !== 'invited' && p.email !== email && online.some((o) => o.email === p.email));
          return { email: p.email, state: p.state, here, online: on, ...(here && p.open ? { open: p.open } : {}) };
        }),
      };
    }).filter((s) => s.docs.length),
  };
}

/** Before joining: a project of one's own under the same key would hide the shared one. A copy of it is dropped, and
 *  anything else is kept as a case of its own. */
async function makeRoom(db, email, share, now) {
  const both = await all(db.prepare(`SELECT x.k, x.owner, d.u, d.size FROM share_docs x JOIN docs d ON d.email = ? AND d.k = x.k AND d.del = 0
    JOIN docs o ON o.email = x.owner AND o.k = x.k AND o.del = 0 WHERE x.share = ?`).bind(email, share.id));
  for (const d of both) {
    const own = parse(await readDoc(db, email, d.k)), other = parse(await readDoc(db, d.owner, d.k));
    const plain = (p) => JSON.stringify({ ...p, updated: 0 });
    const stmts = writeDoc(db, email, d.k, d, Math.max(now, d.u + 1), null);
    if (own && plain(own) !== plain(other)) {
      const { caseId, ...p } = own;
      p.id = 'proj_' + randomHex(8);
      p.name = `${p.name} (my copy)`;
      stmts.push(...writeDoc(db, email, `project:${p.id}`, null, now, new TextEncoder().encode(JSON.stringify(p))));
    }
    await db.batch(stmts);
  }
}

/** Closes the live connections of someone who lost the case, or of everybody. */
async function putOut(env, id, email = null) {
  if (!env.ROOMS) return;
  try { await env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(`https://room/out${email ? `?email=${encodeURIComponent(email)}` : ''}`); } catch (e) { console.error('room', e && e.message); }
}

/** Tells everyone who has the case open that there is a message; what it says they ask for themselves. */
async function ring(env, id) {
  if (!env.ROOMS) return;
  try { await env.ROOMS.get(env.ROOMS.idFromName(id)).fetch('https://room/chat'); } catch (e) { console.error('room', e && e.message); }
}

/** The chat of a shared case, for someone who is in it. */
async function chat(request, url, db, env, email, now) {
  const inCase = (id) => db.prepare("SELECT 1 AS yes FROM share_people WHERE share = ? AND email = ? AND state != 'invited'").bind(id, email).first();
  const lost = () => fail(404, 'This case is no longer shared with you.');
  if (request.method === 'GET') {
    const id = url.searchParams.get('id') || '', after = url.searchParams.get('after');
    if (!(await inCase(id))) return lost();
    const from = Number(after ?? url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER);
    if (!Number.isSafeInteger(from)) return fail(400, 'Bad number');
    const rows = await all(db.prepare(`SELECT n, email, at, text FROM share_chat WHERE share = ? AND n ${after === null ? '< ? ORDER BY n DESC' : '> ? ORDER BY n'} LIMIT ?`).bind(id, from, PAGE + 1));
    const more = rows.length > PAGE, messages = rows.slice(0, PAGE);
    if (after === null) messages.reverse();
    const read = await db.prepare('SELECT n FROM share_read WHERE share = ? AND email = ?').bind(id, email).first();
    return json(200, { messages, more, read: read?.n ?? 0 });
  }
  if (request.method !== 'POST') return fail(404, 'Not found');
  const body = (await request.json().catch(() => null)) || {};
  const id = String(body.id || '');
  if (!(await inCase(id))) return lost();
  if (url.pathname.endsWith('/read')) {
    if (!Number.isSafeInteger(body.n)) return fail(400, 'Bad number');
    // never past the last message, or later ones would count as read
    await db.prepare(`INSERT INTO share_read (share, email, n) SELECT ?1, ?2, MIN(?3, COALESCE((SELECT MAX(n) FROM share_chat WHERE share = ?1), 0)) WHERE true
      ON CONFLICT (share, email) DO UPDATE SET n = MAX(n, excluded.n)`).bind(id, email, body.n).run();
    return json(200, { ok: true });
  }
  const text = typeof body.text === 'string' ? body.text.trim() : '', key = String(body.key || '').slice(0, 60) || randomHex(8);
  if (!text) return fail(400, 'The message is empty.');
  if (text.length > MAX_TEXT) return fail(413, `A message can be ${MAX_TEXT} characters at most.`);
  if (!(await underLimit(db, 'chat:' + email, MAX_MESSAGES_PER_HOUR, now))) return fail(429, 'Too many messages. Try again in an hour.');
  await db.prepare('INSERT OR IGNORE INTO share_chat (share, email, at, text, key) VALUES (?, ?, ?, ?, ?)').bind(id, email, now, text, key).run();
  const message = await db.prepare('SELECT n, email, at, text FROM share_chat WHERE share = ? AND email = ? AND key = ?').bind(id, email, key).first();
  await ring(env, id);
  return json(200, { message });
}

/** Handles /api/share*; returns null for any other path. */
export async function handleShare(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*?(\/api\/share\b)/, '$1');
  if (!/^\/api\/share\b/.test(path)) return null;
  const db = env.SYNC_DB;
  if (!db || !canSend(env)) return fail(503, 'Sync is not set up on this server yet.');
  if (foreign(request)) return fail(403, 'Not allowed');
  await tables(db);
  const email = await who(request, db, env);
  if (!email) return fail(401, 'Not signed in');
  const now = Date.now();
  const answer = async (more = {}) => json(200, { ...(await overview(db, email, now)), ...more });

  if (path === '/api/share' && request.method === 'GET') {
    const here = url.searchParams.get('here'), open = (url.searchParams.get('open') || '').slice(0, 200);
    if (here) {
      // not at every call: a write costs more than a read
      await db.prepare("UPDATE share_people SET seen = ?, open = ? WHERE share = ? AND email = ? AND state != 'invited' AND (COALESCE(seen, 0) < ? OR COALESCE(open, '') != ?)")
        .bind(now, open, here, email, now - HERE / 3, open).run();
    }
    if (url.searchParams.get('away')) {
      await db.batch([db.prepare('DELETE FROM share_online WHERE email = ?').bind(email), db.prepare('UPDATE share_people SET seen = 0 WHERE email = ? AND seen > ?').bind(email, now - HERE)]);
      return json(200, { ok: true });
    }
    await db.prepare('INSERT INTO share_online (email, seen) VALUES (?1, ?2) ON CONFLICT (email) DO UPDATE SET seen = ?2 WHERE seen < ?3').bind(email, now, now - ONLINE / 3).run();
    return answer();
  }
  if (path === '/api/share/live' && request.method === 'GET') {
    if (request.headers.get('upgrade') !== 'websocket') return fail(426, 'WebSocket only');
    // a page of another site could open one too: browsers always say which site it is
    if (request.headers.get('origin') !== url.origin) return fail(403, 'Not allowed');
    if (!env.ROOMS) return fail(503, 'Not set up');
    const id = url.searchParams.get('id') || '';
    const p = await db.prepare("SELECT 1 AS yes FROM share_people WHERE share = ? AND email = ? AND state != 'invited'").bind(id, email).first();
    if (!p) return fail(404, 'This case is not shared with you.');
    return env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(`https://room/join?email=${encodeURIComponent(email)}`, { headers: { upgrade: 'websocket' } });
  }
  if (path === '/api/share/chat' || path === '/api/share/read') return chat(request, url, db, env, email, now);
  if (request.method !== 'POST') return fail(404, 'Not found');
  const body = (await request.json().catch(() => null)) || {};
  const id = String(body.id || '');

  if (path === '/api/share') {
    const to = normEmail(body.email), caseId = String(body.caseId || '').slice(0, 200), name = String(body.name || 'A case').slice(0, 120);
    if (!validEmail(to)) return fail(400, 'That doesn’t look like an email address.');
    if (to === email) return fail(400, 'That is your own email address.');
    if (!caseId) return fail(400, 'Which case?');
    const live = new Set((await all(db.prepare("SELECT k FROM docs WHERE email = ? AND del = 0 AND k LIKE 'project:%'").bind(email))).map((d) => d.k));
    const ks = (Array.isArray(body.docs) ? body.docs : []).map((d) => `project:${d}`).filter((k) => live.has(k));
    if (!ks.length) return fail(409, 'This case is not in your account yet. Wait until it says “Synced” and try again.');
    let share = await db.prepare('SELECT id FROM shares WHERE owner = ? AND case_id = ?').bind(email, caseId).first();
    if (share) {
      const { n } = await db.prepare('SELECT COUNT(*) AS n FROM share_people WHERE share = ? AND email != ?').bind(share.id, to).first();
      if (n >= MAX_PEOPLE) return fail(400, `A case can be shared with ${MAX_PEOPLE - 1} people at most.`);
    }
    if (!(await underLimit(db, 'invite:' + email, MAX_INVITES_PER_HOUR, now))) return fail(429, 'Too many invitations. Try again in an hour.');
    share ??= { id: randomHex(12) };
    await db.batch([
      db.prepare('INSERT INTO shares (id, owner, case_id, name, created) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name').bind(share.id, email, caseId, name, now),
      db.prepare("INSERT OR IGNORE INTO share_people (share, email, state, seen) VALUES (?, ?, 'owner', ?)").bind(share.id, email, now),
      ...ks.map((k) => db.prepare('INSERT OR IGNORE INTO share_docs (owner, k, share) VALUES (?, ?, ?)').bind(email, k, share.id)),
      db.prepare("INSERT OR IGNORE INTO share_people (share, email, state) VALUES (?, ?, 'invited')").bind(share.id, to),
    ]);
    // the text holds nothing the sender can choose but their address, so it is no use for spam
    let mailed = true;
    const app = env.APP_NAME || 'the app';
    // the address in the link fills in the sign-in field; it proves nothing, the code sent to that address does
    const link = `${url.origin}/#invited=${encodeURIComponent(to)}`;
    const esc = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    try {
      await sendMail(env, to, `${email} invites you to work together in ${app}`,
        `${email} wants to share a case with you in ${app}.\n\nOpen this link to join:\n${link}\n\nYou sign in with this email address (${to}): a 6-digit code is sent to it, no password.\nIf you don't know the sender, ignore this email.`,
        `<div style="font:16px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;color:#1d1f24;max-width:460px"><p><b>${esc(email)}</b> wants to share a case with you in ${esc(app)}.</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;background:#1d1f24;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600">Open the invitation</a></p>
<p>You sign in with this email address (${esc(to)}): a 6-digit code is sent to it, no password.</p><p style="color:#6b6f78;font-size:14px">If you don’t know the sender, ignore this email.</p></div>`);
    } catch (e) { console.error('invitation not sent', e && e.code, e && e.message); mailed = false; }
    return answer({ mailed });
  }

  const me = await db.prepare('SELECT p.state, s.id, s.owner FROM share_people p JOIN shares s ON s.id = p.share WHERE p.share = ? AND p.email = ?').bind(id, email).first();
  if (!me) return fail(404, 'This case is no longer shared with you.');

  if (path === '/api/share/answer') {
    if (me.state === 'invited') {
      if (body.join) {
        await makeRoom(db, email, me, now);
        await db.prepare("UPDATE share_people SET state = 'in', seen = ? WHERE share = ? AND email = ?").bind(now, id, email).run();
      } else await db.prepare('DELETE FROM share_people WHERE share = ? AND email = ?').bind(id, email).run();
    }
    return answer();
  }
  if (path === '/api/share/remove') {
    const out = normEmail(body.email);
    if (out === me.owner) return fail(400, 'The owner can only stop sharing.');
    if (out !== email && me.state !== 'owner') return fail(403, 'Only the person who shares the case can do that.');
    const p = await db.prepare('SELECT state FROM share_people WHERE share = ? AND email = ?').bind(id, out).first();
    await db.batch([
      ...(p?.state === 'in' ? await gone(db, id, now, { email: out }) : []),
      db.prepare('DELETE FROM share_people WHERE share = ? AND email = ?').bind(id, out),
      db.prepare('DELETE FROM share_read WHERE share = ? AND email = ?').bind(id, out),
    ]);
    await putOut(env, id, out);
    return answer();
  }
  if (path === '/api/share/stop') {
    if (me.state !== 'owner') return fail(403, 'Only the person who shares the case can do that.');
    await db.batch([
      ...(await gone(db, id, now)),
      db.prepare('DELETE FROM share_people WHERE share = ?').bind(id),
      db.prepare('DELETE FROM share_docs WHERE share = ?').bind(id),
      db.prepare('DELETE FROM share_chat WHERE share = ?').bind(id),
      db.prepare('DELETE FROM share_read WHERE share = ?').bind(id),
      db.prepare('DELETE FROM shares WHERE id = ?').bind(id),
    ]);
    await putOut(env, id);
    return answer();
  }
  return fail(404, 'Not found');
}
