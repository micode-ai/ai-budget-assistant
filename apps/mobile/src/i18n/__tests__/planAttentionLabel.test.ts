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

// The Plan purchase-requests header dot's screen-reader label (PlanSectionCard -> PlanSection).
// Words only: the dot replaces a count badge, and Plan never shows a count there.
describe.each(Object.entries({ en, de, es, fr, pl, ru, ua, be, nl, pt, br }))(
  'plan.purchaseRequests.attention in %s',
  (_name, locale) => {
    it('is a non-empty, digit-free string', () => {
      const v = (locale as unknown as { plan: { purchaseRequests: Record<string, unknown> } }).plan.purchaseRequests.attention;
      expect(typeof v).toBe('string');
      expect((v as string).trim()).not.toBe('');
      expect(v as string).not.toMatch(/\d|\{\{/);
    });
  },
);
