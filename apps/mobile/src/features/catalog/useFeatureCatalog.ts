import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useHelpContent } from '@/help/useHelpContent';
import { visiblePhoneHubRows } from '@/features/settings/settingsHubRows';
import type { UsageProbe } from './featureRegistry';
import { useFeatureContext, useFeatureUsage } from './useFeatureContext';
import { searchCatalog, type SettingsSearchItem } from './catalogSearch';
import {
  buildCatalogSections,
  buildFeatureSearchItems,
  buildSettingsSearchItems,
  type CatalogTile,
} from './catalogModel';

export interface UseFeatureCatalogOptions {
  query: string;
  /**
   * Settings source for the search. Defaults to the phone settings hub rows; the desktop layout
   * passes its own (the settings registry), because desktop has no Reference-data hub.
   */
  settings?: SettingsSearchItem[];
}

/**
 * Everything the "All features" screen and the search draw: the visible tiles grouped with their
 * statuses, and the search results for `query`. Shared by the phone and desktop layouts.
 */
export function useFeatureCatalog({ query, settings }: UseFeatureCatalogOptions) {
  const { t, i18n } = useTranslation();

  const { ctx, visible, isFreeTier, currentAccountId, visited } = useFeatureContext();
  const { inboundMail, publicApi } = ctx.flags;
  const neededProbes = useMemo(
    () => [...new Set(visible.map((e) => e.usedWhen).filter((p): p is UsageProbe => !!p))],
    [visible]
  );
  const probes = useFeatureUsage(neededProbes, currentAccountId);

  // Computed once per mount: the "New" window moving at midnight while the screen is open is noise.
  const [today] = useState(() => new Date());

  const sections = useMemo(
    () => buildCatalogSections({ visible, visited, probes, isFreeTier, today, currentAccountId }),
    [visible, visited, probes, isFreeTier, today, currentAccountId]
  );

  // Search sources. Strings are re-read when the language changes.
  const featureItems = useMemo(
    () => buildFeatureSearchItems(visible, t, currentAccountId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, currentAccountId, t, i18n.language]
  );
  const phoneSettings = useMemo(
    () => buildSettingsSearchItems(visiblePhoneHubRows({ inboundMail, publicApi }), t),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inboundMail, publicApi, t, i18n.language]
  );
  const settingsItems = settings ?? phoneSettings;

  const { sections: helpSections } = useHelpContent(i18n.language);
  const helpArticles = useMemo(() => (helpSections ?? []).filter((s) => s.id !== '00-index'), [helpSections]);

  const results = useMemo(
    () => searchCatalog({ query, features: featureItems, settings: settingsItems, help: helpArticles }),
    [query, featureItems, settingsItems, helpArticles]
  );

  // Search hits as tiles (href + status), looked up from the sections so both views agree.
  const featureResults = useMemo(() => {
    const byId = new Map(sections.flatMap((sec) => sec.items).map((tile) => [tile.entry.id, tile]));
    return results.features.map((e) => byId.get(e.id)).filter((tile): tile is CatalogTile => !!tile);
  }, [sections, results.features]);

  return {
    sections,
    results,
    featureResults,
    isSearching: query.trim() !== '',
    hasResults: featureResults.length + results.settings.length + results.help.length > 0,
  };
}

export type UseFeatureCatalogReturn = ReturnType<typeof useFeatureCatalog>;
