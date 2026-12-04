/**
 * The settings groups, declared once. The desktop registry (`settingsRegistry.ts`) puts a `group`
 * on every entry and the phone hub takes its group order from the same list, so the two surfaces
 * cannot drift into different groupings.
 */
export const SETTINGS_GROUPS = ['tools', 'account', 'personalise', 'capture', 'data', 'help', 'share', 'admin'] as const;

export type SettingsGroupKey = (typeof SETTINGS_GROUPS)[number];

/** The i18n key of each group's header. */
export const SETTINGS_GROUP_LABEL_KEYS: Record<SettingsGroupKey, string> = {
  tools: 'settingsGroups.tools',
  account: 'settingsGroups.account',
  personalise: 'settingsGroups.personalise',
  capture: 'settingsGroups.capture',
  data: 'settingsGroups.data',
  help: 'settingsGroups.help',
  share: 'settingsGroups.share',
  admin: 'settingsGroups.admin',
};

/**
 * Buckets items by group, in `SETTINGS_GROUPS` order. Items keep their input order within a group
 * and a group with no items is omitted.
 */
export function groupInOrder<T extends { group: SettingsGroupKey }>(
  items: readonly T[],
): { group: SettingsGroupKey; items: T[] }[] {
  return SETTINGS_GROUPS.map((group) => ({ group, items: items.filter((item) => item.group === group) })).filter(
    (bucket) => bucket.items.length > 0,
  );
}
