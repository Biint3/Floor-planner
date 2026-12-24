// "From shops": real products from shop catalogues, at the size the shop gives. Unlike My items (which a
// user adds in their own browser) these ship with the app, each with its own 3D model and plan drawing.
//
// To add a product: add an entry to SHOP_ITEMS, with sizes from the product page (not the package sizes),
// and a model under the same kind in three-shops.ts. Never rename a kind: saved designs refer to it.

import type { FurnitureDef } from './furniture';

export interface ShopItem extends FurnitureDef {
  shop: string;
  url: string;
  /** Other sizes the shop sells it in, each with its own page; w and d are the standard one. */
  sizes?: { w: number; d: number; url: string }[];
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

export const SHOP_ITEMS: ShopItem[] = [
  {
    // the kind says 120x60, its first standard size: saved designs refer to it
    kind: 's-ikea-mittzon-desk-120x60-oak-white', shop: 'IKEA', label: 'MITTZON desk', da: 'Skrivebord', finish: 'Oak veneer, white',
    url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s99528130/',
    sizes: [
      { w: 1.4, d: 0.6, url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s39528053/' },
      { w: 1.2, d: 0.8, url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s29526097/' },
      { w: 1.2, d: 0.6, url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s09525862/' },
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
    kind: 's-ikea-langfjall-chair-beige-white', shop: 'IKEA', label: 'LÅNGFJÄLL chair', da: 'Konferencestol', finish: 'Gunnared beige, white',
    url: 'https://www.ikea.com/dk/da/p/langfjaell-konferencestol-gunnared-beige-hvid-s19252366/',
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
];

const BY_KIND = new Map(SHOP_ITEMS.map((i) => [i.kind, i]));
export const shopItem = (kind: string) => BY_KIND.get(kind);
/** The size of the product that a placed piece has, with its page; undefined when it is not sold in that size. */
export const soldSize = (item: ShopItem, w: number, d: number) =>
  [item, ...(item.sizes ?? [])].find((s) => Math.abs(w - s.w) <= 0.001 && Math.abs(d - s.d) <= 0.001);
/** The built-in piece an item counts as: a shop's desk is a desk. */
export const baseKind = (kind: string) => BY_KIND.get(kind)?.like ?? kind;
