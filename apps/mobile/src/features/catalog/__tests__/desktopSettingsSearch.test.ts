import en from '../../../i18n/locales/en';
import { SETTINGS_ENTRIES, visibleSettingsEntries } from '../../settings/settingsRegistry';
import { buildDesktopSettingsSearchItems, desktopSettingsDescriptionKey } from '../catalogModel';
import { settingsKeywordsKey } from '../catalogSearch';

function lookup(key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en);
}

describe('desktop settings search items (command palette)', () => {
  const searchable = SETTINGS_ENTRIES.filter((e) => !e.adminOnly);

  it.each(searchable.map((e) => [e.key]))('%s has a real description and keywords in en', (key) => {
    const descriptionKey = desktopSettingsDescriptionKey(key as never);
    expect(descriptionKey).toBeDefined();
    expect(typeof lookup(descriptionKey!)).toBe('string');
    expect(String(lookup(settingsKeywordsKey(key as string))).trim()).not.toBe('');
  });

  it('turns every visible non-admin row into an item with its route, and leaves the admin row out', () => {
    const t = (k: string) => `T:${k}`;
    const items = buildDesktopSettingsSearchItems(
      visibleSettingsEntries(true, { inboundMail: true, publicApi: true }),
      t
    );
    expect(items.map((i) => i.key)).toEqual(searchable.map((e) => e.key));
    expect(items.find((i) => i.key === 'categories')).toEqual({
      key: 'categories',
      label: 'T:settingsNav.categories',
      description: 'T:settingsNav.categoriesDesc',
      keywords: 'T:settingsKeywords.categories',
      route: '/settings/categories',
    });
  });
});
