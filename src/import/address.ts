// The listing's address, read from the brochure page (an "Adresse:" field in a salgsopstilling,
// or a Danish street address with a floor, like "Rosenlunds Allé 1, 1. tv., 2720 Vanløse").
// The estate agent's own address (with phone, CVR, web) is skipped.

const STREET = String.raw`([A-ZÆØÅ][\p{L}.'-]*(?:\s+[\p{L}.'-]+){0,3}?)\s+(\d{1,4}\s?[A-Za-z]?)`;
const FLOOR = String.raw`(?:\s*,?\s*((?:st|kl|stuen|kld|\d{1,2})\.\s*(?:tv|th|mf)?\.?|(?:st|kl|\d{1,2})\s*(?:tv|th|mf)\b\.?))?`;
const POST = String.raw`(?:\s*,?\s*(\d{4})\s+([A-ZÆØÅ][\p{L}]+(?:\s+[A-ZÆØÅ][\p{L}]+)?))?`;
const ADDR = new RegExp(STREET + FLOOR + POST, 'u');
const AGENT = /tlf|telefon|cvr|@|www\.|https?:|mægler|maegler|danbolig|home\b|edc|nybolig|estate|realmæg|lokalbolig|boligone/i;

const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/[,.\s]+$/, '').trim();

/** Best guess at the listing's address among text lines, or null. */
export function findAddress(lines: string[]): string | null {
  let best: { a: string; sc: number } | null = null;
  for (let raw of lines) {
    raw = raw.replace(/[|·•]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    let sc = 0;
    const lab = raw.match(/(?:adresse|salgsopstilling)\s*[:;–-]?\s*(.+)$/i);
    if (lab) { raw = lab[1]; sc += 6; }
    else if (AGENT.test(raw)) continue;
    // stop before the next field on the same line ("Sagsnr.: …", "Kontantpris …")
    raw = raw.replace(/\s+(sagsnr|kontantpris|ejerudgift|udbetaling|pris|boligareal)\b.*$/i, '');
    const m = raw.match(ADDR);
    if (!m) continue;
    const [, street, no, floor, post, city] = m;
    if (/^(H|Tlf|Dato|Side|Sagsnr|Version|Areal|Etage)$/i.test(street.trim()) || street.length < 4) continue;
    if (floor) sc += /tv|th|mf/i.test(floor) ? 3 : 1;
    if (post) sc += 2;
    if (/(vej|gade|allé|alle|vænge|vænget|plads|stræde|boulevard|torv|bakke|sti|park|parken|have|haven|vang|toft|engen|lund|høj)\b/i.test(street)) sc += 2;
    if (!post && !floor && !lab) continue;
    let a = `${street} ${no.replace(/\s/g, '')}`;
    if (floor) a += `, ${floor.replace(/\s*\.?\s*$/, '.').replace(/(\d)\.?\s*(tv|th|mf)/i, '$1. $2')}`;
    if (post) a += `, ${post} ${city}`;
    a = tidy(a);
    if (!best || sc > best.sc) best = { a, sc };
  }
  return best && best.sc >= 3 ? best.a : null;
}
