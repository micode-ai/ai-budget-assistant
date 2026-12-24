import * as iconv from 'iconv-lite';

const UTF8_BOM = Buffer.from([0xef, 0xbb, 0xbf]);
const REPLACEMENT_CHAR = '�';

export type EncodingHint = 'auto' | 'utf-8' | 'windows-1250';

export function decodeCsvBuffer(buf: Buffer, hint: EncodingHint = 'auto'): string {
  if (hint === 'windows-1250') return iconv.decode(buf, 'windows-1250');
  if (hint === 'utf-8') return stripBom(buf.toString('utf-8'));

  if (buf.length >= 3 && buf.slice(0, 3).equals(UTF8_BOM)) {
    return buf.slice(3).toString('utf-8');
  }

  const asUtf8 = buf.toString('utf-8');
  if (!asUtf8.includes(REPLACEMENT_CHAR)) return asUtf8;
  // Brazilian banks write OFX in Latin-1/1252, where 1250 would turn "ã" into "ă".
  if (isOfxText(buf.toString('latin1', 0, 2000))) return iconv.decode(buf, 'windows-1252');
  const asCyrillic = iconv.decode(buf, 'windows-1251');
  if (looksCyrillic(asCyrillic)) return asCyrillic;
  return iconv.decode(buf, 'windows-1250');
}

/**
 * A legacy single-byte file is Windows-1250 (Polish, and the Latin-1 German
 * exports, whose umlauts sit at the same bytes) unless it reads as Ukrainian
 * or Russian under Windows-1251 — a Privat24 statement re-saved as CSV by
 * Excel on a Cyrillic Windows. Under 1251 every byte from 0xC0 up is a
 * Cyrillic letter, so a Polish or German file decoded that way shows its
 * diacritics as isolated Cyrillic letters between Latin ones, while real
 * Cyrillic text is made of runs of them. Three words of five or more Cyrillic
 * letters decide it: Polish tops out at four diacritics in a row (`żółć`),
 * German at two.
 */
function looksCyrillic(text: string): boolean {
  const words = text.match(/[Ѐ-ӿ]{5,}/g);
  return (words?.length ?? 0) >= 3;
}

/** Whether the text is an OFX statement (1.x SGML header or 2.x XML). */
export function isOfxText(text: string): boolean {
  return /OFXHEADER|<\?OFX|<OFX>/i.test(text.slice(0, 2000));
}

function stripBom(s: string): string {
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}
