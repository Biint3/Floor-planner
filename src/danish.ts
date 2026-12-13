import type { RoomType } from './model';

// Room vocabulary used in Danish real-estate brochures (plantegninger) and English equivalents.
// Order matters: more specific names first.
const RULES: [RegExp, RoomType][] = [
  [/(gæste)?toilet|^wc\b|\bwc\b|gæste-?wc|powder/i, 'toilet'],
  [/bad(eværelse)?|bath|brus|shower/i, 'bath'],
  [/alrum|køkken[\s/-]*alrum|kitchen[\s/-]*family/i, 'kitchen'],
  [/køkken|kitchen|kokken|k[øo][bh]ken|(^|[^a-zæøå])køk(\.|$|[^a-zæøå])/i, 'kitchen'],
  [/spise(stue|køkken|plads|rum)?|dining/i, 'dining'],
  [/soveværelse|sovevær|sove|værelse|vaerelse|børneværelse|bedroom|master|vær\.|\bvær\b|gæsteværelse/i, 'bedroom'],
  [/stue|opholdsstue|dagligstue|tv-?stue|living|lounge|family/i, 'living'],
  [/entré|entre|forstue|vindfang|entry|foyer|hall?way\s*entry/i, 'entry'],
  [/gang|hall|korridor|corridor|repos|trapperum|landing/i, 'hall'],
  [/bryggers|vaskerum|vask|utility|laundry|teknik|fyrrum/i, 'utility'],
  [/depot|opbevaring|kælder|loft(rum)?|pulterkammer|storage|closet|skab|walk-?in|garderobe|hems/i, 'storage'],
  [/kontor|arbejdsværelse|office|study|hjemmekontor/i, 'office'],
  [/terrasse|altan|balkon|overdækket|udestue|deck|terrace|balcony|patio|veranda|orangeri/i, 'deck'],
  [/garage|carport|udhus|skur|redskab|shed|cykelrum|cykelkælder|bike/i, 'garage'],
  [/trappe|stair/i, 'stairs'],
];

/**
 * Open-plan kitchen + living room ("Køkken / Stue", "Køk. / Alrum", "Køkken-alrum"):
 * furnished with both a kitchen and a sofa area.
 */
export function isOpenPlanKitchen(name: string): boolean {
  const kitchen = /køkken|kitchen|kokken|(^|[^a-zæøå])køk(\.|$|[^a-zæøå])|alrum/i.test(name);
  const living = /stue|living|alrum|family|opholds|lounge/i.test(name);
  return kitchen && living;
}

export function roomTypeFromName(name: string): RoomType {
  const n = name.trim();
  for (const [re, t] of RULES) if (re.test(n)) return t;
  return 'other';
}

export const ROOM_TYPE_LABEL: Record<RoomType, { en: string; da: string }> = {
  living: { en: 'Living room', da: 'Stue' },
  kitchen: { en: 'Kitchen', da: 'Køkken' },
  dining: { en: 'Dining', da: 'Spisestue' },
  bedroom: { en: 'Bedroom', da: 'Værelse' },
  bath: { en: 'Bath', da: 'Bad' },
  toilet: { en: 'Toilet', da: 'Toilet' },
  entry: { en: 'Entry', da: 'Entré' },
  hall: { en: 'Hall', da: 'Gang' },
  utility: { en: 'Utility', da: 'Bryggers' },
  storage: { en: 'Storage', da: 'Depot' },
  office: { en: 'Office', da: 'Kontor' },
  deck: { en: 'Deck', da: 'Terrasse' },
  garage: { en: 'Garage', da: 'Carport' },
  stairs: { en: 'Stairs', da: 'Trappe' },
  other: { en: 'Room', da: 'Rum' },
};

/** Map Danish floor labels to friendly names. */
export function floorNameFromLabel(label: string): string {
  const l = label.toLowerCase();
  if (/kælder|basement/.test(l)) return 'Basement';
  if (/stue(plan|etage)?|ground|parterre/.test(l)) return 'Ground';
  if (/2\.\s*sal/.test(l)) return '2nd floor';
  if (/1\.\s*sal|tagetage|upper|first/.test(l)) return 'Upper';
  if (/hems|loft/.test(l)) return 'Loft';
  return label || 'Floor';
}
