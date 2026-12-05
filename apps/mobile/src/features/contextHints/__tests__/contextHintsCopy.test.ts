import en from '../../../i18n/locales/en';
import de from '../../../i18n/locales/de';
import es from '../../../i18n/locales/es';
import fr from '../../../i18n/locales/fr';
import pl from '../../../i18n/locales/pl';
import ru from '../../../i18n/locales/ru';
import ua from '../../../i18n/locales/ua';
import be from '../../../i18n/locales/be';
import nl from '../../../i18n/locales/nl';
import pt from '../../../i18n/locales/pt';
import br from '../../../i18n/locales/br';

const locales = { en, de, es, fr, pl, ru, ua, be, nl, pt, br } as Record<string, unknown>;

/** Every string leaf under `node`, with its dotted path. */
function leaves(node: unknown, prefix: string): [string, string][] {
  if (typeof node === 'string') return [[prefix, node]];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => leaves(v, `${prefix}.${k}`));
}

const enKeys = leaves((en as Record<string, unknown>).contextHints, 'contextHints').map(([k]) => k).sort();

describe('context-hint copy', () => {
  it('en defines the namespace', () => {
    expect(enKeys).toContain('contextHints.dismiss');
  });

  for (const [name, loc] of Object.entries(locales)) {
    it(`contextHints.* has no digits in any locale (${name})`, () => {
      const l = leaves((loc as Record<string, unknown>).contextHints, 'contextHints');
      expect(l.map(([k]) => k).sort()).toEqual(enKeys);
      for (const [, v] of l) {
        expect(v.length).toBeGreaterThan(0);
        expect(v).not.toMatch(/\d/);
      }
    });
  }
});
