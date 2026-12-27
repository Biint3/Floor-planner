// "From shops": real products from shop catalogues, at the size the shop gives. Unlike My items (which a
// user adds in their own browser) these ship with the app, each with its own 3D model and plan drawing.
//
// To add a product: add an entry to SHOP_ITEMS, with sizes from the product page (not the package sizes), its price in
// each country it is sold in (`buy`, for the shopping list),
// and a model under the same kind in three-shops.ts. Never rename a kind: saved designs refer to it.

import type { FurnitureDef } from './furniture';
import type { Furniture } from './model';
import { hammockSymbol, SUNSET_ARC, SUNSET_STRIPES } from './hammock';
import { robeSymbol } from './robeshape';
import { SHOP_HOME } from './shop-home';
import { screenOn, TV_STAND } from './tvstand';

/** The countries that prices are kept for. */
export type Country = 'dk' | 'es' | 'ee';
/** What a product costs in one country: read from the shop's page there, never converted. */
export interface Offer {
  /** For one purchase as sold, VAT included: DKK in Denmark, EUR in Spain and Estonia. */
  price: number;
  /** The day it was read (YYYY-MM-DD). */
  read: string;
  /** The product's page in that country, when it is not the item's own `url`. */
  url?: string;
  /** Who sells it there, when it is not the item's own `shop`. */
  shop?: string;
}
export type Offers = Partial<Record<Country, Offer>>;

export interface ShopItem extends FurnitureDef {
  shop: string;
  url: string;
  /** Other sizes the shop sells it in, each with its own page; w and d are the standard one. */
  sizes?: { w: number; d: number; url: string; buy?: Offers }[];
  /** Its price per country; a country is left out when it is not sold there. */
  buy?: Offers;
  /** How many placed pieces one purchase covers, when it is more than one. */
  pack?: number;
  /** An extendable piece: every position it can stand in, from closed to fully extended (w and d are the closed one). */
  positions?: { name: string; w: number; d: number }[];
  /** It slides: it can also stand at any width between its first and last position. */
  slides?: boolean;
  /** Its positions reach out to the front: its back stays where it is when it goes from one to the other. */
  opensToFront?: boolean;
  /** Heights of its shelf boards above its underside, where they are not those of the piece it is `like` (surfaces.ts). */
  boards?: number[];
  /** Where things can stand on it at this size, when its boards are not all as wide and deep as the piece itself. */
  tops?: (w: number, d: number) => Top[];
  /** Finish as the shop names it. */
  finish: string;
  /** Anything worth knowing about the size, such as an adjustable height. */
  note?: string;
  /** The built-in piece it stands in for: used by the designer and by rules such as "has a desk". */
  like: string;
  /** Main colour, for the catalogue tile. */
  color: string;
  /** Drawing in the plan, in the frame described in furniture.ts. */
  symbol: (w: number, d: number, own?: Pick<Furniture, 'screen'>) => string;
}

/** Depth of the white plug-in module along the back of a MITTZON desk (its table top is the rest). */
export const MITTZON_MODULE = 0.12;

/** Thickness of the metal leg frame on each side of the LUND desk: 100 cm overall, with a top of 96. */
export const LUND_FRAME = 0.02;

/** A level that things can stand on, as in surfaces.ts: in the item's own frame, back at -y, and how high a thing fits there. */
export interface Top { z: number; x0: number; x1: number; y0: number; y1: number; room: number }

/**
 * Desks with a leaf that folds out to the front: how deep they are folded and open, how far from the back the leaf is
 * hinged, and the tops of their boards, the last two being the desk and the shelf over it.
 */
export interface FoldOut { body: number; open: number; hinge: number; boards: number[] }
/** SoBuy FWT104: a leaf of 34 cm between the sides. The heights of its lower three boards are ours. */
export const FOLD_DESK: FoldOut = { body: 0.25, open: 0.54, hinge: 0.2, boards: [0.065, 0.29, 0.515, 0.75, 0.85] };
/** IKEA GULLABERG: a leaf of 50 cm hung on its front, held up by two gates. */
export const GULLABERG: FoldOut = { body: 0.41, open: 0.91, hinge: 0.41, boards: [0.75, 0.85] };
/** Whether a fold-out desk of this depth has its leaf up. */
export const unfolded = (o: FoldOut, d: number) => d > o.body + 0.05;
const foldTops = (o: FoldOut) => (w: number, d: number): Top[] => {
  const x = { x0: -w / 2, x1: w / 2 }, back = -d / 2, n = o.boards.length, inside = back + o.hinge;
  const all = o.boards.map((z, i): Top => ({ z, ...x, y0: back, y1: i === n - 1 ? back + Math.min(d, o.body) : inside, room: i === n - 1 ? Infinity : o.boards[i + 1] - z - 0.024 }));
  if (unfolded(o, d)) all.splice(n - 1, 0, { z: o.boards[n - 2], ...x, y0: inside, y1: d / 2, room: Infinity });
  return all;
};

/** The unit on top of the BRYTNING desk: its size, and how high its shelf is above the desk. */
export const BRYTNING_UNIT = { w: 0.73, d: 0.19, h: 0.18, shelf: 0.135, desk: 0.75 };

/** An extension leaf of the Lewis table, and how many are in at this size. */
export const LEWIS_LEAF = 0.4;
export const lewisLeaves = (w: number, d: number) => Math.round(Math.max(0, w - d) / LEWIS_LEAF);

/**
 * Homary's Fero TV stand (m), read off its size drawing and photos; only 180 to 280 x 40 x 40 is given by the shop.
 * On the right a top and a base board joined by a cabinet, `cabinet` wide at its foot; on the left a lower cabinet,
 * `slide` wide at its foot and `low` high, with a drawer up to `split`. Both inner sides lean to the left by `lean`.
 */
export const FERO = { top: 1.78, base: 1.7, board: 0.03, side: 0.018, cabinet: 0.54, slide: 1.19, low: 0.295, split: 0.56, lean: 0.17 };
const feroTops = (w: number, d: number): Top[] => {
  const y = { y0: -d / 2, y1: d / 2 }, l = -w / 2, r = w / 2, F = FERO, h = 0.4, under = h - F.board;
  const inside = { x0: l + F.slide, x1: r - F.cabinet - (under - F.board) * F.lean }, step = r - F.top;
  return [
    // the compartment that opens between the two halves, and the lower top as far as it sticks out
    ...(inside.x1 - inside.x0 > 0.1 ? [{ z: F.board, ...inside, ...y, room: under - F.board }] : []),
    ...(step - l > 0.1 ? [{ z: F.low, x0: l, x1: step, ...y, room: Infinity }] : []),
    { z: h, x0: step, x1: r, ...y, room: Infinity },
  ];
};

/** The plan drawing of a bar stool, made at its own size (w0 by d0). */
const stoolSymbol = (w: number, d: number, w0: number, d0: number, s: string) => `<g transform="scale(${w / w0} ${d / d0})">${s}</g>`;
const jolieUrl = (page: number) => `https://www.sklum.com/es/comprar-taburetes-altos/215870-taburete-alto-con-respaldo-en-tela-chenilla-y-hierro-jolie.html?id_c=${page}`;

export const SHOP_ITEMS: ShopItem[] = [
  {
    // the kind says 120x60, its first standard size: saved designs refer to it
    kind: 's-ikea-mittzon-desk-120x60-oak-white', shop: 'IKEA', label: 'MITTZON desk', da: 'Skrivebord', finish: 'Oak veneer, white',
    url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s99528130/',
    // not sold in Spain in oak veneer (2026-12-24)
    buy: { dk: { price: 1800, read: '2026-12-24' }, ee: { price: 240, read: '2026-12-24', url: 'https://www.ikea.com/ee/en/p/mittzon-desk-oak-veneer-white-s99528130/' } },
    sizes: [
      { w: 1.4, d: 0.6, url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s39528053/', buy: { dk: { price: 1600, read: '2026-12-24' }, ee: { price: 210, read: '2026-12-24', url: 'https://www.ikea.com/ee/en/p/mittzon-desk-oak-veneer-white-s39528053/' } } },
      { w: 1.2, d: 0.8, url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s29526097/', buy: { dk: { price: 1650, read: '2026-12-24' }, ee: { price: 220, read: '2026-12-24', url: 'https://www.ikea.com/ee/en/p/mittzon-desk-oak-veneer-white-s29526097/' } } },
      { w: 1.2, d: 0.6, url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s09525862/', buy: { dk: { price: 1450, read: '2026-12-24' }, ee: { price: 200, read: '2026-12-24', url: 'https://www.ikea.com/ee/en/p/mittzon-desk-oak-veneer-white-s09525862/' } } },
    ],
    w: 1.4, d: 0.8, h: 0.75, cat: 'From shops', like: 'desk', color: '#dcb684',
    note: 'The height is set between 65 and 85 cm when you assemble it; it is shown at 75 cm.',
    symbol: (w, d) => {
      const m = Math.min(MITTZON_MODULE, d / 3);
      return `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${m}" class="m-ceramic"/>` +
        `<rect x="${-w / 2}" y="${-d / 2 + m}" width="${w}" height="${d - m}" class="m-wood-l"/>` +
        `<rect x="${w / 2 - 0.36}" y="${-d / 2 + m / 2 - 0.035}" width="0.26" height="0.07" rx="0.035" class="m-steel"/>` +
        `<rect x="-0.005" y="${-d / 2 + 0.012}" width="0.13" height="${m - 0.024}" rx="0.01" class="m-steel"/>`;
    },
  },
  {
    // made by Mebel Partner (EAN 5907698687788). The shop's address says "lund-iii", its page "LUND IV"
    kind: 's-foreverhome-lund-desk-100-oak-white', shop: 'Forever Home', label: 'LUND desk', da: 'Skrivebord', finish: 'Oak laminate, white',
    url: 'https://foreverhome.ee/pood/kirjutuslauad/kirjutuslaud-lund-iii',
    buy: { ee: { price: 165, read: '2026-12-25', url: 'https://foreverhome.ee/pood/kirjutuslauad/kirjutuslaud-lund-iii' } },
    w: 1, d: 0.45, h: 0.75, cat: 'From shops', like: 'desk', color: '#d2a468',
    note: 'Two drawers, with 59 cm of room for your legs under them. The top is 96 cm wide between the white metal legs.',
    symbol: (w, d) => {
      // the top between the two leg frames, whose front legs slant out under it
      const t = LUND_FRAME;
      let s = `<rect x="${-w / 2 + t}" y="${-d / 2}" width="${w - 2 * t}" height="${d}" class="m-wood-l"/>`;
      for (const x of [-w / 2, w / 2 - t]) s += `<rect x="${x}" y="${-d / 2}" width="${t}" height="${d}" class="m-ceramic"/>`;
      return s;
    },
  },
  {
    // sold by Kodustaar, made by SoBuy (FWT104-GR), whose other sellers give the folded depth and the size of the leaf
    kind: 's-kodustaar-fold-desk-70-green', shop: 'Kodustaar', label: 'Fold-out desk', da: 'Klapskrivebord', finish: 'Green',
    url: 'https://kodustaar.ee/lahtikaiv-arvutilaud-roheline/',
    buy: { ee: { price: 154.87, read: '2026-12-25', url: 'https://kodustaar.ee/lahtikaiv-arvutilaud-roheline/' } },
    positions: [{ name: 'Folded', w: 0.7, d: FOLD_DESK.body }, { name: 'Open', w: 0.7, d: FOLD_DESK.open }], opensToFront: true,
    tops: foldTops(FOLD_DESK),
    w: 0.7, d: FOLD_DESK.body, h: 0.85, cat: 'From shops', like: 'desk', color: '#8fa08c',
    note: 'The desk top is at 75 cm and folds down in front of the shelves; a shelf above it is at 85 cm. It carries 25 kg on the desk top.',
    symbol: (w, d) => {
      const b = Math.min(d, FOLD_DESK.body);
      return (unfolded(FOLD_DESK, d) ? `<rect x="${-w / 2 + 0.015}" y="${-d / 2 + FOLD_DESK.hinge}" width="${w - 0.03}" height="${d - FOLD_DESK.hinge}" class="m-c"/>` : '') +
        `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${b}" class="m-cd"/>`;
    },
  },
  {
    kind: 's-ikea-gullaberg-folding-desk-white', shop: 'IKEA', label: 'GULLABERG folding desk', da: 'Skrivebord med foldeben', finish: 'White',
    url: 'https://www.ikea.com/dk/da/p/gullaberg-skrivebord-med-foldeben-hvid-40609680/',
    buy: {
      dk: { price: 1600, read: '2026-12-25' },
      es: { price: 199, read: '2026-12-25', url: 'https://www.ikea.com/es/es/p/gullaberg-escritorio-alas-abatibles-blanco-40609680/' },
      ee: { price: 199, read: '2026-12-25', url: 'https://www.ikea.com/ee/et/p/gullaberg-klapplaud-valge-40609680/' },
    },
    positions: [{ name: 'Folded', w: 0.84, d: GULLABERG.body }, { name: 'Open', w: 0.84, d: GULLABERG.open }], opensToFront: true,
    tops: foldTops(GULLABERG),
    w: 0.84, d: GULLABERG.body, h: 0.85, cat: 'From shops', like: 'desk', color: '#f4f4f2',
    note: 'The desk top is at 75 cm and the shelf over it at 85 cm. The leaf carries 20 kg, the shelf 50 kg.',
    symbol: (w, d) => {
      const b = Math.min(d, GULLABERG.body), lw = w * 0.92;
      return (unfolded(GULLABERG, d) ? `<rect x="${-lw / 2}" y="${-d / 2 + b}" width="${lw}" height="${d - b}" class="m-ceramic"/>` : '') +
        `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${b}" class="m-ceramic"/>`;
    },
  },
  {
    // the desk (506.097.50) with its add-on unit (906.097.48); not found in Spain (2026-12-25)
    kind: 's-ikea-brytning-desk-unit-green', shop: 'IKEA', label: 'BRYTNING desk with add-on unit', da: 'Arbejdsbord med tilbygningsdel', finish: 'Green',
    url: 'https://www.ikea.com/dk/da/p/brytning-arbejdsbord-med-tilbygningsdel-gron-s49621121/',
    buy: { dk: { price: 949, read: '2026-12-25' }, ee: { price: 119, read: '2026-12-25', url: 'https://www.ikea.com/ee/et/p/brytning-lisamooduliga-kirjutuslaud-roheline-s49621121/' } },
    tops: (w, d) => {
      const u = BRYTNING_UNIT, z = u.desk, X = w / 2, U = (u.w / 2) * (w / 1.1), back = -d / 2, front = back + u.d + 0.01;
      return [
        { z, x0: -X, x1: X, y0: front, y1: d / 2, room: Infinity },
        { z, x0: -X, x1: -U, y0: back, y1: front, room: Infinity }, { z, x0: U, x1: X, y0: back, y1: front, room: Infinity },
        { z: z + u.shelf, x0: -U + 0.015, x1: U - 0.015, y0: back + 0.015, y1: back + u.d, room: Infinity },
      ];
    },
    w: 1.1, d: 0.53, h: 0.93, cat: 'From shops', like: 'desk', color: '#7b8c80',
    note: 'The desk is 75 cm high, with 64 cm of room under the drawer; the unit on it makes it 93 cm. The unit is loose and can stand anywhere on the desk.',
    symbol: (w, d) => {
      const u = BRYTNING_UNIT, uw = u.w * (w / 1.1);
      return `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" class="m-c"/><rect x="${-uw / 2}" y="${-d / 2 + 0.01}" width="${uw}" height="${u.d}" class="m-cd"/>`;
    },
  },
  {
    kind: 's-ikea-langfjall-chair-beige-white', shop: 'IKEA', label: 'LÅNGFJÄLL chair', da: 'Konferencestol', finish: 'Gunnared beige, white',
    url: 'https://www.ikea.com/dk/da/p/langfjaell-konferencestol-gunnared-beige-hvid-s19252366/',
    buy: { dk: { price: 999, read: '2026-12-24' } },
    w: 0.68, d: 0.68, h: 0.86, cat: 'From shops', like: 'office-chair', color: '#d9d2c8',
    note: 'The seat adjusts between 43 and 53 cm; it is shown at 47 cm, with the back at 86 cm.',
    symbol: (w, d) => {
      // the five-star base first, then the seat and the band of the back over it
      let s = '';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, x = Math.sin(a) * 0.31, y = Math.cos(a) * 0.31;
        s += `<line x1="0" y1="0" x2="${x.toFixed(3)}" y2="${y.toFixed(3)}" stroke="#f4f4f2" stroke-width="0.035" style="vector-effect:none"/><circle cx="${x.toFixed(3)}" cy="${y.toFixed(3)}" r="0.028" class="m-steel-d"/>`;
      }
      s += '<path d="M-0.17 0.265H0.17Q0.265 0.25 0.265 0.12Q0.26 -0.05 0.225 -0.2H-0.225Q-0.26 -0.05 -0.265 0.12Q-0.265 0.25 -0.17 0.265Z" class="m-c"/>';
      s += '<path d="M-0.225 -0.17Q0 -0.225 0.225 -0.17L0.195 -0.25Q0 -0.3 -0.195 -0.25Z" class="m-cd"/>';
      return `<g transform="scale(${w / 0.68} ${d / 0.68})">${s}</g>`;
    },
  },
  {
    kind: 's-ikea-oskarshamn-wing-chair-grey', shop: 'IKEA', label: 'OSKARSHAMN wing chair', da: 'Øreklapstol', finish: 'Tibbleby beige/grey, beech',
    url: 'https://www.ikea.com/dk/da/p/oskarshamn-laenestol-tibbleby-beige-gra-20523611/',
    buy: {
      dk: { price: 1900, read: '2026-12-26' },
      es: { price: 349, read: '2026-12-26', url: 'https://www.ikea.com/es/es/p/oskarshamn-sillon-orejero-tibbleby-beis-gris-20523611/' },
      ee: { price: 249, read: '2026-12-26', url: 'https://www.ikea.com/ee/en/p/oskarshamn-wing-chair-tibbleby-beige-grey-20523611/' },
    },
    w: 0.82, d: 0.86, h: 0.99, cat: 'From shops', like: 'armchair', color: '#858480',
    note: 'The seat is 44 cm high, 54 cm wide and 54 cm deep; the armrests are 64 cm high. The cover cannot be taken off. The footstool is sold separately.',
    symbol: (w, d) => {
      // the arms and the seat between them, then the headrest with its wings over the back
      const s = '<path d="M-0.4 0.4Q-0.4 0.42 -0.38 0.42H-0.31Q-0.29 0.42 -0.29 0.4V-0.12H0.29V0.4Q0.29 0.42 0.31 0.42H0.38Q0.4 0.42 0.4 0.4V-0.2Q0.4 -0.36 0.2 -0.36H-0.2Q-0.4 -0.36 -0.4 -0.2Z" class="m-c"/>' +
        '<rect x="-0.29" y="-0.17" width="0.58" height="0.595" rx="0.05" class="m-cl"/>' +
        '<path d="M-0.41 -0.215Q-0.41 -0.195 -0.39 -0.195H-0.355Q-0.335 -0.195 -0.335 -0.215Q-0.33 -0.32 -0.22 -0.32H0.22Q0.33 -0.32 0.335 -0.215Q0.335 -0.195 0.355 -0.195H0.39Q0.41 -0.195 0.41 -0.215Q0.41 -0.43 0.24 -0.43H-0.24Q-0.41 -0.43 -0.41 -0.215Z" class="m-cd"/>';
      return `<g transform="scale(${w / 0.82} ${d / 0.86})">${s}</g>`;
    },
  },
  {
    // jysk.ee gives 110 x 147 x 80; JYSK in Norway writes 149 high
    kind: 's-jysk-varming-lounge-chair-natural', shop: 'JYSK', label: 'VARMING lounge chair', da: 'Loungestol til haven', finish: 'Natural rope, acacia, beige cushions',
    url: 'https://www.jysk.ee/varming-puhketool-137077-ee.html',
    buy: { ee: { price: 499, read: '2026-12-27', url: 'https://www.jysk.ee/varming-puhketool-137077-ee.html' } },
    boards: [0.47],
    w: 1.1, d: 0.8, h: 1.47, cat: 'From shops', like: 'lounge-chair', color: '#b5a88f',
    note: 'An egg-shaped chair for outdoors, best kept inside in winter. The seat is 47 cm high; it holds 110 kg. With a JYSK friend card it cost €299 on 2026-12-27.',
    symbol: (w, d) => {
      // the stand's feet, the basket with its ribs, the cushions in it, and the rim that leans back over them
      const ribs = [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map((x) => `M${x} ${(-0.386 * Math.sqrt(1 - (x / 0.54) ** 2) + 0.01).toFixed(3)}L${(x * 0.16).toFixed(3)} 0.03`).join('');
      const s = '<path d="M-0.55 0.2C-0.55 -0.2 -0.32 -0.4 0 -0.4S0.55 -0.2 0.55 0.2C0.5 0.33 0.25 0.4 0 0.4S-0.5 0.33 -0.55 0.2Z" class="m-c"/>' +
        '<path d="M-0.43 0.2C-0.44 -0.12 -0.25 -0.3 0 -0.3S0.44 -0.12 0.43 0.2C0.38 0.31 0.2 0.36 0 0.36S-0.38 0.31 -0.43 0.2Z" class="m-cl"/>' +
        '<rect x="-0.27" y="-0.31" width="0.54" height="0.17" rx="0.06" class="m-cl"/>' +
        `<path d="${ribs}" fill="none"/><path d="M-0.55 0.2C-0.5 0.12 -0.25 0.05 0 0.04S0.5 0.12 0.55 0.2" fill="none"/>`;
      return `<g transform="scale(${w / 1.1} ${d / 0.8})">${s}</g>`;
    },
  },
  // Sklum's Jolie comes in two heights, with a price and a page each
  ...([[75, 1, 119.95, 606466, 'a bar of about 105 cm'], [65, 0.89, 114.95, 606456, 'a worktop of about 90 cm']] as const).map(([seat, h, price, page, at]): ShopItem => ({
    kind: `s-sklum-jolie-stool-${seat}-wheat`, shop: 'Sklum', label: `Jolie bar stool, seat ${seat} cm`, da: 'Barstol', finish: 'Wheat brown chenille, dark wood look',
    url: jolieUrl(page),
    buy: { es: { price, read: '2026-12-26', url: jolieUrl(page) } },
    boards: [seat / 100],
    w: 0.51, d: 0.54, h, cat: 'From shops', like: 'stool', color: '#a08f7e',
    note: `The seat is ${seat} cm high, for ${at}; also sold with a seat of ${seat === 75 ? 65 : 75} cm. The legs are iron with a wood look. There is a cream fabric and a lighter wood look too.`,
    symbol: (w, d) => stoolSymbol(w, d, 0.51, 0.54, [[-0.2, 0.23], [0.2, 0.23], [-0.2, -0.17], [0.2, -0.17]].map(([x, y]) => `<rect x="${x - 0.025}" y="${y - 0.01}" width="0.05" height="0.02" transform="rotate(${x * y > 0 ? -45 : 45} ${x} ${y})" class="m-wood"/>`).join('') +
      '<circle cx="0" cy="0.03" r="0.232" class="m-cl"/><path d="M-0.255 0.02A0.255 0.255 0 1 1 0.255 0.02A0.044 0.044 0 0 1 0.167 0.02A0.167 0.167 0 1 0 -0.167 0.02A0.044 0.044 0 0 1 -0.255 0.02Z" class="m-c"/>'),
  })),
  {
    // Weight & measurements says 60 x 56 x 101; IKEA's size drawing 68 over the arms, 56 deep, 98 high, as in the photos.
    // The white one is not sold in Denmark (2026-12-26), only the black one
    kind: 's-ikea-syntorp-stool-white', shop: 'IKEA', label: 'SYNTORP bar stool', da: 'Barstol', finish: 'Axvall off-white, white steel',
    url: 'https://www.ikea.com/es/es/p/syntorp-taburete-alto-alta-blanco-axvall-hueso-90605137/',
    buy: { es: { price: 139, read: '2026-12-26', url: 'https://www.ikea.com/es/es/p/syntorp-taburete-alto-alta-blanco-axvall-hueso-90605137/' }, ee: { price: 129, read: '2026-12-26', url: 'https://www.ikea.com/ee/en/p/syntorp-bar-stool-with-backrest-counter-height-white-axvall-off-white-90605137/' } },
    boards: [0.66],
    w: 0.68, d: 0.56, h: 0.98, cat: 'From shops', like: 'stool', color: '#e6e3d8',
    note: 'The seat is 66 cm high, for a worktop of about 90 cm. The armrests are 87 cm high: under a lower worktop it stands further out. In Denmark only in black (799 kr. on 2026-12-26).',
    symbol: (w, d) => stoolSymbol(w, d, 0.68, 0.56, '<rect x="-0.225" y="-0.187" width="0.45" height="0.43" rx="0.12" class="m-cl"/>' +
      '<path d="M-0.25 -0.19Q0 -0.29 0.25 -0.19Q0.27 -0.18 0.245 -0.15Q0 -0.23 -0.245 -0.15Q-0.27 -0.18 -0.25 -0.19Z" class="m-c"/>' +
      '<rect x="-0.34" y="-0.12" width="0.08" height="0.35" rx="0.04" class="m-c"/><rect x="0.26" y="-0.12" width="0.08" height="0.35" rx="0.04" class="m-c"/>'),
  },
  {
    kind: 's-ikea-bergmund-stool-oak-beige', shop: 'IKEA', label: 'BERGMUND bar stool', da: 'Barstol', finish: 'Oak effect, Tibbleby light beige',
    url: 'https://www.ikea.com/dk/da/p/bergmund-barstol-passer-til-kokkenhojde-pa-ca-90-cm-egetraesmonstret-tibbleby-lys-beige-s99640527/',
    buy: {
      dk: { price: 699, read: '2026-12-26' },
      es: { price: 89, read: '2026-12-26', url: 'https://www.ikea.com/es/es/p/bergmund-taburete-alto-alta-efecto-roble-tibbleby-beige-claro-s99640527/' },
      ee: { price: 95, read: '2026-12-26', url: 'https://www.ikea.com/ee/en/p/bergmund-bar-stool-with-backrest-counter-height-oak-effect-tibbleby-light-beige-s99640527/' },
    },
    boards: [0.63],
    w: 0.45, d: 0.48, h: 0.97, cat: 'From shops', like: 'stool', color: '#c3b8a4',
    note: 'The seat is 62 cm high, for a worktop of about 90 cm. The cover comes off for washing; there are other covers, and legs in white and black.',
    symbol: (w, d) => stoolSymbol(w, d, 0.45, 0.48, '<rect x="-0.225" y="-0.17" width="0.45" height="0.41" rx="0.03" class="m-c"/><rect x="-0.212" y="-0.24" width="0.424" height="0.1" rx="0.03" class="m-cd"/>'),
  },
  {
    // not found in Denmark (2026-12-26)
    kind: 's-ikea-skogsta-stool-black', shop: 'IKEA', label: 'SKOGSTA bar stool', da: 'Barstol', finish: 'Solid acacia, black',
    url: 'https://www.ikea.com/es/es/p/skogsta-taburete-alto-alta-negro-00621009/',
    buy: { es: { price: 69, read: '2026-12-26', url: 'https://www.ikea.com/es/es/p/skogsta-taburete-alto-alta-negro-00621009/' }, ee: { price: 69, read: '2026-12-26', url: 'https://www.ikea.com/ee/en/p/skogsta-bar-stool-with-backrest-counter-height-black-00621009/' } },
    boards: [0.62],
    w: 0.41, d: 0.46, h: 0.91, cat: 'From shops', like: 'stool', color: '#232221',
    note: 'The seat is 62 cm high, for a worktop of about 90 cm.',
    symbol: (w, d) => stoolSymbol(w, d, 0.41, 0.46, '<path d="M-0.155 0.2Q0 0.21 0.155 0.2Q0.205 0.19 0.205 0.13C0.205 0.03 0.185 -0.07 0.15 -0.12C0.1 -0.17 0.08 -0.17 0 -0.17C-0.08 -0.17 -0.1 -0.17 -0.15 -0.12C-0.185 -0.07 -0.205 0.03 -0.205 0.13Q-0.205 0.19 -0.155 0.2Z" class="m-c"/>' +
      '<path d="M-0.17 -0.165Q0 -0.26 0.17 -0.165L0.16 -0.145Q0 -0.225 -0.16 -0.145Z" class="m-cd"/>'),
  },
  {
    kind: 's-lanordica-ester-forno-evo-vulcan', shop: 'La Nordica', label: 'Ester Forno Evo stove', da: 'Brændeovn med bageovn', finish: 'Vulcan stone, cast iron',
    url: 'https://lanordica-extraflame.com/en/products/wood-stoves/ester-forno-evo',
    buy: { ee: { price: 3370, read: '2026-12-26', shop: 'Kodukolle', url: 'https://kodukolle.ee/toode/kamin-lanordica-ester-forno-evo/' } },
    w: 0.54, d: 0.478, h: 1.3, cat: 'From shops', like: 'wood-stove', color: '#5b6069',
    note: 'A wood stove with a 22 litre oven over the fire, 8.2 kW, 317 kg. The pipe is 13 cm and goes out at the top. The glass plate under it is sold separately.',
    symbol: (w, d) => {
      // the stone sides with their cut corners, the bowed doors between them and the pipe
      const s = '<path d="M-0.27 -0.239H0.27V0.092L0.205 0.183H0.187Q0 0.285 -0.187 0.183H-0.205L-0.27 0.092Z" class="m-cd"/><path d="M-0.187 0.183Q0 0.285 0.187 0.183M-0.187 0.16Q0 0.262 0.187 0.16"/>' +
        '<path d="M-0.27 -0.04H-0.225M0.27 -0.04H0.225"/><circle cx="0" cy="-0.02" r="0.065" class="dark"/>';
      return `<g transform="scale(${w / 0.54} ${d / 0.478})">${s}</g>`;
    },
  },
  {
    kind: SUNSET_ARC, shop: 'Decorum & Co', label: 'Sunset Arc hammock', da: 'Hængekøjestol', finish: 'Striped cotton, wooden bar',
    url: 'https://decorumandco.co.za/products/sunset-arc-hammock',
    w: 0.86, d: 0.7, h: 1.07, cat: 'From shops', like: 'hammock-chair', color: '#b3323a', ceiling: true, z: 0.4,
    note: 'Hangs from the ceiling, or from the beam over it, on its 293 cm cord. Holds 100 kg. The shop gives 107 cm from the loop to the seat, 70 cm deep, and a width of 105 cm for the cloth; hung up it is as wide as its bar, about 86 cm. Sold in South Africa (R 190 on 2026-12-26).',
    symbol: (w, d) => hammockSymbol(w, d, SUNSET_STRIPES),
  },
  {
    kind: 's-nimara-lewis-table-round-100-oak', shop: 'Nimara', label: 'Lewis extendable table', da: 'Rundt spisebord med udtræk', finish: 'Oak veneer',
    url: 'https://nimara.dk/products/lewis-lamel-rundt-spisebord-i-egefiner-med-udtraek-og-2-plader-oe100',
    buy: { dk: { price: 2999, read: '2026-12-24' } },
    positions: [{ name: 'Closed', w: 1, d: 1 }, { name: 'One leaf', w: 1.4, d: 1 }, { name: 'Two leaves', w: 1.8, d: 1 }],
    w: 1, d: 1, h: 0.75, cat: 'From shops', like: 'dining-round', color: '#d3a06a',
    note: 'Both leaves come with it. Chairs are separate.',
    symbol: (w, d) => {
      // two half rounds with the leaves between them
      const rx = Math.min(w, d) / 2, ry = d / 2, e = w / 2 - rx, n = lewisLeaves(w, d);
      const outline = (i: number) => `M${-e} ${-ry + i}H${e}A${rx - i} ${ry - i} 0 0 1 ${e} ${ry - i}H${-e}A${rx - i} ${ry - i} 0 0 1 ${-e} ${-ry + i}Z`;
      let s = `<path d="${outline(0)}" class="m-wood"/><path d="${outline(0.02)}" class="m-wood-l"/>`;
      for (let i = 0; i <= n; i++) { const x = n ? -e + (2 * e * i) / n : 0; s += `<line x1="${x}" y1="${-ry}" x2="${x}" y2="${ry}"/>`; }
      return s;
    },
  },
  {
    kind: 's-homary-fero-tv-stand-walnut', shop: 'Homary', label: 'Fero extendable TV stand', da: 'TV-bænk med udtræk', finish: 'Walnut veneer',
    url: 'https://de.homary.com/item/fero-minimalist-walnut-rectangle-extendable-tv-stand-with-3-drawers-up-to-120-44425.html',
    buy: { es: { price: 489.99, read: '2026-12-12', url: 'https://es.homary.com/item/fero-minimalist-walnut-rectangle-extendable-tv-stand-with-3-drawers-up-to-120-44425.html' } },
    positions: [{ name: 'Closed', w: 1.8, d: 0.4 }, { name: 'Halfway', w: 2.3, d: 0.4 }, { name: 'Fully out', w: 2.8, d: 0.4 }], slides: true,
    tops: feroTops,
    w: 1.8, d: 0.4, h: 0.4, cat: 'From shops', like: 'tv-unit', color: '#76503c',
    note: 'Slides to any width from 180 to 280 cm. Three drawers; the open part in the middle holds up to 10 kg and has no back. In Germany 429.99 € (2026-12-26).',
    symbol: (w, d) => {
      // the long top over the lower cabinet, whose top shows as far as it is pulled out
      const y = -d / 2, step = w / 2 - FERO.top;
      return `<rect x="${-w / 2}" y="${y}" width="${FERO.slide}" height="${d}" class="m-wood"/><rect x="${step}" y="${y}" width="${FERO.top}" height="${d}" class="m-wood-d"/>`;
    },
  },
  {
    kind: 's-homary-fero-coffee-table-120-walnut', shop: 'Homary', label: 'Fero block coffee table', da: 'Sofabord med skuffer', finish: 'Walnut veneer',
    url: 'https://es.homary.com/item/47-mid-century-rectangular-walnut-block-coffee-table-50789.html',
    buy: { es: { price: 429.99, read: '2026-12-26', url: 'https://es.homary.com/item/47-mid-century-rectangular-walnut-block-coffee-table-50789.html' } },
    boards: [0.35],
    w: 1.2, d: 0.6, h: 0.35, cat: 'From shops', like: 'coffee-table', color: '#76503c',
    note: 'Four drawers, two on each long side. Holds 30 kg. On 2026-12-26 the shop gave 21 to 22 weeks for delivery in Spain, and not to every address.',
    symbol: (w, d) => `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" class="m-wood-d"/><rect x="${-w / 2 + 0.015}" y="${-d / 2 + 0.015}" width="${w - 0.03}" height="${d - 0.03}" class="m-wood-d"/>`,
  },
  {
    kind: TV_STAND, shop: 'Champion', label: 'TV floor stand, wooden legs', da: 'TV-gulvstativ med træben', finish: 'Light wood, white steel',
    url: 'https://champion.se/se/en/floor-standing-tv-mount-wooden-legs/',
    buy: { dk: { price: 739, read: '2026-12-27', shop: 'avXperten', url: 'https://www.avxperten.dk/tv-stander/champion-tv-stander-65tm-32kg.asp' } },
    boards: [],
    w: 0.855, d: 0.465, h: 1.37, cat: 'From shops', like: 'tv-mount', color: '#d9b98c',
    note: 'For a TV of up to 65 inches and 32 kg (VESA 200 x 200 to 400 x 400). The TV turns 70° to each side on it, and its cables go down behind the back leg. The TV is not included.',
    symbol: (w, d, own) => {
      // the legs from the pole to their feet, and the TV in front of the pole, wider than the stand
      const inches = own ? screenOn(own) : 55, tv = inches * 0.0222, X = w / 2 - 0.02, Y = d / 2 - 0.02;
      const leg = (x: number, y: number, c: string) => `<path d="M${-0.016 * Math.sign(x || 1)} 0L${x - 0.013} ${y}H${x + 0.013}L${0.016 * Math.sign(x || 1)} 0Z" class="${c}"/>`;
      return leg(0, -Y, '') + leg(-X, Y, 'm-wood-l') + leg(X, Y, 'm-wood-l') + '<circle cx="0" cy="0" r="0.022"/>' +
        (inches ? `<rect x="${-tv / 2}" y="0.035" width="${tv}" height="0.05" rx="0.01" class="m-screen"/>` : '<rect x="-0.23" y="0.018" width="0.46" height="0.012"/>');
    },
  },
  {
    // IKEA's drawing: a 100 x 58 frame along one wall, starting 10 cm from the corner, and the 53 x 58 corner unit beside it
    kind: 's-ikea-pax-corner-grimo-white', shop: 'IKEA', label: 'PAX / GRIMO corner wardrobe', da: 'Hjørnegarderobe', finish: 'White, two doors',
    url: 'https://www.ikea.com/dk/da/p/pax-grimo-hjornegarderobe-hvid-hvid-s29502652/',
    buy: { dk: { price: 3790, read: '2026-12-24' }, es: { price: 343, read: '2026-12-24', url: 'https://www.ikea.com/es/es/p/pax-grimo-armario-esquinero-blanco-blanco-s29502652/' } },
    w: 1.105, d: 1.105, h: 2.01, cat: 'From shops', like: 'wardrobe-corner', color: '#f4f4f2',
    note: 'A 100 cm frame with a clothes rail and a corner unit with shelves, 201 cm high; there is also one of 236 cm. The ceiling has to be at least 202 cm. Handles are sold separately.',
    symbol: (w, d) => robeSymbol(false, w, d),
  },
  {
    kind: 's-ikea-pax-corner-gullaberg-white', shop: 'IKEA', label: 'PAX / GULLABERG corner wardrobe', da: 'Hjørnegarderobe', finish: 'White, three doors',
    url: 'https://www.ikea.com/dk/da/p/pax-gullaberg-hjornegarderobe-hvid-hvid-s59600019/',
    // in Spain 689 from September 2026 to April 2027, before that 734
    buy: { dk: { price: 7040, read: '2026-12-24' }, es: { price: 689, read: '2026-12-24', url: 'https://www.ikea.com/es/es/p/pax-gullaberg-armario-esquinero-blanco-blanco-s59600019/' } },
    w: 1.105, d: 1.605, h: 2.01, cat: 'From shops', like: 'wardrobe-corner', color: '#f4f4f2',
    note: 'IKEA sells it with the long side on the left as you face the corner; check in its PAX planner before you count on the other way round. 201 cm high, also sold in 236 cm. Handles are sold separately.',
    symbol: (w, d) => robeSymbol(false, w, d),
  },
  ...SHOP_HOME,
];

const BY_KIND = new Map(SHOP_ITEMS.map((i) => [i.kind, i]));
export const shopItem = (kind: string) => BY_KIND.get(kind);
/** The size (or position) of the product that a placed piece has, with its page; undefined when it does not come in that size. */
export const soldSize = (item: ShopItem, w: number, d: number): { w: number; d: number; url: string; buy?: Offers } | undefined =>
  [item, ...(item.sizes ?? []), ...(item.positions ?? []).map((p) => ({ ...p, url: item.url, buy: item.buy }))].find((s) => Math.abs(w - s.w) <= 0.001 && Math.abs(d - s.d) <= 0.001)
  ?? (item.slides && Math.abs(d - item.d) <= 0.001 && w > item.w && w < item.positions!.at(-1)!.w ? { w, d, url: item.url, buy: item.buy } : undefined);
/** The built-in piece an item counts as: a shop's desk is a desk. */
export const baseKind = (kind: string) => BY_KIND.get(kind)?.like ?? kind;
