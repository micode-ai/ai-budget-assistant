import en from '@/i18n/locales/en';
import de from '@/i18n/locales/de';
import es from '@/i18n/locales/es';
import fr from '@/i18n/locales/fr';
import nl from '@/i18n/locales/nl';
import pl from '@/i18n/locales/pl';
import ru from '@/i18n/locales/ru';
import ua from '@/i18n/locales/ua';
import be from '@/i18n/locales/be';
import pt from '@/i18n/locales/pt';
import br from '@/i18n/locales/br';
import { SETTINGS_ENTRIES } from '../settingsRegistry';
import { groupInOrder } from '../settingsGroups';
import { PHONE_HUB_ROWS, visiblePhoneHubRows } from '../settingsHubRows';

const LOCALES = { en, de, es, fr, pl, ru, ua, be, nl, pt, br } as const;

function lookup(locale: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>(
    (node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined),
    locale,
  );
}

describe('settingsHubRows', () => {
  it('draws the spec groups in order, with no admin group', () => {
    const drawn = groupInOrder(PHONE_HUB_ROWS).map((g) => [g.group, g.items.map((r) => r.key)]);
    expect(drawn).toEqual([
      ['tools', ['wallet', 'subscriptions', 'shoppingList', 'purchaseRequests', 'groups']],
      ['account', ['profile', 'accounts', 'subscription', 'security']],
      ['personalise', ['appearance', 'widgets', 'notifications', 'ai']],
      ['capture', ['import', 'bots', 'emailReceipts', 'connectedApps']],
      ['data', ['referenceData', 'data', 'developers']],
      ['help', ['help', 'support', 'whatsNew', 'about']],
      ['share', ['referral', 'shareApp']],
    ]);
  });

  it('agrees with the registry on group, route and feature gate', () => {
    for (const row of PHONE_HUB_ROWS) {
      const entry = SETTINGS_ENTRIES.find((e) => e.key === row.key);
      if (!entry) continue;
      expect(row.group).toBe(entry.group);
      expect(row.requiresFeature).toBe(entry.requiresFeature);
      expect(row.route).toBe(entry.route);
      expect(row.action).toBe(entry.action);
    }
  });

  it('hides feature-gated rows until their feature is on', () => {
    const gated = ['emailReceipts', 'connectedApps', 'developers'];
    const off = visiblePhoneHubRows({}).map((r) => r.key);
    for (const k of gated) expect(off).not.toContain(k);
    const on = visiblePhoneHubRows({ inboundMail: true, publicApi: true }).map((r) => r.key);
    for (const k of gated) expect(on).toContain(k);
  });

  it('labels every row with keys that exist in every locale', () => {
    for (const [code, locale] of Object.entries(LOCALES)) {
      for (const row of PHONE_HUB_ROWS) {
        expect([code, row.labelKey, typeof lookup(locale, row.labelKey)]).toEqual([code, row.labelKey, 'string']);
        expect([code, row.descriptionKey, typeof lookup(locale, row.descriptionKey)]).toEqual([code, row.descriptionKey, 'string']);
      }
    }
  });

  // The phone reaches the reference entries through the single `referenceData` sub-hub row, and
  // has its own admin card outside the grouped list; every other registry entry needs a row.
  it('has a phone row for every registry entry except the documented exceptions', () => {
    const viaReferenceData = ['categories', 'merchants', 'products', 'tags', 'projects', 'children', 'vehicles', 'pets'];
    const phoneHasOwnAdminCard = ['admin'];
    const skipped = new Set<string>([...viaReferenceData, ...phoneHasOwnAdminCard]);
    const rowKeys = new Set<string>(PHONE_HUB_ROWS.map((r) => r.key));
    const missing = SETTINGS_ENTRIES.map((e) => e.key as string).filter((k) => !skipped.has(k) && !rowKeys.has(k));
    expect(missing).toEqual([]);
  });
});
