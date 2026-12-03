import en from './locales/en';
import ru from './locales/ru';
import ua from './locales/ua';
import pl from './locales/pl';
import es from './locales/es';
import fr from './locales/fr';
import de from './locales/de';
import be from './locales/be';
import nl from './locales/nl';
import pt from './locales/pt';
import br from './locales/br';

/**
 * Native: every locale is in the one Hermes bundle anyway, so all are registered up
 * front and nothing is ever loaded later. The web sibling (`localeLoaders.web.ts`)
 * ships only `en` in the main bundle and loads the rest on demand.
 */
export const staticLocales: Record<string, object> = { en, ru, ua, pl, es, fr, de, be, nl, pt, br };

export async function loadLocale(_code: string): Promise<object | undefined> {
  return undefined;
}
