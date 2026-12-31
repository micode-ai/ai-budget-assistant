import * as fs from 'fs';
import * as path from 'path';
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
import { FIRST_WEEK_STEPS } from '../firstWeekSteps';

const locales = { en, de, es, fr, pl, ru, ua, be, nl, pt, br } as Record<string, unknown>;

function lookup(obj: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

const KEYS = [...FIRST_WEEK_STEPS.map((s) => s.labelKey), 'firstWeek.title', 'firstWeek.allSet', 'firstWeek.dismiss', 'firstWeek.partner'];
const mobileRoot = path.resolve(__dirname, '../../../..');

describe('first-week copy', () => {
  for (const [name, loc] of Object.entries(locales)) {
    it(`${name} has every key, as a digit-free string`, () => {
      for (const key of KEYS) {
        const v = lookup(loc, key);
        expect(typeof v).toBe('string');
        expect((v as string).length).toBeGreaterThan(0);
        expect(v as string).not.toMatch(/\d/);
      }
    });
  }

  it('every step route resolves to a file under app/', () => {
    for (const step of FIRST_WEEK_STEPS) {
      const base = path.join(mobileRoot, 'app', step.route.split('?')[0]);
      expect(fs.existsSync(`${base}.tsx`) || fs.existsSync(path.join(base, 'index.tsx'))).toBe(true);
    }
  });
});
