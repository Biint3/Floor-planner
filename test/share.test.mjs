// Cases shared between accounts, on the Worker (worker/share.js, worker/sync.js) with an SQLite database in memory.
// Made-up people and plans only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';

/** Just enough of D1 (Cloudflare) on node:sqlite. */
function d1() {
  const db = new DatabaseSync(':memory:');
  const val = (v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args.map(val)) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args.map(val)) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args.map(val)).changes) } }),
    now: () => (/^\s*SELECT/i.test(sql) ? { results: db.prepare(sql).all(...args.map(val)), meta: { changes: 0 } } : { results: [], meta: { changes: Number(db.prepare(sql).run(...args.map(val)).changes) } }),
  });
  return { prepare: (sql) => stmt(sql), batch: async (l) => { db.exec('BEGIN'); try { const r = l.map((s) => s.now()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}

const mails = [];
const env = { SYNC_DB: d1(), MAIL_FROM: 'login@app.example', APP_NAME: 'Floor planner', EMAIL: { send: async (m) => { mails.push(m); } } };
const URL_ = 'https://app.example/api/';
async function raw(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  return worker.fetch(new Request(URL_ + path, { method, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), headers: { ...(cookie ? { cookie } : {}), ...headers } }), env);
}
async function signIn(email) {
  assert.equal((await raw('auth/start', { method: 'POST', body: { email } })).status, 200);
  const code = mails.at(-1).subject.slice(0, 6);
  const r = await raw('auth/verify', { method: 'POST', body: { email, code } });
  assert.equal(r.status, 200);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const call = async (path, o) => { const x = await raw(path, { ...o, cookie }); const t = await x.text(); let j = t; try { j = JSON.parse(t); } catch { /* text */ } return { status: x.status, j }; };
  return {
    email, call,
    list: async () => Object.fromEntries((await call('sync')).j.docs.map((d) => [d.k.replace('project:', ''), d])),
    live: async function () { return Object.entries(await this.list()).filter(([, d]) => !d.del).map(([k]) => k).sort().join(); },
    get: (id) => call(`sync/doc?k=project:${id}`),
    put: (p, base) => call(`sync/doc?k=project:${p.id}${base == null ? '&new=1' : `&base=${base}`}`, { method: 'PUT', body: JSON.stringify(p) }),
    del: (id, base) => call(`sync/doc?k=project:${id}&base=${base}`, { method: 'DELETE' }),
    post: (path, body) => call(path, { method: 'POST', body }),
    shares: async () => (await call('share')).j,
  };
}
const plan = (id, x = {}) => ({ id, name: 'Cabin', floors: [], updated: 1, ...x });

const anna = await signIn('anna@example.com'), bo = await signIn('bo@example.com'), eve = await signIn('eve@example.com');
let share;

test('only the invited account gets the case, only after joining, and nothing else of the owner', async () => {
  await anna.put(plan('a')); await anna.put(plan('a2', { caseId: 'a', variant: 'Studio' })); await anna.put(plan('secret'));
  await bo.put(plan('bo1'));
  const r = await anna.post('share', { caseId: 'a', name: 'Cabin', docs: ['a', 'a2', 'nope'], email: ' Bo@Example.com ' });
  assert.equal(r.status, 200);
  assert.equal(r.j.mailed, true);
  assert.equal(mails.at(-1).to, 'bo@example.com');
  share = r.j.shares[0].id;
  assert.equal(await bo.live(), 'bo1');
  assert.equal((await bo.get('a')).status, 404);
  assert.deepEqual((await bo.shares()).invites, [{ id: share, owner: 'anna@example.com', name: 'Cabin' }]);
  assert.equal((await eve.post('share/answer', { id: share, join: true })).status, 404);
  assert.deepEqual((await eve.shares()).invites, []);
  assert.equal((await bo.post('share/answer', { id: share, join: true })).j.shares[0].docs.join(), 'a,a2');
  assert.equal(await bo.live(), 'a,a2,bo1');
  assert.equal((await bo.get('a')).j.name, 'Cabin');
  assert.equal((await bo.get('secret')).status, 404);
  assert.equal((await eve.get('a')).status, 404);
  assert.equal(await eve.live(), '');
  assert.equal(await anna.live(), 'a,a2,secret');
});

test('one copy for both: saving, conflicts, and a clean plan', async () => {
  const u = (await bo.list()).a.u;
  const r = await bo.put(plan('a', { name: 'Cabin <b>', updated: 2 }), u);
  assert.equal(r.status, 200);
  assert.equal((await anna.list()).a.u, r.j.u);
  assert.equal((await anna.get('a')).j.name, 'Cabin b');
  assert.equal((await anna.put(plan('a', { updated: 3 }), u)).status, 409);
  const both = await Promise.all([anna.put(plan('a', { updated: 4 }), r.j.u), bo.put(plan('a', { updated: 5 }), r.j.u)]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 409]);
});

test('a new variant joins the case, whoever makes it; deleting works for both', async () => {
  await bo.put(plan('b1', { caseId: 'a', variant: 'Bo' }));
  await anna.put(plan('a3', { caseId: 'a', variant: 'Attic' }));
  assert.equal(await anna.live(), 'a,a2,a3,b1,secret');
  assert.equal(await bo.live(), 'a,a2,a3,b1,bo1');
  assert.equal((await bo.del('a3', (await bo.list()).a3.u)).status, 200);
  assert.ok((await anna.list()).a3.del);
});

test('moving: the owner takes a variant out, Bo puts one of his own in', async () => {
  await anna.put(plan('a2', { caseId: 'other' }), (await anna.list()).a2.u);
  assert.equal(await anna.live(), 'a,a2,b1,secret');
  const l = await bo.list();
  assert.ok(l.a2.del);
  assert.equal((await bo.get('a2')).status, 404);
  const r = await bo.put(plan('bo1', { caseId: 'a', variant: 'Loft' }), l.bo1.u);
  assert.equal(r.status, 200);
  assert.equal((await bo.list()).bo1.u, r.j.u);
  assert.equal(await anna.live(), 'a,a2,b1,bo1,secret');
  assert.equal((await bo.get('bo1')).j.variant, 'Loft');
});

test('nobody can write into an account through a key they guess', async () => {
  // Eve shares her own case under an id Bo has, or Anna has: theirs stay theirs
  await bo.put(plan('mine'));
  await eve.put(plan('mine', { name: 'Eve’s' })); await eve.put(plan('e', { caseId: 'mine' }));
  const s = (await eve.post('share', { caseId: 'mine', name: 'x', docs: ['mine', 'e', 'a', 'secret'], email: 'anna@example.com' })).j.shares[0];
  assert.equal(s.docs.join(), 'e,mine');
  await anna.post('share/answer', { id: s.id, join: true });
  assert.equal((await bo.get('mine')).j.name, 'Cabin');
  await eve.put(plan('secret', { name: 'Eve’s', caseId: 'mine' }));
  assert.equal((await anna.get('secret')).j.name, 'Cabin');
  assert.equal((await eve.post('share/remove', { id: share, email: 'bo@example.com' })).status, 404);
  assert.equal((await bo.post('share/stop', { id: share })).status, 403);
  assert.equal((await bo.post('share', { caseId: 'a', name: 'x', docs: ['a'], email: 'eve@example.com' })).status, 409);
  assert.equal((await raw('share')).status, 401);
  assert.equal((await raw('share/stop', { method: 'POST', body: { id: share }, headers: { origin: 'https://evil.example' } })).status, 403);
  await anna.post('share/remove', { id: s.id, email: 'anna@example.com' });
});

test('who is here: only for the others in the case', async () => {
  await bo.call(`share?here=${share}&open=a`);
  await eve.call(`share?here=${share}&open=a`);
  const p = (await anna.shares()).shares[0].people;
  assert.deepEqual(p.map((x) => [x.email, x.state, x.here, x.open]), [['anna@example.com', 'owner', false, undefined], ['bo@example.com', 'in', true, 'a']]);
});

test('who is online: in any case, told only to people who share one, until the app is put away', async () => {
  const online = async (who, email) => (await who.shares()).shares.flatMap((s) => s.people).find((p) => p.email === email)?.online;
  await eve.shares();
  await bo.call('share?away=1');
  assert.equal(await online(anna, 'bo@example.com'), false);
  await bo.shares();
  const p = (await anna.shares()).shares[0].people.find((x) => x.email === 'bo@example.com');
  assert.deepEqual([p.here, p.online, p.open], [false, true, undefined], 'which other case is open is not told');
  assert.equal(await online(anna, 'eve@example.com'), undefined);
  await anna.post('share', { caseId: 'a', name: 'Cabin', docs: ['a', 'a2'], email: 'eve@example.com' });
  assert.equal(await online(anna, 'eve@example.com'), false, 'not told of someone who has not joined');
  await anna.post('share/remove', { id: share, email: 'eve@example.com' });
  await bo.call(`share?here=${share}&open=a`);
});

test('chat: only people in the case read and write it, and what is not read is counted', async () => {
  const say = (who, text, key) => who.post('share/chat', { id: share, text, key });
  const chat = async (who, q = '') => (await who.call(`share/chat?id=${share}${q}`)).j;
  const unread = async (who) => (await who.shares()).shares.find((s) => s.id === share).chat.unread;
  const first = (await say(anna, ' Shall we move the sofa? <3 ', 'k1')).j.message;
  assert.equal(first.text, 'Shall we move the sofa? <3');
  assert.equal(first.email, 'anna@example.com');
  assert.equal((await say(anna, 'Shall we move the sofa? <3', 'k1')).j.message.n, first.n); // sent again: still one
  assert.deepEqual((await chat(bo)).messages, [first]);
  assert.deepEqual([await unread(anna), await unread(bo)], [0, 1]);
  assert.equal((await bo.post('share/read', { id: share, n: 1e9 })).status, 200);
  assert.equal(await unread(bo), 0);
  const second = (await say(anna, 'Or the table?')).j.message;
  assert.equal(await unread(bo), 1);
  assert.deepEqual((await chat(bo, `&after=${first.n}`)).messages, [second]);
  assert.deepEqual((await chat(bo, `&before=${second.n}`)).messages, [first]);

  assert.equal((await say(eve, 'hi')).status, 404);
  assert.equal((await eve.call(`share/chat?id=${share}`)).status, 404);
  assert.equal((await eve.post('share/read', { id: share, n: 1 })).status, 404);
  assert.equal((await raw(`share/chat?id=${share}`)).status, 401);
  await anna.post('share', { caseId: 'a', name: 'Cabin', docs: ['a'], email: 'eve@example.com' });
  assert.equal((await eve.call(`share/chat?id=${share}`)).status, 404); // invited, not joined
  await anna.post('share/remove', { id: share, email: 'eve@example.com' });

  assert.equal((await say(bo, '   ')).status, 400);
  assert.equal((await say(bo, 'x'.repeat(4001))).status, 413);
  for (let i = 0; i < 60; i++) await say(bo, `no. ${i}`);
  const page = await chat(anna);
  assert.deepEqual([page.messages.length, page.more, page.messages.at(-1).text], [50, true, 'no. 59']);
  const next = await chat(anna, `&after=${second.n}`);
  assert.deepEqual([next.messages[0].text, next.messages.at(-1).text, next.more], ['no. 0', 'no. 49', true]);
});

test('taken out: the case goes from the account, and coming back brings it again', async () => {
  const before = (await bo.list()).a.u;
  await anna.post('share/remove', { id: share, email: 'bo@example.com' });
  const l = await bo.list();
  assert.ok(l.a.del && l.a.u > before);
  assert.equal(await bo.live(), 'mine');
  assert.equal((await bo.get('a')).status, 404);
  // unsent changes to it become his own copy, not the owner's
  await bo.put(plan('a', { name: 'Late change' }), l.a.u);
  assert.equal((await anna.get('a')).j.name, 'Cabin');
  assert.equal((await bo.get('a')).j.name, 'Late change');
  await anna.post('share', { caseId: 'a', name: 'Cabin', docs: ['a'], email: 'bo@example.com' });
  await bo.post('share/answer', { id: share, join: true });
  assert.equal((await bo.get('a')).j.name, 'Cabin');
  const own = Object.keys(await bo.list()).find((k) => k.startsWith('proj_'));
  assert.equal((await bo.get(own)).j.name, 'Late change (my copy)');
});

test('stop sharing: the owner keeps everything, and the chat is gone', async () => {
  await anna.post('share/stop', { id: share });
  assert.equal((await anna.call(`share/chat?id=${share}`)).status, 404);
  assert.equal((await env.SYNC_DB.prepare('SELECT COUNT(*) AS n FROM share_chat WHERE share = ?').bind(share).first()).n, 0);
  assert.equal(await anna.live(), 'a,a2,b1,bo1,secret');
  assert.deepEqual((await bo.live()).split(',').filter((k) => ['a', 'b1', 'bo1'].includes(k)), []);
  assert.deepEqual((await bo.shares()).shares, []);
});

test('with a list of allowed emails, the people they invite can sign in too, and nobody else', async () => {
  env.ALLOWED_EMAILS = 'anna@example.com';
  assert.equal((await raw('auth/start', { method: 'POST', body: { email: 'cleo@example.com' } })).status, 403);
  await eve.post('share', { caseId: 'mine', name: 'x', docs: ['mine'], email: 'cleo@example.com' });
  assert.equal((await raw('auth/start', { method: 'POST', body: { email: 'cleo@example.com' } })).status, 403);
  await anna.post('share', { caseId: 'a', name: 'Cabin', docs: ['a'], email: 'cleo@example.com' });
  assert.equal((await raw('auth/start', { method: 'POST', body: { email: 'cleo@example.com' } })).status, 200);
  delete env.ALLOWED_EMAILS;
});

test('a large plan is stored in pieces and comes back whole', async () => {
  const big = plan('big', { note: 'x'.repeat(2_500_000) });
  await anna.put(big);
  assert.equal((await anna.get('big')).j.note.length, 2_500_000);
  await anna.put(plan('big', { note: 'y' }), (await anna.list()).big.u);
  assert.equal((await anna.get('big')).j.note, 'y');
});

test('the invitation email leads to joining, with the invited address filled in', async () => {
  const ann = await signIn('ann+plans@example.com');
  await ann.put({ id: 'proj_mail', name: 'Mail house', savedAt: 1 });
  assert.equal((await ann.call('share', { method: 'POST', body: { caseId: 'proj_mail', name: 'Mail house', docs: ['proj_mail'], email: "o'neil+x@example.com" } })).status, 200);
  const m = mails.at(-1), link = /https:\S+/.exec(m.text)[0];
  assert.equal(m.to, "o'neil+x@example.com");
  assert.equal(decodeURIComponent(/^https:\/\/app\.example\/#invited=(.*)$/.exec(link)[1]), "o'neil+x@example.com");
  assert.ok(m.html.includes('href="https://app.example/#invited=o&#39;neil%2Bx%40example.com"'));
  assert.ok(!m.text.includes('Mail house') && !m.html.includes('Mail house'));
});
