import { PHONE_HUB_ROWS } from '../../features/settings/settingsHubRows';
import { SETTINGS_ENTRIES } from '../../features/settings/settingsRegistry';
import { settingsKeywordsKey } from '../../features/catalog/catalogSearch';
import en from '../locales/en';
import de from '../locales/de';
import es from '../locales/es';
import fr from '../locales/fr';
import pl from '../locales/pl';
import ru from '../locales/ru';
import ua from '../locales/ua';
import be from '../locales/be';
import nl from '../locales/nl';
import pt from '../locales/pt';
import br from '../locales/br';

const locales = { en, de, es, fr, pl, ru, ua, be, nl, pt, br } as Record<string, any>;
const keys = new Set<string>([
  ...PHONE_HUB_ROWS.map((r) => r.key as string),
  ...SETTINGS_ENTRIES.filter((e) => !('adminOnly' in e && e.adminOnly)).map((e) => e.key as string),
]);

describe.each(Object.entries(locales))('settingsKeywords in %s', (_n, locale) => {
  it('has a non-empty keyword list for every searchable settings key', () => {
    const missing = [...keys].filter((k) => {
      const v = locale.settingsKeywords?.[settingsKeywordsKey(k).split('.')[1]];
      return typeof v !== 'string' || v.trim() === '';
    });
    expect(missing).toEqual([]);
  });
});
