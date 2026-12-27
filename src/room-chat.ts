// Redesign one room in a Claude chat on the user's own subscription (no API key, no cost to the app):
// we write a prompt that describes the room exactly (size, doors, windows, what stays, what is there
// now, the furniture we can draw), the user pastes Claude's JSON reply back, and the designer's own
// checks test it before anything is placed. Problems go back to Claude as a short fix-up message.

import { isDressing } from './curtains';
import { dressAt } from './windowfit';
import { STRUCTURE } from './structure';
import { isUnit } from './units';
import { checkLayout, roomFrame, type RoomFrame } from './autofurnish';
import { myBikes } from './bikes';
import { CATALOG, DEF } from './furniture';
import { baseKind, shopItem } from './shops';
import { goesInCorner, sofaShapeOf } from './corners';
import { isSauna } from './sauna';
import { pointInPoly, polyArea, uid, type Floor, type Furniture, type Room } from './model';
import { dress, type InteriorStyle } from './styles';

const WALLS = ['n', 'e', 's', 'w'] as const;
const WALL = { n: 'North', e: 'East', s: 'South', w: 'West' } as const;
/** Kinds Claude may not add: the building's own parts. */
const NOT_OFFERED = new Set([...STRUCTURE.map((s) => s.kind), 'radiator', 'car', 'bike-shelter', 'kitchen-run', 'kitchen-tall']);
const m = (v: number) => +v.toFixed(2);

export interface ChatRedesign {
  items: Furniture[];
  notes: string[];
  problems: string[];
}

const label = (fu: Furniture) => fu.name || (DEF[fu.kind]?.label ?? fu.kind).toLowerCase();

function describeWalls(fr: RoomFrame): string[] {
  const { b } = fr;
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  return WALLS.map((e) => {
    const len = e === 'n' || e === 's' ? W : H;
    const parts: string[] = [];
    for (const [a, c] of fr.doors[e]) parts.push(`door ${m(a)}–${m(c)} m (opens into the room: keep a ${m(Math.min(1, c - a))} m square clear in front)`);
    for (const [a, c] of fr.windows[e]) parts.push(`window ${m(a)}–${m(c)} m`);
    if (fr.walls) {
      // stretches with no wall at all: open to the next room
      const wl = [...fr.walls[e]].sort((p, q) => p[0] - q[0]);
      let at = 0;
      for (const [a, c] of wl) { if (a - at > 0.3) parts.push(`open to the next room ${m(Math.max(0, at))}–${m(Math.min(len, a))} m`); at = Math.max(at, c); }
      if (len - at > 0.3) parts.push(`open to the next room ${m(at)}–${m(len)} m`);
    }
    const along = e === 'n' || e === 's' ? 'measured from the west end' : 'measured from the north end';
    return `- ${WALL[e]} wall (${e === 'n' ? 'y = 0' : e === 's' ? `y = ${m(H)}` : e === 'w' ? 'x = 0' : `x = ${m(W)}`}), ${m(len)} m long, ${along}: ${parts.length ? parts.join('; ') : 'solid wall'}.`;
  });
}

const local = (fr: RoomFrame, fu: Furniture) => ({ x: m(fu.x - fr.b.minX), y: m(fu.y - fr.b.minY) });

/** The prompt to paste into a Claude chat. `current` is what is in the room now. */
export function buildRoomPrompt(room: Room, f: Floor, current: Furniture[], style: InteriorStyle, request: string): string {
  const fr = roomFrame(room, f);
  const { b } = fr;
  const W = b.maxX - b.minX, H = b.maxY - b.minY;
  const kept = fr.fixed;
  const movable = current.filter((fu) => !kept.some((k) => k.id === fu.id));
  const poly = room.poly.map((p) => `(${m(p.x - b.minX)}, ${m(p.y - b.minY)})`).join(' ');
  const rect = room.poly.length <= 4;
  const bikes = myBikes();
  // the pieces that belong in this kind of room (the user can still ask for anything by name)
  const t = room.type;
  const fits = (cat: string) => cat === 'Bath' ? t === 'bath' || t === 'toilet'
    : cat === 'Kitchen' ? t === 'kitchen' || t === 'living' || t === 'dining'
    : cat === 'Bike storage & gear' ? ['garage', 'storage', 'utility', 'hall', 'entry', 'other'].includes(t)
    : cat === 'Outdoor' ? t === 'deck' || t === 'other'
    : cat === 'Entry & utility' ? !['bath', 'toilet'].includes(t) || t === 'bath'
    : true;
  const catalog = CATALOG.filter((d) => !NOT_OFFERED.has(d.kind) && !isUnit(d.kind) && (isSauna(d.kind) && t === 'other' || fits(DEF[baseKind(d.kind)]?.cat ?? d.cat)))
    .map((d) => `${d.kind} (${d.label}${d.kind.startsWith('c-') ? ', the user\'s own item' : shopItem(d.kind) ? `, a real product from ${shopItem(d.kind)!.shop}: keep its exact size${shopItem(d.kind)!.positions ? `, which can be ${shopItem(d.kind)!.positions!.map((p) => `${p.w}×${p.d} m (${p.name.toLowerCase()})`).join(' or ')}${shopItem(d.kind)!.slides ? ', or any width in between' : ''}` : ''}` : ''}: ${d.w}×${d.d} m, ${d.h} m tall${d.wall ? ', wall-mounted' : d.against ? ', back against a wall, chairs on the front side only' : goesInCorner(d.kind) ? ', stands in a corner of the room: with rot 0 that is the north-west corner, w runs along the north wall and d along the west wall; rot 90 is the north-east corner, 180 south-east, -90 south-west' : sofaShapeOf(d.kind) ? `, d is the length of the chaise, which with rot 0 is at the ${sofaShapeOf(d.kind) === 'left' ? 'west' : 'east'} end; the floor in front of the rest of the sofa is free` : d.ceiling ? ', hangs from the ceiling' : d.onTop ? ', stands on a table or shelf: set "z" to that surface\'s height' : ''})`);
  return [
    'You are an interior designer. Furnish the room below in a floor-planning app. Reply with only one JSON object (no prose, no code fences) so the app can place the pieces.',
    '',
    `ROOM: "${room.name}" (${room.type}), ${m(W)} × ${m(H)} m, ${polyArea(room.poly).toFixed(1)} m², ceiling ${f.height} m.`,
    'Coordinates are metres inside the room: x runs west → east from 0 to ' + m(W) + ', y runs north → south from 0 to ' + m(H) + '. North is up on the plan.',
    rect ? 'The room is a rectangle.' : `The room is not a rectangle; its outline is ${poly}. Keep every piece inside it.`,
    '',
    'WALLS:',
    ...describeWalls(fr),
    '',
    kept.length ? 'STAYS WHERE IT IS (do not cover; do not list in your reply):' : '',
    ...kept.map((k) => { const p = local(fr, k); return `- ${label(k)}: centre (${p.x}, ${p.y}), ${m(k.w)}×${m(k.d)} m, rot ${k.rot}`; }),
    kept.length ? '' : '',
    movable.length ? 'IN THE ROOM NOW (you may keep a piece by giving its "keep" id, move it, or leave it out):' : 'The room is empty now.',
    ...movable.map((k) => { const p = local(fr, k); return `- id "${k.id}": ${label(k)} (${k.kind}), centre (${p.x}, ${p.y}), ${m(k.w)}×${m(k.d)} m, rot ${k.rot}`; }),
    '',
    `STYLE: ${style.name} – ${style.blurb}`,
    `WHAT THE USER WANTS: ${request.trim() || 'A good, liveable layout for this room.'}`,
    '',
    'RULES OF THUMB: 90 cm walkways from the door through the room; never in a door\'s swing; tall pieces (bookshelves, wardrobes) not in front of windows; sofa against a wall with the coffee table 40–45 cm in front; TV 2–4 m from the sofa; dining tables need ~55 cm for the chairs on every side that has them and 75 cm more to walk behind; beds with 60 cm free on the sides you get in; desks with daylight from the side. Rugs, pendants and wall-mounted pieces may overlap floor pieces; nothing else may overlap.',
    '',
    'FURNITURE THE APP CAN DRAW (kind, default width × depth; you may change w and d to real product sizes):',
    catalog.join('; '),
    bikes.length ? `The user's own bikes (use the kind given and add "bike_id"): ${bikes.map((x) => `"${x.name || x.model}" kind ${x.base} bike_id "${x.id}"`).join(', ')}. A bike can stand on the floor ("mount": "floor"), hang flat on a wall ("wall-horizontal") or by its front wheel ("wall-vertical").` : '',
    '',
    'GEOMETRY: x, y is the centre of the piece. w is its width along its back, d its depth. rot is 0, 90, 180 or -90: 0 = back against the north wall (faces south), 90 = back to the east wall (faces west), 180 = back to the south wall, -90 = back to the west wall. A piece against a wall touches it: e.g. a 0.9 m deep sofa on the north wall has y = 0.45 and rot 0.',
    '',
    'REPLY FORMAT:',
    '{"items": [{"kind": "sofa", "x": 1.6, "y": 0.45, "w": 2.2, "d": 0.9, "rot": 0, "keep": "optional id of a piece in the room now", "color": "#optional hex", "z": "optional: height above the floor of wall, ceiling and table-top pieces", "down": "optional, projector-screen: true = pulled down, false = rolled up; curtains and blinds: true = closed, false = open", "bike_id": "optional", "mount": "optional, bikes only", "why": "short reason"}], "notes": ["one line per decision the user should know"]}',
    'Curtains and blinds go at a window or glass door; the app gives them its size.',
    'A projector screen hangs on a wall like other wall pieces (back to that wall); a ceiling projector usually sits 2.5–4 m in front of it, lens facing it.',
    'List every piece that should be in the room (except the ones that stay where they are).',
  ].filter((l) => l !== null && l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n');
}

/** The fix-up message: the problems the app found, for the same chat. */
export function fixupPrompt(problems: string[]): string {
  return [
    'The app checked your layout and found these problems:',
    ...problems.map((p) => `- ${p}`),
    'Please fix them and reply again with the whole JSON object (all pieces), nothing else.',
  ].join('\n');
}

/** Parse Claude's reply into pieces for the room, and check them. Throws on unreadable replies. */
export function parseRoomReply(text: string, room: Room, f: Floor, current: Furniture[], style: InteriorStyle): ChatRedesign {
  const a = text.indexOf('{'), z = text.lastIndexOf('}');
  if (a < 0 || z <= a) throw new Error('No JSON object found. Paste Claude’s whole reply.');
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(text.slice(a, z + 1)); } catch { throw new Error('The pasted text is not valid JSON. Ask Claude to reply with only the JSON object.'); }
  const list = Array.isArray(raw.items) ? raw.items : Array.isArray(raw.furniture) ? raw.furniture : null;
  if (!list) throw new Error('The JSON has no "items" list.');
  const fr = roomFrame(room, f);
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);
  const problems: string[] = [];
  const items: Furniture[] = [];
  const bikes = myBikes();
  for (const o of list as Record<string, unknown>[]) {
    if (!o || typeof o !== 'object') continue;
    const keep = typeof o.keep === 'string' ? current.find((c) => c.id === o.keep) : undefined;
    const kind = String(o.kind ?? keep?.kind ?? '');
    const def = DEF[kind];
    if (!def || NOT_OFFERED.has(kind)) { problems.push(`Unknown kind "${kind}" left out: use only kinds from the list.`); continue; }
    // rotation snaps to the four wall directions
    const r = Math.round(num(o.rot, keep?.rot ?? 0) / 90) * 90;
    const n360 = ((r % 360) + 360) % 360;
    const rot = n360 === 270 ? -90 : n360;
    const w = Math.min(6, Math.max(0.1, num(o.w, keep?.w ?? def.w))), d = Math.min(6, Math.max(0.05, num(o.d, keep?.d ?? def.d)));
    const fu: Furniture = keep && keep.kind === kind ? { ...keep } : { id: uid('f'), kind, x: 0, y: 0, w, d, rot };
    Object.assign(fu, { x: +(fr.b.minX + num(o.x, 0)).toFixed(3), y: +(fr.b.minY + num(o.y, 0)).toFixed(3), w: +w.toFixed(3), d: +d.toFixed(3), rot });
    if (!keep) dress(fu, style);
    if (typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color)) fu.color = o.color;
    if (typeof o.z === 'number' && isFinite(o.z) && (def.wall || def.ceiling || def.onTop || def.lifts)) fu.z = Math.max(0, Math.min(f.height, o.z));
    if (def.z !== undefined && fu.z === undefined) fu.z = def.z;
    if ((kind === 'projector-screen' || isDressing(kind)) && typeof o.down === 'boolean') fu.down = o.down;
    if (kind.startsWith('bike-') && kind in DEF) {
      const id = typeof o.bike_id === 'string' && bikes.some((x) => x.id === o.bike_id) ? o.bike_id : undefined;
      if (id) fu.bikeId = id;
      const mount = String(o.mount ?? fu.mount ?? 'floor');
      if (['floor', 'rack', 'wall-vertical', 'wall-horizontal', 'ceiling'].includes(mount)) fu.mount = mount as Furniture['mount'];
      if (fu.mount === 'wall-horizontal') fu.z ??= 1.15; else if (fu.mount === 'wall-vertical') fu.z ??= 0.12;
    }
    // a piece a few centimetres through a wall was meant to stand against it: push it back in
    {
      const turned = Math.abs(rot) === 90, hw = (turned ? fu.d : fu.w) / 2, hd = (turned ? fu.w : fu.d) / 2, { b } = fr;
      const nudge = (v: number, lo: number, hi: number) => (v < lo && lo - v <= 0.15 ? lo : v > hi && v - hi <= 0.15 ? hi : v);
      if (hw * 2 <= b.maxX - b.minX) fu.x = +nudge(fu.x, b.minX + hw, b.maxX - hw).toFixed(3);
      if (hd * 2 <= b.maxY - b.minY) fu.y = +nudge(fu.y, b.minY + hd, b.maxY - hd).toFixed(3);
    }
    // curtains and blinds take the size of the window they are at
    if (isDressing(kind) && !keep) Object.assign(fu, dressAt(f, fu, fu) ?? {});
    if (!pointInPoly(fu, room.poly)) { problems.push(`${label(fu)} at (${m(num(o.x, 0))}, ${m(num(o.y, 0))}) is outside the room and was left out.`); continue; }
    items.push(fu);
  }
  if (!items.length) throw new Error(problems[0] ?? 'The reply lists no pieces.');
  problems.push(...checkLayout(room, f, items, label));
  const notes = (Array.isArray(raw.notes) ? raw.notes : typeof raw.notes === 'string' ? [raw.notes] : []).map(String).filter(Boolean).slice(0, 12);
  return { items, notes, problems };
}
