// Cases shared between accounts. A shared case is kept once, in the account of the person who shared it (the owner).
// The people who joined see its projects in /api/sync as if they were their own, and what they save goes to the
// owner's copy, so everybody always works on the same plans. Nobody else can reach them.
//
//   GET  /api/share?here=<share>&open=<project>   this account's shared cases, who is in them, and its invitations;
//                                                 `here` says which case is open on the screen right now
//   GET  /api/share/live?id=<share>               a WebSocket to the others who have the case open (room.js)
//   POST /api/share         { caseId, name, docs: [project ids], email }   the owner invites someone
//   POST /api/share/answer  { id, join }          the invited account joins or declines
//   POST /api/share/remove  { id, email }         the owner takes someone out, or someone leaves
//   POST /api/share/stop    { id }                the owner stops sharing: only the owner keeps the case
//
// An invitation is for one email address: only who signs in with it (a code sent to that address) can join.
// A new variant (its caseId is the shared case's) joins the case by itself, whoever makes it. A project the owner
// moves to another case leaves it. When someone loses a case, their devices are told that its projects are deleted.

import { clean } from '../src/clean.js';
import { allowed, canSend, docRow, fail, foreign, json, normEmail, randomHex, readDoc, schema, sendMail, underLimit, validEmail, who, writeDoc } from './sync.js';

const MAX_PEOPLE = 20;
const MAX_INVITES_PER_HOUR = 20;
const HERE = 30 * 1000; // someone is "here" this long after their page last asked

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

/** Everything an account may know about its shared cases. */
async function overview(db, email, now) {
  const mine = "SELECT share FROM share_people WHERE email = ? AND state != 'invited'";
  const [shares, people, docs, invites] = (await db.batch([
    db.prepare(`SELECT id, owner, case_id FROM shares WHERE id IN (${mine}) ORDER BY created, id`).bind(email),
    db.prepare(`SELECT share, email, state, seen, open FROM share_people WHERE share IN (${mine}) ORDER BY state = 'owner' DESC, email`).bind(email),
    db.prepare(`SELECT x.share, x.k, d.u, d.del FROM share_docs x JOIN docs d ON d.email = x.owner AND d.k = x.k WHERE x.share IN (${mine}) ORDER BY x.k`).bind(email),
    db.prepare(`SELECT s.id, s.owner, s.name FROM share_people p JOIN shares s ON s.id = p.share WHERE p.email = ? AND p.state = 'invited'
      AND EXISTS (SELECT 1 FROM share_docs x JOIN docs d ON d.email = x.owner AND d.k = x.k WHERE x.share = s.id AND d.del = 0) ORDER BY s.created`).bind(email),
  ])).map((r) => r.results);
  return {
    email,
    invites,
    shares: shares.map((s) => {
      const ds = docs.filter((d) => d.share === s.id);
      return {
        id: s.id, caseId: s.case_id, owner: s.owner, mine: s.owner === email,
        docs: ds.filter((d) => !d.del).map((d) => d.k.slice('project:'.length)),
        // changes whenever any of its projects does
        v: `${ds.length}:${Math.max(0, ...ds.map((d) => d.u))}`,
        people: people.filter((p) => p.share === s.id).map((p) => {
          const here = p.state !== 'invited' && p.email !== email && now - (p.seen || 0) < HERE;
          return { email: p.email, state: p.state, here, ...(here && p.open ? { open: p.open } : {}) };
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
      db.prepare('DELETE FROM shares WHERE id = ?').bind(id),
    ]);
    await putOut(env, id);
    return answer();
  }
  return fail(404, 'Not found');
}
