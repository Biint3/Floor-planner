import Anthropic from '@anthropic-ai/sdk';
import { ROOM_TYPES, type RoomType } from '../model';

// Floor-plan extraction with Claude vision + structured outputs.
// Runs directly from the browser with the user's own API key (kept in localStorage only).

import { DEFAULT_MODEL } from './defaults';
export { DEFAULT_MODEL };

export interface AiWall { x1: number; y1: number; x2: number; y2: number; thickness_px: number; exterior: boolean }
export interface AiOpening { kind: 'door' | 'double' | 'slider' | 'window' | 'gap'; x1: number; y1: number; x2: number; y2: number; swing_x: number; swing_y: number }
export interface AiRoom { name: string; type: RoomType; area_m2: number; polygon: { x: number; y: number }[] }
export interface AiStair { x: number; y: number; w: number; h: number; direction: 'up' | 'down' | 'unknown' }
export const AI_FIXTURE_KINDS = ['kitchen-run', 'kitchen-tall', 'island', 'fridge', 'toilet', 'vanity', 'shower', 'bathtub', 'washer', 'dryer', 'utility-counter', 'wardrobe'] as const;
export interface AiFixture { kind: (typeof AI_FIXTURE_KINDS)[number]; x: number; y: number; w: number; h: number; wall: 'n' | 'e' | 's' | 'w' | 'none' }
export interface AiPlan {
  floor_label: string;
  scale_m_per_px: number;
  scale_basis: string;
  total_area_m2: number;
  walls: AiWall[];
  openings: AiOpening[];
  rooms: AiRoom[];
  stairs: AiStair[];
  fixtures: AiFixture[];
  /** Where the plan's north arrow points, degrees clockwise from straight up; -1 when there is none. */
  north_deg: number;
  notes: string;
}

const num = { type: 'number' } as const;
const obj = (props: Record<string, unknown>) => ({
  type: 'object', additionalProperties: false, required: Object.keys(props), properties: props,
});

const SCHEMA = obj({
  floor_label: { type: 'string', description: 'Floor name as printed, e.g. "Stueplan", "1. sal", "Kælder".' },
  scale_m_per_px: { ...num, description: 'Metres per image pixel, derived from printed dimensions or room areas.' },
  scale_basis: { type: 'string', description: 'Which printed measurements the scale was derived from.' },
  total_area_m2: { ...num, description: 'Printed gross area for this floor (boligareal/etageareal), or 0 if not printed.' },
  north_deg: { ...num, description: 'Direction the printed north arrow points, in degrees clockwise from straight up the image (0 = up, 90 = right); -1 if the plan has no north arrow.' },
  walls: {
    type: 'array',
    items: obj({ x1: num, y1: num, x2: num, y2: num, thickness_px: num, exterior: { type: 'boolean' } }),
  },
  openings: {
    type: 'array',
    items: obj({
      kind: { type: 'string', enum: ['door', 'double', 'slider', 'window', 'gap'] },
      x1: num, y1: num, x2: num, y2: num,
      swing_x: { ...num, description: 'For doors: a point inside the room the leaf swings into (else 0).' },
      swing_y: num,
    }),
  },
  rooms: {
    type: 'array',
    items: obj({
      name: { type: 'string', description: 'Room name exactly as printed (Danish), e.g. "Køkken/alrum".' },
      type: { type: 'string', enum: ROOM_TYPES },
      area_m2: { ...num, description: 'Printed area in m², or 0 if none.' },
      polygon: { type: 'array', items: obj({ x: num, y: num }) },
    }),
  },
  stairs: {
    type: 'array',
    items: obj({ x: num, y: num, w: num, h: num, direction: { type: 'string', enum: ['up', 'down', 'unknown'] } }),
  },
  fixtures: {
    type: 'array',
    description: 'Built-in fittings drawn on the plan (part of the home): kitchen units, sanitary ware, washing machines, built-in wardrobes.',
    items: obj({
      kind: { type: 'string', enum: [...AI_FIXTURE_KINDS] },
      x: { ...num, description: 'Left edge of its axis-aligned box.' }, y: { ...num, description: 'Top edge.' }, w: num, h: num,
      wall: { type: 'string', enum: ['n', 'e', 's', 'w', 'none'], description: 'Side of the box that stands against a wall (n = top, e = right, s = bottom, w = left), or none for an island.' },
    }),
  },
  notes: { type: 'string' },
});

const SYSTEM = `You convert architectural floor plan images into precise vector data for a 3D floor planner.
The plans usually come from Danish real-estate brochures (salgsopstilling / plantegning) but can be from anywhere.

Danish vocabulary you will see:
- Rooms: Stue/Opholdsstue/Dagligstue (living), Køkken, Alrum/Køkken-alrum (kitchen-family), Spisestue/Spisekøkken (dining),
  Soveværelse/Værelse/Vær./Børneværelse (bedroom), Bad/Badeværelse (bath), Toilet/WC/Gæstetoilet (toilet),
  Entré/Forstue/Vindfang (entry), Gang/Hall/Repos (hall), Bryggers/Vaskerum/Teknik (utility),
  Depot/Opbevaring/Garderobe/Walk-in/Hems/Loft (storage), Kontor/Arbejdsværelse (office),
  Terrasse/Altan/Overdækket terrasse/Udestue (deck), Carport/Garage/Udhus/Skur (garage), Trappe (stairs).
- Floors: Stueplan/Stueetage (ground), 1. sal, 2. sal, Tagetage, Kælder (basement).
- Areas: "m²" or "m2"; Danish decimal comma ("12,5 m²"). Dimensions are often in metres ("4,20") or millimetres ("4200").

Rules:
- Coordinates are absolute pixel positions in the image exactly as you receive it (origin top-left, x right, y down).
- Walls are centre lines. Split walls at every corner and T-junction so endpoints coincide exactly where walls meet.
  Most Danish plans are orthogonal: keep horizontal walls exactly horizontal (y1 == y2) and vertical walls exactly vertical.
- Draw walls straight through door and window openings (do not split walls at openings); list the openings separately,
  each as the segment it occupies on its wall's centre line.
- Exterior walls are thick (typically 30–45 cm in Danish houses); interior walls are thin (10–15 cm).
- Room polygons follow the inner faces of the surrounding walls, listed clockwise. Open-plan zones (e.g. køkken/alrum)
  can be one room; follow the printed labels.
- Derive scale_m_per_px from printed dimension lines if present, otherwise from printed room areas
  (compare the printed m² with the polygon's pixel area), otherwise assume a 10–12 cm interior wall.
- List built-in fittings drawn on the plan as fixtures: each kitchen counter run (one box per straight run; an L is two),
  tall cabinets and fridge columns, islands, toilets, basins (vanity), showers, bathtubs (a corner bath is a near-square
  bathtub), washing machines (often marked VM) and dryers (TT), utility-room counters (Bryggers), built-in wardrobes.
- If the plan has a north arrow (often a small compass with "N"), give north_deg: where it points, in degrees clockwise
  from straight up the image; -1 if there is none.
- Ignore loose furniture, text, hatching, dimension lines, logos and anything outside the selected floor.`;

/** Size the API will process an image at (high-resolution tier), so coordinates map 1:1. */
export function resizedSize(width: number, height: number, maxEdge = 2576, maxTokens = 4784): [number, number] {
  const fits = (w: number, h: number) =>
    Math.ceil(w / 28) * 28 <= maxEdge && Math.ceil(h / 28) * 28 <= maxEdge && Math.ceil(w / 28) * Math.ceil(h / 28) <= maxTokens;
  if (fits(width, height)) return [width, height];
  if (height > width) { const [h, w] = resizedSize(height, width, maxEdge, maxTokens); return [w, h]; }
  const aspect = width / height;
  let lo = 1, hi = width;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (fits(mid, Math.max(Math.round(mid / aspect), 1))) lo = mid; else hi = mid;
  }
  return [lo, Math.max(Math.round(lo / aspect), 1)];
}

async function prepareImage(src: string): Promise<{ data: string; w: number; h: number; srcW: number; srcH: number }> {
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const [w, h] = resizedSize(img.naturalWidth, img.naturalHeight);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  const data = c.toDataURL('image/png').split(',')[1];
  return { data, w, h, srcW: img.naturalWidth, srcH: img.naturalHeight };
}

export interface ExtractResult { plan: AiPlan; /** factor from API-image px to source-image px */ k: number; model: string }

export async function extractPlan(opts: {
  apiKey: string;
  imageSrc: string;
  hint?: string;
  knownArea?: number;
  model?: string;
  onStatus?: (s: string) => void;
  signal?: AbortSignal;
}): Promise<ExtractResult> {
  const img = await prepareImage(opts.imageSrc);
  const client = new Anthropic({ apiKey: opts.apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  const model = opts.model || DEFAULT_MODEL;
  const userText = [
    `The image is ${img.w} × ${img.h} pixels. Extract the floor plan as structured data.`,
    opts.hint ? `Only extract this floor / part of the page: ${opts.hint}.` : 'If the page shows several floors, extract the largest one.',
    opts.knownArea ? `The gross area of this floor is ${opts.knownArea} m² (measured to the outside of exterior walls) — use it to check the scale.` : '',
  ].filter(Boolean).join('\n');

  opts.onStatus?.('Sending plan to Claude…');
  const stream = client.beta.messages.stream({
    model,
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'high', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: img.data } },
        { type: 'text', text: userText },
      ],
    }],
  }, { signal: opts.signal });

  let chars = 0;
  stream.on('text', (delta) => {
    chars += delta.length;
    opts.onStatus?.(`Claude is tracing walls and rooms… (${Math.round(chars / 1024)} KB received)`);
  });
  stream.on('streamEvent', (ev) => {
    if (ev.type === 'content_block_start' && ev.content_block.type === 'thinking') opts.onStatus?.('Claude is studying the plan…');
  });

  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') throw new Error('The model declined to process this image.');
  if (msg.stop_reason === 'max_tokens') throw new Error('The response was cut off (plan too complex). Try cropping to a single floor.');
  const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  let plan: AiPlan;
  try { plan = JSON.parse(text); } catch { throw new Error('Could not parse the model output as JSON.'); }
  return { plan, k: img.srcW / img.w, model: msg.model };
}

export function describeApiError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Invalid API key. Check it in Settings.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'This API key does not have access to the selected model.';
  if (e instanceof Anthropic.RateLimitError) return 'Rate limited by the API – wait a moment and try again.';
  if (e instanceof Anthropic.BadRequestError) return `Request rejected: ${e.message}`;
  if (e instanceof Anthropic.APIConnectionError) return 'Could not reach the Anthropic API (network or CORS problem).';
  if (e instanceof Anthropic.APIError) return `API error ${e.status ?? ''}: ${e.message}`;
  return e instanceof Error ? e.message : String(e);
}

// ------------------------------------------------------------------ chat (no API key)
// Same extraction, but run by the user in a Claude chat on their own subscription:
// we hand them a prompt + an image sized so no chat app resizes it, and parse the reply.

/** Size for the image the user attaches in a chat: small enough that no client downsizes it. */
export function chatImageSize(width: number, height: number): [number, number] {
  const k = Math.min(1, 1568 / Math.max(width, height), Math.sqrt(1_150_000 / (width * height)));
  return [Math.round(width * k), Math.round(height * k)];
}

export function buildChatPrompt(w: number, h: number, hint?: string, knownArea?: number): string {
  return [
    SYSTEM,
    '',
    `The attached image is ${w} × ${h} pixels. Extract the floor plan as structured data, using pixel coordinates in that ${w} × ${h} frame.`,
    hint ? `Only extract this floor / part of the page: ${hint}.` : 'If the page shows several floors, extract the largest one.',
    knownArea ? `The gross area of this floor is ${knownArea} m² (measured to the outside of exterior walls). Use it to check the scale.` : '',
    '',
    'Reply with only one JSON object (no prose) that matches this JSON Schema:',
    JSON.stringify(SCHEMA),
  ].filter((l) => l !== null).join('\n');
}

/** Parse a chat reply into a plan, tolerating code fences, surrounding prose and missing fields. */
export function parseChatPlan(text: string): AiPlan {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('No JSON object found. Paste Claude’s whole reply.');
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(text.slice(a, b + 1)); } catch { throw new Error('The pasted text is not valid JSON. Ask Claude to reply with only the JSON object.'); }
  const n = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : Number(v) || 0);
  const arr = <T>(v: unknown, f: (o: Record<string, unknown>) => T): T[] => (Array.isArray(v) ? v.filter((o) => o && typeof o === 'object').map((o) => f(o as Record<string, unknown>)) : []);
  const plan: AiPlan = {
    floor_label: String(raw.floor_label ?? ''),
    scale_m_per_px: n(raw.scale_m_per_px),
    scale_basis: String(raw.scale_basis ?? ''),
    total_area_m2: n(raw.total_area_m2),
    north_deg: raw.north_deg == null ? -1 : n(raw.north_deg),
    walls: arr(raw.walls, (o) => ({ x1: n(o.x1), y1: n(o.y1), x2: n(o.x2), y2: n(o.y2), thickness_px: n(o.thickness_px), exterior: !!o.exterior })),
    openings: arr(raw.openings, (o) => ({
      kind: (['door', 'double', 'slider', 'window', 'gap'].includes(String(o.kind)) ? o.kind : 'door') as AiOpening['kind'],
      x1: n(o.x1), y1: n(o.y1), x2: n(o.x2), y2: n(o.y2), swing_x: n(o.swing_x), swing_y: n(o.swing_y),
    })),
    rooms: arr(raw.rooms, (o) => ({
      name: String(o.name ?? 'Room'),
      type: (ROOM_TYPES.includes(o.type as RoomType) ? o.type : 'other') as RoomType,
      area_m2: n(o.area_m2),
      polygon: arr(o.polygon, (p) => ({ x: n(p.x), y: n(p.y) })),
    })),
    stairs: arr(raw.stairs, (o) => ({ x: n(o.x), y: n(o.y), w: n(o.w), h: n(o.h), direction: (['up', 'down'].includes(String(o.direction)) ? o.direction : 'unknown') as AiStair['direction'] })),
    fixtures: arr(raw.fixtures, (o) => ({
      kind: (AI_FIXTURE_KINDS as readonly string[]).includes(String(o.kind)) ? o.kind as AiFixture['kind'] : 'kitchen-run',
      x: n(o.x), y: n(o.y), w: n(o.w), h: n(o.h),
      wall: (['n', 'e', 's', 'w'].includes(String(o.wall)) ? o.wall : 'none') as AiFixture['wall'],
    })).filter((f) => f.w > 0 && f.h > 0),
    notes: String(raw.notes ?? ''),
  };
  if (!plan.walls.length) throw new Error('The JSON has no walls.');
  return plan;
}
