import fs from 'fs';
import path from 'path';
import { ACCOUNT_MENU_WALLET_ROW } from '../accountMenu.constants';
import { FEATURE_REGISTRY } from '@/features/catalog/featureRegistry';
import { visibleFeatures, type FeatureContext } from '@/features/catalog/featureConditions';
import { buildPlan, PLAN_SECTION_OF } from '@/features/plan/planSections';
import en from '@/i18n/locales/en';
import de from '@/i18n/locales/de';
import es from '@/i18n/locales/es';
import fr from '@/i18n/locales/fr';
import pl from '@/i18n/locales/pl';
import ru from '@/i18n/locales/ru';
import ua from '@/i18n/locales/ua';
import be from '@/i18n/locales/be';
import nl from '@/i18n/locales/nl';
import pt from '@/i18n/locales/pt';
import br from '@/i18n/locales/br';

/**
 * The tools left Settings, so each now has exactly one permanent door. Nothing else stops one of
 * them from vanishing (the old ENTRY_POINT_ONLY_ROUTES test went with the Settings group):
 * - the Wallet row in the account menu (`AccountSwitcher`), for every role and account type;
 * - the Shopping list and Groups sections on the Plan tab, which exist only while their catalog
 *   entries are visible to everyone and mapped by `PLAN_SECTION_OF`.
 */

const LOCALES = { en, de, es, fr, pl, ru, ua, be, nl, pt, br };

function lookup(locale: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], locale);
}

describe('account menu Wallet row', () => {
  // Catches: the row pointing anywhere but the wallet screen.
  it('opens the wallet screen', () => {
    expect(ACCOUNT_MENU_WALLET_ROW.route).toBe('/wallet');
  });

  // Catches: the row dropped from the switcher, or re-hardcoded so this guard no longer sees it.
  it('is rendered by AccountSwitcher from the shared constant, with no role gate on the row', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'AccountSwitcher.tsx'), 'utf8');
    expect(source).toContain('router.push(ACCOUNT_MENU_WALLET_ROW.route)');
    expect(source).toContain('t(ACCOUNT_MENU_WALLET_ROW.labelKey)');
    const rowStart = source.indexOf('style={styles.walletRow}');
    expect(rowStart).toBeGreaterThan(-1);
    // The 200 characters before the row's opening tag hold no canEdit/role/type condition.
    expect(source.slice(Math.max(0, rowStart - 200), rowStart)).not.toMatch(/canEdit|accountRole|role\b|\.type\s*[!=]==/);
  });

  // Catches: the menu and the wallet screen header naming the wallet differently (de once said "Wallet").
  it.each(Object.entries(LOCALES))('label is the wallet screen title in %s', (_name, locale) => {
    const label = lookup(locale, ACCOUNT_MENU_WALLET_ROW.labelKey);
    expect(ACCOUNT_MENU_WALLET_ROW.labelKey).toBe('wallet.title');
    expect(typeof label).toBe('string');
    expect((label as string).trim()).not.toBe('');
  });

  it('reads "Geldbörse" in German, as the screen does', () => {
    expect(lookup(de, ACCOUNT_MENU_WALLET_ROW.labelKey)).toBe('Geldbörse');
  });
});

describe('Plan sections that are the only door', () => {
  const DOORS = { 'shopping-list': 'shopping', 'shared-groups': 'groups' } as const;

  // Catches: a `when` condition or a tier added to the entry, which would silently remove the section.
  it.each(Object.keys(DOORS))('%s has no when/tier gate', (id) => {
    const entry = FEATURE_REGISTRY.find((e) => e.id === id);
    expect(entry).toBeDefined();
    expect(entry?.when ?? []).toEqual([]);
    expect(entry?.tier).toBeUndefined();
  });

  it.each(Object.entries(DOORS))('%s is mapped to the %s section', (id, section) => {
    expect(PLAN_SECTION_OF[id]).toBe(section);
  });

  // Catches: the most restricted context (viewer, personal, one account, web, no flags) losing a door.
  it('Plan shows both sections even in the most restricted context', () => {
    const ctx: FeatureContext = { canEdit: false, accountType: 'personal', accountCount: 1, platform: 'web', flags: {} };
    const { sections } = buildPlan(visibleFeatures(ctx));
    expect(sections).toEqual(expect.arrayContaining(['shopping', 'groups']));
  });
});
