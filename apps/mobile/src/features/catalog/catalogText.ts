/**
 * Search normalisation shared by the catalog and the help search: lower-case, strip diacritics
 * (`ł` and `ё` fold too) so a query typed without them still matches. The Ukrainian/Belarusian
 * letters `і ї ў є ґ` and `й` are distinct letters, not accented ones, and are kept as they are
 * (NFD would otherwise split `ї` into `і` + a diaeresis and `й` into `и` + a breve).
 * One output char per input char, so an index into the result is an index into the original.
 *
 * Runtime safety: `String.prototype.normalize` needs ICU, which a JS engine may ship without
 * (Hermes builds without Intl). When it is missing or throws, a small table of the Latin letters
 * our 11 locales use takes its place — search degrades, it never throws.
 */
const KEEP = new Set(['і', 'ї', 'ў', 'є', 'ґ', 'й']);
const COMBINING_MARKS = /[\u0300-\u036f]/g;

/** Base letter for each accented letter, position for position. Used only without NFD. */
const FALLBACK_FROM = 'àáâãäåāăą' + 'çćč' + 'ď' + 'èéêëēęě' + 'ìíîïī' + 'ñńň' + 'òóôõöōő' + 'ř' + 'śšş' + 'ť' + 'ùúûüūůű' + 'ýÿ' + 'źżž';
const FALLBACK_TO = 'aaaaaaaaa' + 'ccc' + 'd' + 'eeeeeee' + 'iiiii' + 'nnn' + 'ooooooo' + 'r' + 'sss' + 't' + 'uuuuuuu' + 'yy' + 'zzz';
const FALLBACK_MAP = new Map<string, string>();
for (let i = 0; i < FALLBACK_FROM.length; i++) FALLBACK_MAP.set(FALLBACK_FROM[i], FALLBACK_TO[i]);

export type NfdFn = (ch: string) => string;

function detectNfd(): NfdFn | null {
  try {
    if (typeof ''.normalize !== 'function') return null;
    // A runtime with a stub `normalize` that does not decompose is as good as none.
    if ('é'.normalize('NFD').length !== 2) return null;
    return (ch) => ch.normalize('NFD');
  } catch {
    return null;
  }
}

/** Exported for tests: `nfd = null` is the no-ICU path. */
export function createNormalizer(nfd: NfdFn | null): (text: string) => string {
  let decompose = nfd;
  const foldOne = (ch: string): string => {
    if (decompose) {
      try {
        return decompose(ch).replace(COMBINING_MARKS, '');
      } catch {
        decompose = null;
      }
    }
    return FALLBACK_MAP.get(ch) ?? ch;
  };
  return (text: string) => {
    let out = '';
    for (const ch of text.toLowerCase()) {
      if (KEEP.has(ch)) {
        out += ch;
      } else if (ch === 'ł') {
        out += 'l';
      } else if (ch === 'ё') {
        out += 'е';
      } else {
        out += foldOne(ch);
      }
    }
    return out;
  };
}

export const normalizeForSearch = createNormalizer(detectNfd());
