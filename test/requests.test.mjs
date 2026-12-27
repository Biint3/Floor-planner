// Furniture people ask for, on the Worker (worker/requests.js) with an SQLite database in memory. Made-up people only.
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
  return { raw: db, prepare: (sql) => stmt(sql), batch: async (l) => { db.exec('BEGIN'); try { const r = l.map((s) => s.now()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}

const TOKEN = 't'.repeat(40);
const mails = [];
const env = { SYNC_DB: d1(), MAIL_FROM: 'login@app.example', EMAIL: { send: async (m) => { mails.push(m); } }, IMPORT_TOKEN: TOKEN, IMPORT_EMAIL: 'Boss@example.com' };
async function call(path, { body, headers = {} } = {}) {
  const r = await worker.fetch(new Request('https://app.example/api/' + path, { headers, ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }) }), env);
  return { status: r.status, type: r.headers.get('content-type'), headers: r.headers, j: /json/.test(r.headers.get('content-type')) ? await r.json() : await r.arrayBuffer() };
}
async function signIn(email) {
  await call('auth/start', { body: { email } });
  const r = await call('auth/verify', { body: { email, code: mails.at(-1).subject.slice(0, 6) } });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  return { get: (p = '') => call('requests' + p, { headers: { cookie } }), post: (p, body) => call('requests' + p, { headers: { cookie }, body }) };
}
const anna = await signIn('anna@example.com'), bo = await signIn('bo@example.com');
const boss = { get: (p = '') => call('requests' + p, { headers: { authorization: `Bearer ${TOKEN}` } }), post: (p, body) => call('requests' + p, { headers: { authorization: `Bearer ${TOKEN}` }, body }) };
const photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)]);
const ask = (x = {}) => ({ key: 'k' + Math.random(), name: 'Side table', link: 'https://shop.example/table', note: '', photos: [], ...x });
let id;

test('a request reaches the queue of the admin and nobody else', async () => {
  const r = await anna.post('', ask({ key: 'one', name: ' Side\ttable ', note: 'Oak\nround\u0007', w: 45, d: 45, h: 50.5, photos: [photo.toString('base64')] }));
  assert.equal(r.status, 200);
  assert.equal(r.j.admin, false);
  assert.equal(r.j.queue, undefined);
  assert.equal(r.j.waiting, undefined);
  const [m] = r.j.mine;
  id = m.id;
  assert.deepEqual([m.name, m.note, m.w, m.h, m.state, m.photos], ['Side table', 'Oak\nround', 45, 50.5, 'waiting', 1]);
  assert.deepEqual((await bo.get()).j.mine, []);
  const q = (await boss.get()).j;
  assert.equal(q.waiting, 1);
  assert.equal(q.queue[0].email, 'anna@example.com');
});

test('sending it again changes nothing', async () => {
  assert.equal((await anna.post('', ask({ key: 'one' }))).j.mine.length, 1);
});

test('photos: only for whoever asked and the admin, and only ever as a JPEG', async () => {
  for (const p of [anna, boss]) {
    const r = await p.get(`/photo?id=${id}&i=0`);
    assert.equal(r.type, 'image/jpeg');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(Buffer.from(r.j).equals(photo));
  }
  assert.equal((await bo.get(`/photo?id=${id}&i=0`)).status, 404);
  assert.equal((await call(`requests/photo?id=${id}&i=0`)).status, 401);
});

test('what is refused', async () => {
  assert.equal((await call('requests', { body: ask() })).status, 401);
  assert.equal((await call('requests')).status, 401);
  const bad = [
    { name: ' ' }, { name: 'x'.repeat(121) }, { link: 'javascript:alert(1)' }, { link: 'data:text/html,x' }, { link: 'not a link' }, { link: '' },
    { note: 'x'.repeat(2001) }, { w: -1 }, { h: 5000 }, { d: '40' }, { photos: ['<svg/>'] }, { photos: [Buffer.from('<svg onload=x>'.repeat(20)).toString('base64')] },
    { photos: Array(5).fill(photo.toString('base64')) }, { photos: [Buffer.concat([photo, Buffer.alloc(700000)]).toString('base64')] },
  ];
  for (const x of bad) assert.equal((await bo.post('', ask(x))).status, 400, JSON.stringify(x).slice(0, 60));
  assert.equal((await bo.post('', ask({ note: 'x'.repeat(5e6) }))).status, 413);
  assert.deepEqual((await bo.get()).j.mine, []);
  const r = await worker.fetch(new Request('https://app.example/api/requests', { method: 'POST', body: '{}', headers: { origin: 'https://evil.example' } }), env);
  assert.equal(r.status, 403);
});

test('a link without https:// is made one', async () => {
  const r = await bo.post('', ask({ link: 'www.shop.example/a b' }));
  assert.equal(r.j.mine[0].link, 'https://www.shop.example/a%20b');
});

test('only the admin answers, and who asked sees it', async () => {
  assert.equal((await bo.post('/answer', { id, state: 'done' })).status, 403);
  assert.equal((await anna.post('/answer', { id, state: 'done' })).status, 403);
  assert.equal((await boss.post('/answer', { id, state: 'maybe' })).status, 400);
  assert.equal((await boss.post('/answer', { id: 'nope', state: 'done' })).status, 404);
  const r = await boss.post('/answer', { id, state: 'accepted', reply: 'Nice one' });
  assert.equal(r.j.waiting, 1);
  assert.deepEqual(r.j.queue.map((x) => x.state), ['waiting', 'accepted']);
  const [m] = (await anna.get()).j.mine;
  assert.deepEqual([m.state, m.reply, m.answered > 0], ['accepted', 'Nice one', true]);
});

test('taking back: one’s own, and only while it waits', async () => {
  assert.equal((await anna.post('/cancel', { id })).status, 409);
  const other = (await bo.get()).j.mine[0].id;
  assert.equal((await anna.post('/cancel', { id: other })).status, 409);
  assert.deepEqual((await bo.post('/cancel', { id: other })).j.mine, []);
  assert.equal((await boss.get()).j.waiting, 0);
});

test('photos go a month after the answer', async () => {
  await boss.post('/answer', { id, state: 'done', reply: '' });
  env.SYNC_DB.raw.exec(`UPDATE requests SET answered = ${Date.now() - 31 * 24 * 3600e3}`);
  await bo.post('', ask());
  assert.equal((await anna.get()).j.mine[0].photos, 0);
});

test('at most ten an hour', async () => {
  const cy = await signIn('cy@example.com');
  for (let i = 0; i < 10; i++) assert.equal((await cy.post('', ask())).status, 200);
  assert.equal((await cy.post('', ask())).status, 429);
});

test('without an admin set up there is no queue for anyone', async () => {
  const { IMPORT_EMAIL, ...rest } = env;
  const r = await worker.fetch(new Request('https://app.example/api/requests', { headers: { authorization: `Bearer ${TOKEN}` } }), rest);
  assert.equal(r.status, 401);
});
