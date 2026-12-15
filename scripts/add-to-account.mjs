// Adds floor-plan projects (.json files, as "Save project file" writes them) straight to a synced account,
// so they show up under My projects on every device signed in with that email.
//
//   node scripts/add-to-account.mjs project.json [more.json] [--base https://floor-planner.example.workers.dev]
//
// Authenticates with the Worker's IMPORT_TOKEN (see worker/sync.js): set SYNC_TOKEN, or let a proxy add the
// "Authorization: Bearer …" header for the host. A project already in the account under the same id is replaced.
import { readFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const at = args.indexOf('--base');
const base = (at >= 0 ? args.splice(at, 2)[1] : process.env.FLOOR_PLANNER_URL || '').replace(/\/$/, '');
if (!base || !args.length) {
  console.error('usage: node scripts/add-to-account.mjs project.json [...] --base https://<floor planner address>  (or set FLOOR_PLANNER_URL)');
  process.exit(2);
}
const headers = process.env.SYNC_TOKEN ? { authorization: `Bearer ${process.env.SYNC_TOKEN}` } : {};

async function call(path, opts = {}) {
  const r = await fetch(base + '/api/' + path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  const text = await r.text();
  if (!r.ok) {
    const e = new Error(`${r.status} ${text.slice(0, 300)}`);
    e.status = r.status;
    throw e;
  }
  return text;
}

const list = JSON.parse(await call('sync'));
console.log(`Signed in as ${list.email}; the account has ${list.docs.filter((d) => !d.del && d.k.startsWith('project:')).length} projects.`);
for (const file of args) {
  const p = JSON.parse(await readFile(file, 'utf8'));
  if (!p || !Array.isArray(p.floors)) throw new Error(`${file} is not a floor planner project`);
  if (!p.id) p.id = 'proj_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  p.updated = Date.now();
  const k = `project:${p.id}`;
  const cur = list.docs.find((d) => d.k === k);
  const q = `sync/doc?k=${encodeURIComponent(k)}` + (cur ? `&base=${cur.u}` : '&new=1');
  await call(q, { method: 'PUT', headers: { 'content-type': 'text/plain; charset=utf-8' }, body: JSON.stringify(p) });
  console.log(`${cur && !cur.del ? 'Replaced' : 'Added'} "${p.name}" (${k}).`);
}
