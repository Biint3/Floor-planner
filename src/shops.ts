// "From shops": real products from shop catalogues, at the size the shop gives. Unlike My items (which a
// user adds in their own browser) these ship with the app, each with its own 3D model and plan drawing.
//
// To add a product: add an entry to SHOP_ITEMS, with sizes from the product page (not the package sizes),
// and a model under the same kind in three-shops.ts. Never rename a kind: saved designs refer to it.

import type { FurnitureDef } from './furniture';

export interface ShopItem extends FurnitureDef {
  shop: string;
  url: string;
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
    kind: 's-ikea-mittzon-desk-120x60-oak-white', shop: 'IKEA', label: 'MITTZON desk', da: 'Skrivebord', finish: 'Oak veneer, white',
    url: 'https://www.ikea.com/dk/da/p/mittzon-skrivebord-egetraesfiner-hvid-s09525862/',
    w: 1.2, d: 0.6, h: 0.75, cat: 'From shops', like: 'desk', color: '#dcb684',
    note: 'The height is set between 65 and 85 cm when you assemble it; it is shown at 75 cm.',
    symbol: (w, d) => {
      const m = Math.min(MITTZON_MODULE, d / 3);
      return `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${m}" class="m-ceramic"/>` +
        `<rect x="${-w / 2}" y="${-d / 2 + m}" width="${w}" height="${d - m}" class="m-wood-l"/>` +
        `<rect x="${w / 2 - 0.36}" y="${-d / 2 + m / 2 - 0.035}" width="0.26" height="0.07" rx="0.035" class="m-steel"/>` +
        `<rect x="-0.005" y="${-d / 2 + 0.012}" width="0.13" height="${m - 0.024}" rx="0.01" class="m-steel"/>`;
    },
  },
];

const BY_KIND = new Map(SHOP_ITEMS.map((i) => [i.kind, i]));
export const shopItem = (kind: string) => BY_KIND.get(kind);
/** The built-in piece an item counts as: a shop's desk is a desk. */
export const baseKind = (kind: string) => BY_KIND.get(kind)?.like ?? kind;
