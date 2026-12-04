/**
 * Pure builders behind the "All features" screen (`useFeatureCatalog`). No store or React import
 * here, so every decision that can be silently wrong — group order, which tile is hidden, which
 * status a tile carries — is testable without rendering (CI renders no components).
 */
import {
  FEATURE_GROUPS,
  featureDescriptionKey,
  featureHref,
  featureKeywordsKey,
  featureTitleKey,
  type FeatureEntry,
  type FeatureGroup,
  type UsageProbe,
} from './featureRegistry';
import { resolveFeatureStatus, type FeatureStatus } from './featureStatus';
import { settingsKeywordsKey, type CatalogSearchInput, type SettingsSearchItem } from './catalogSearch';
import { PHONE_HUB_ROWS, type PhoneHubRow } from '../settings/settingsHubRows';
import type { SettingsEntry, SettingsEntryKey } from '../settings/settingsRegistry';

export interface CatalogTile {
  entry: FeatureEntry;
  /** Resolved through `featureHref`; a tile whose href cannot be resolved is not built. */
  href: string;
  status: FeatureStatus;
}

export interface CatalogSection {
  group: FeatureGroup;
  items: CatalogTile[];
}

type Translate = (key: string) => string;

/**
 * What a screen reader announces for a tile: title, description, status, then the New / Pro
 * badges when present — the same words the tile shows, never a number.
 */
export function tileAccessibilityLabel(tile: CatalogTile, t: Translate): string {
  const parts = [
    t(featureTitleKey(tile.entry.id)),
    t(featureDescriptionKey(tile.entry.id)),
    t(tile.status.used ? 'featureCatalog.status.used' : 'featureCatalog.status.notTried'),
  ];
  if (tile.status.isNew) parts.push(t('featureCatalog.badge.new'));
  if (tile.status.isPro) parts.push(t('featureCatalog.badge.pro'));
  return parts.join(', ');
}

export interface CatalogSectionsInput {
  /** Already filtered by `visibleFeatures`, in registry order. */
  visible: readonly FeatureEntry[];
  /** `featureVisitStore.visited` — only the presence of an id is read. */
  visited: Record<string, string>;
  probes: Partial<Record<UsageProbe, boolean>>;
  isFreeTier: boolean;
  today: Date;
  currentAccountId: string | null;
}

export function buildCatalogSections(input: CatalogSectionsInput): CatalogSection[] {
  const byGroup = new Map<FeatureGroup, CatalogTile[]>();
  for (const entry of input.visible) {
    const href = featureHref(entry, input.currentAccountId);
    if (!href) continue;
    const status = resolveFeatureStatus(entry, {
      visited: entry.id in input.visited,
      probeHit: entry.usedWhen ? input.probes[entry.usedWhen] === true : false,
      isFreeTier: input.isFreeTier,
      today: input.today,
    });
    const list = byGroup.get(entry.group) ?? [];
    list.push({ entry, href, status });
    byGroup.set(entry.group, list);
  }
  return FEATURE_GROUPS.filter((g) => (byGroup.get(g)?.length ?? 0) > 0).map((group) => ({
    group,
    items: byGroup.get(group) ?? [],
  }));
}

/** Localized feature strings for `searchCatalog`; an entry with no resolvable href is left out. */
export function buildFeatureSearchItems(
  visible: readonly FeatureEntry[],
  t: Translate,
  currentAccountId: string | null
): CatalogSearchInput['features'] {
  return visible
    .filter((entry) => featureHref(entry, currentAccountId) !== null)
    .map((entry) => ({
      entry,
      title: t(featureTitleKey(entry.id)),
      description: t(featureDescriptionKey(entry.id)),
      keywords: t(featureKeywordsKey(entry.id)),
    }));
}

/** The phone settings hub rows as search items (label, description, per-row keywords). */
export function buildSettingsSearchItems(rows: readonly PhoneHubRow[], t: Translate): SettingsSearchItem[] {
  return rows.map((row) => ({
    key: row.key,
    label: t(row.labelKey),
    description: t(row.descriptionKey),
    keywords: t(settingsKeywordsKey(row.key)),
    route: row.route,
  }));
}

/**
 * Descriptions for the desktop rows the phone hub does not carry: the Data group's panes, which on
 * the phone sit inside the reference-data sub-hub (`app/settings/reference.tsx` uses the same keys).
 */
const DESKTOP_ONLY_DESCRIPTION_KEYS: Partial<Record<SettingsEntryKey, string>> = {
  categories: 'settingsNav.categoriesDesc',
  merchants: 'settingsNav.merchantsDesc',
  products: 'settingsNav.productsDesc',
  tags: 'settingsNav.tagsDesc',
  projects: 'settingsNav.projectsDesc',
  children: 'children.settingsDesc',
  vehicles: 'vehicles.settingsDesc',
  pets: 'pets.settingsDesc',
};

/** The i18n key of a desktop settings row's one-line description, or `undefined` if it has none. */
export function desktopSettingsDescriptionKey(key: SettingsEntryKey): string | undefined {
  return PHONE_HUB_ROWS.find((row) => row.key === key)?.descriptionKey ?? DESKTOP_ONLY_DESCRIPTION_KEYS[key];
}

/**
 * The desktop settings registry (`settingsRegistry.ts`) as search items: desktop has no
 * reference-data hub, so its panes are searched one by one. Pass the rows this user may see
 * (`visibleSettingsEntries`). The admin row is left out: it has no keywords or description, and
 * it already sits in the settings pane for the one user who has it.
 */
export function buildDesktopSettingsSearchItems(entries: readonly SettingsEntry[], t: Translate): SettingsSearchItem[] {
  return entries
    .filter((entry) => !entry.adminOnly)
    .map((entry) => {
      const descriptionKey = desktopSettingsDescriptionKey(entry.key);
      return {
        key: entry.key,
        label: t(entry.labelKey),
        description: descriptionKey ? t(descriptionKey) : '',
        keywords: t(settingsKeywordsKey(entry.key)),
        route: entry.route,
      };
    });
}
