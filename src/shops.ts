// "From shops": real products from shop catalogues, at the size the shop gives. Unlike My items (which a
// user adds in their own browser) these ship with the app, each with its own 3D model and plan drawing.
//
// To add a product: add an entry to SHOP_ITEMS, with sizes from the product page (not the package sizes), its price in
// each country it is sold in (`buy`, for the shopping list),
// and a model under the same kind in three-shops.ts. Never rename a kind: saved designs refer to it.

import type { FurnitureDef } from './furniture';
import { robeSymbol } from './robeshape';
import { SHOP_HOME } from './shop-home';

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
  /** Its positions reach out to the front: its back stays where it is when it goes from one to the other. */
  opensToFront?: boolean;
  /** Heights of its shelf boards above its underside, where they are not those of the piece it is `like` (surfaces.ts). */
  boards?: number[];
  /** Finish as the shop names it. */
  finish: string;
  /** Anything worth knowing about the size, such as an adjustable height. */
  note?: string;
  /** The built-in piece it stands in for: used by the designer and by rules such as "has a desk". */
  like: string;
  /** Main colour, for the catalogue tile. */
  color: string;
  /** Drawing in the plan, in the frame described in furniture.ts. */
  symbol: (w: number, d: number) => string;
}

/** Depth of the white plug-in module along the back of a MITTZON desk (its table top is the rest). */
export const MITTZON_MODULE = 0.12;

/** Thickness of the metal leg frame on each side of the LUND desk: 100 cm overall, with a top of 96. */
export const LUND_FRAME = 0.02;

/**
 * The fold-out desk SoBuy FWT104: how deep the cabinet is, how far from the back its leaf is hinged, and the tops of its
 * boards: bottom, two shelves, desk height, top. The shop gives 25 cm, a leaf of 34 cm that reaches 54, 75 and 85; the
 * heights of the lower three are ours.
 */
export const FOLD_DESK = { body: 0.25, hinge: 0.2, boards: [0.065, 0.29, 0.515, 0.75, 0.85] };

/** An extension leaf of the Lewis table, and how many are in at this size. */
export const LEWIS_LEAF = 0.4;
export const lewisLeaves = (w: number, d: number) => Math.round(Math.max(0, w - d) / LEWIS_LEAF);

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
    positions: [{ name: 'Folded', w: 0.7, d: FOLD_DESK.body }, { name: 'Open', w: 0.7, d: 0.54 }], opensToFront: true,
    boards: FOLD_DESK.boards,
    w: 0.7, d: FOLD_DESK.body, h: 0.85, cat: 'From shops', like: 'desk', color: '#8fa08c',
    note: 'The desk top is at 75 cm and folds down in front of the shelves; a shelf above it is at 85 cm. It carries 25 kg on the desk top.',
    symbol: (w, d) => {
      const b = Math.min(d, FOLD_DESK.body);
      return (d > b + 0.05 ? `<rect x="${-w / 2 + 0.015}" y="${-d / 2 + FOLD_DESK.hinge}" width="${w - 0.03}" height="${d - FOLD_DESK.hinge}" class="m-c"/>` : '') +
        `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${b}" class="m-cd"/>`;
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
  [item, ...(item.sizes ?? []), ...(item.positions ?? []).map((p) => ({ ...p, url: item.url, buy: item.buy }))].find((s) => Math.abs(w - s.w) <= 0.001 && Math.abs(d - s.d) <= 0.001);
/** The built-in piece an item counts as: a shop's desk is a desk. */
export const baseKind = (kind: string) => BY_KIND.get(kind)?.like ?? kind;
