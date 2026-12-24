// More small things for table tops and shelves, next to those in homeware.ts: names, sizes and plan symbols.
// The models are in furn/objects.ts. All of them stand on something (`onTop`, see surfaces.ts).

import type { FurnitureDef } from './furniture';

const D = (kind: string, label: string, da: string, w: number, d: number, h: number, cat: FurnitureDef['cat'] = 'Decor'): FurnitureDef => ({ kind, label, da, w, d, h, cat, onTop: true });

export const OBJECTS: FurnitureDef[] = [
  D('bowl', 'Bowl', 'Skål', 0.24, 0.24, 0.08), D('candle', 'Candle', 'Stearinlys', 0.084, 0.084, 0.16), D('mug', 'Mug', 'Krus', 0.11, 0.09, 0.09),
  D('photo-frame', 'Photo frame', 'Fotoramme', 0.18, 0.1, 0.24), D('storage-basket', 'Storage basket', 'Opbevaringskurv', 0.3, 0.24, 0.17), D('storage-box', 'Storage box', 'Opbevaringsæske', 0.32, 0.23, 0.16),
  D('magazines', 'Magazines', 'Magasiner', 0.3, 0.25, 0.03), D('table-clock', 'Table clock', 'Bordur', 0.14, 0.06, 0.15), D('globe', 'Globe', 'Globus', 0.24, 0.24, 0.33), D('teddy', 'Teddy bear', 'Bamse', 0.22, 0.2, 0.27),
  D('cactus', 'Cactus', 'Kaktus', 0.12, 0.12, 0.22), D('plant-trailing', 'Trailing plant', 'Hængeplante', 0.3, 0.26, 0.2), D('towels', 'Folded towels', 'Foldede håndklæder', 0.3, 0.22, 0.15),
  D('desk-lamp', 'Desk lamp', 'Skrivebordslampe', 0.32, 0.32, 0.43, 'Lighting'),
  D('tv', 'TV', 'Fjernsyn', 1.23, 0.24, 0.76, 'Living'), D('soundbar', 'Soundbar', 'Soundbar', 0.8, 0.075, 0.055, 'Living'), D('speaker', 'Speaker', 'Højttaler', 0.17, 0.2, 0.28, 'Living'), D('record-player', 'Record player', 'Pladespiller', 0.43, 0.35, 0.13, 'Living'),
  D('monitor', 'Monitor', 'Skærm', 0.62, 0.17, 0.48, 'Living'), D('keyboard', 'Keyboard and mouse', 'Tastatur og mus', 0.72, 0.3, 0.03, 'Living'), D('laptop', 'Laptop', 'Bærbar computer', 0.32, 0.3, 0.21, 'Living'), D('notebook', 'Notebook', 'Notesbog', 0.15, 0.21, 0.02),
  D('kettle', 'Kettle', 'Elkedel', 0.24, 0.16, 0.19, 'Kitchen'), D('coffee-maker', 'Coffee maker', 'Kaffemaskine', 0.2, 0.3, 0.34, 'Kitchen'), D('toaster', 'Toaster', 'Brødrister', 0.3, 0.17, 0.19, 'Kitchen'),
  D('teapot', 'Teapot', 'Tekande', 0.24, 0.15, 0.15, 'Kitchen'), D('carafe', 'Carafe and glasses', 'Karaffel og glas', 0.28, 0.16, 0.26, 'Kitchen'), D('bottle', 'Bottle', 'Flaske', 0.075, 0.075, 0.3, 'Kitchen'),
  D('plates', 'Stack of plates', 'Tallerkener', 0.24, 0.24, 0.07, 'Kitchen'), D('jar', 'Storage jar', 'Opbevaringsglas', 0.1, 0.1, 0.17, 'Kitchen'), D('loaf', 'Bread on a board', 'Brød på bræt', 0.5, 0.26, 0.12, 'Kitchen'),
  D('soap', 'Soap bottle', 'Sæbeflaske', 0.07, 0.07, 0.18, 'Bath'),
];
const KINDS = new Set(OBJECTS.map((o) => o.kind));
export const isObject = (kind: string) => KINDS.has(kind);

const ROUND = new Set(['bowl', 'candle', 'globe', 'cactus', 'plant-trailing', 'plates', 'jar', 'soap', 'bottle', 'kettle', 'teapot', 'mug']);
const DARK = new Set(['tv', 'soundbar', 'speaker', 'record-player', 'monitor', 'coffee-maker', 'laptop', 'desk-lamp']);
/** The plan symbol: only seen until the picture from above is there, and in the drawn style. */
export function objectSymbol(kind: string, w: number, d: number): string {
  const n = (v: number) => +v.toFixed(4), cls = DARK.has(kind) ? 'm-steel-d' : 'm-c', R = Math.min(w, d) / 2;
  if (ROUND.has(kind)) return `<circle r="${n(R)}" class="${kind === 'cactus' || kind === 'plant-trailing' ? 'm-leaf' : cls}"/><circle r="${n(R * 0.55)}" class="${cls}"/>`;
  return `<rect x="${n(-w / 2)}" y="${n(-d / 2)}" width="${n(w)}" height="${n(d)}" rx="${n(Math.min(w, d) * 0.12)}" class="${cls}"/>`;
}
