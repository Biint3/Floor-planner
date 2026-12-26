// Adds floor-plan projects (.json files, as "Save project file" writes them) straight to a synced account,
// so they show up under My cases on every device signed in with that email.
//
//   node scripts/add-to-account.mjs project.json [more.json] [--base https://floor-planner.example.workers.dev]
//   node scripts/add-to-account.mjs studio.json --variant-of <case> --variant "Studio" [--base …]
//
//   node scripts/add-to-account.mjs today.json --variant-of <case> --as-is [--base …]
//
// --as-is is for the home as it is today ("Current state", unless --variant says otherwise): it goes first in its case,
// and does not count as the case's latest edit, so the Apartment analyzer keeps showing the plan it showed.
// --variant-of puts the project in an existing case (src/cases.ts) as one of its variants: <case> is the id of one
// of the case's projects, or the case's name. Without it a project is a case of its own, unless its name is the
// address of a flat that is there already.
//
// Authenticates with the Worker's IMPORT_TOKEN (see worker/sync.js): set SYNC_TOKEN, or let a proxy add the
// "Authorization: Bearer …" header for the host. A project already in the account under the same id is replaced;
// it stays in its case, under its label, unless the file or the options say otherwise.
import { readFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const base = (option('--base') || process.env.FLOOR_PLANNER_URL || '').replace(/\/$/, '');
const flag = args.indexOf('--as-is'), asIs = flag >= 0 && !!args.splice(flag, 1);
const variantOf = option('--variant-of'), variant = option('--variant') || (asIs ? 'Current state' : undefined);
if (!base || !args.length || (variant && args.length > 1) || (asIs && !variantOf) || args.some((a) => a.startsWith('--'))) {
  console.error('usage: node scripts/add-to-account.mjs project.json [...] [--variant-of <case id or name>] [--variant <label>] [--as-is] --base https://<floor planner address>  (or set FLOOR_PLANNER_URL)');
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
const live = list.docs.filter((d) => !d.del && d.k.startsWith('project:')).map((d) => d.k);
const read = async (k) => JSON.parse(await call(`sync/doc?k=${encodeURIComponent(k)}`));
let into = null;
if (variantOf) {
  if (live.includes(`project:${variantOf}`)) into = await read(`project:${variantOf}`);
  else {
    const same = [];
    for (const k of live) { const q = await read(k); if (q.name.trim().toLowerCase() === variantOf.trim().toLowerCase()) same.push(q); }
    if (new Set(same.map((q) => q.caseId || q.id)).size > 1) throw new Error(`Several cases are called "${variantOf}": give a project id instead (${same.map((q) => q.id).join(', ')})`);
    into = same[0];
  }
  if (!into) throw new Error(`No case "${variantOf}" in the account`);
}
for (const file of args) {
  const p = JSON.parse(await readFile(file, 'utf8'));
  if (!p || !Array.isArray(p.floors)) throw new Error(`${file} is not a floor planner project`);
  if (!p.id) p.id = 'proj_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  p.updated = asIs ? into.updated - 1 : Date.now();
  if (asIs) p.asIs = true;
  const k = `project:${p.id}`;
  const cur = list.docs.find((d) => d.k === k);
  const old = cur && !cur.del ? await read(k) : null;
  if (into) {
    p.name = into.name;
    // the buildings on the plot are the same in every variant (src/case-buildings.ts)
    if (!p.buildings && into.buildings) { p.buildings = into.buildings; p.location ??= into.location; }
    if (p.id !== (into.caseId || into.id)) p.caseId = into.caseId || into.id;
  } else if (old?.caseId && !p.caseId) { p.name = old.name; p.caseId = old.caseId; }
  p.variant = variant || p.variant || old?.variant;
  p.created ??= old?.created ?? (asIs ? into.created : Date.now());
  const q = `sync/doc?k=${encodeURIComponent(k)}` + (cur ? `&base=${cur.u}` : '&new=1');
  await call(q, { method: 'PUT', headers: { 'content-type': 'text/plain; charset=utf-8' }, body: JSON.stringify(p) });
  console.log(`${cur && !cur.del ? 'Replaced' : 'Added'} "${p.name}"${p.variant ? `, variant "${p.variant}"` : ''} (${k}).`);
}
