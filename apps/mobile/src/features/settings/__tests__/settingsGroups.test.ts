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
import { SETTINGS_GROUPS, SETTINGS_GROUP_LABEL_KEYS, groupInOrder, type SettingsGroupKey } from '../settingsGroups';

const LOCALES = { en, de, es, fr, pl, ru, ua, be, nl, pt, br } as const;

function resolve(locale: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>(
    (node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined),
    locale,
  );
}

describe('groupInOrder', () => {
  it('returns groups in SETTINGS_GROUPS order for shuffled input', () => {
    const items = [{ group: 'share' }, { group: 'data' }, { group: 'tools' }, { group: 'account' }] as { group: SettingsGroupKey }[];
    expect(groupInOrder(items).map((g) => g.group)).toEqual(['tools', 'account', 'data', 'share']);
  });

  it('keeps item order within a group', () => {
    const items = [
      { group: 'data' as const, id: 2 },
      { group: 'tools' as const, id: 9 },
      { group: 'data' as const, id: 1 },
    ];
    expect(groupInOrder(items).find((g) => g.group === 'data')?.items.map((i) => i.id)).toEqual([2, 1]);
  });

  it('omits a group with no items', () => {
    expect(groupInOrder([{ group: 'share' as const }, { group: 'tools' as const }]).map((g) => g.group)).toEqual(['tools', 'share']);
    expect(groupInOrder([])).toEqual([]);
  });
});

describe('SETTINGS_GROUP_LABEL_KEYS', () => {
  it('has a label key for every group, resolving to a string in every locale', () => {
    expect(Object.keys(SETTINGS_GROUP_LABEL_KEYS).sort()).toEqual([...SETTINGS_GROUPS].sort());
    for (const [code, locale] of Object.entries(LOCALES)) {
      for (const key of Object.values(SETTINGS_GROUP_LABEL_KEYS)) {
        expect([code, key, typeof resolve(locale, key)]).toEqual([code, key, 'string']);
      }
    }
  });
});
