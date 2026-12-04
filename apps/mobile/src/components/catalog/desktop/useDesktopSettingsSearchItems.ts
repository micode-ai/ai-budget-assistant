import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useInboundReceiptStore } from '@/stores/inboundReceiptStore';
import { useDeveloperAppsStore } from '@/stores/developerAppsStore';
import { visibleSettingsEntries } from '@/features/settings/settingsRegistry';
import { buildDesktopSettingsSearchItems } from '@/features/catalog/catalogModel';
import type { SettingsSearchItem } from '@/features/catalog/catalogSearch';

/**
 * The settings half of the desktop search: the desktop settings registry, gated by the same two
 * server flags as the settings shell. Passed to `useFeatureCatalog({ settings })` — desktop has
 * no reference-data hub, so the phone hub rows would point at a screen desktop never shows.
 * `useFeatureCatalog` itself runs the two flag probes these selectors read.
 */
export function useDesktopSettingsSearchItems(): SettingsSearchItem[] {
  const { t, i18n } = useTranslation();
  const inboundMail = useInboundReceiptStore((s) => s.availability === 'available');
  const publicApi = useDeveloperAppsStore((s) => s.availability === 'available');
  return useMemo(
    () => buildDesktopSettingsSearchItems(visibleSettingsEntries(false, { inboundMail, publicApi }), t),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inboundMail, publicApi, t, i18n.language]
  );
}
