import React, { useCallback, useState } from 'react';
import { ScrollView, View, Text, TextInput, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { CONTENT_MAX_WIDTH } from '@/components/webLayout.constants';
import { SETTINGS_FORM_MAX_WIDTH } from '@/features/settings/settingsRegistry';
import { useFeatureCatalog } from '@/features/catalog/useFeatureCatalog';
import { featureGroupKey } from '@/features/catalog/featureRegistry';
import type { SettingsSearchItem } from '@/features/catalog/catalogSearch';
import { chatPrefillHref } from '@/features/chat/chatPrefill';
import { shareApp } from '@/features/share/shareApp';
import { FeatureTile } from '../FeatureTile';
import { CatalogSearchResults } from '../CatalogSearchResults';
import type { FeatureCatalogViewProps } from '../FeatureCatalogMobile';
import { useDesktopSettingsSearchItems } from './useDesktopSettingsSearchItems';

/**
 * "All features" at >= 1024: the search field on top, then the same groups as the phone with
 * their tiles in a three-column grid. A query swaps the grid for the phone's results list (same
 * component), capped at a reading width so a row's chevron stays near its label. One page scroll,
 * no shortcuts of its own — Ctrl/Cmd+K is the shell's command palette, everywhere.
 *
 * Shape: the newest sibling desktop screens (`wishlist/desktop`): a `ScrollView` painting its own
 * background, content capped at `CONTENT_MAX_WIDTH`, the title in the stack's slim page bar.
 */
export function FeatureCatalogDesktop({ autoFocus = false }: FeatureCatalogViewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [query, setQuery] = useState('');
  const settings = useDesktopSettingsSearchItems();
  const catalog = useFeatureCatalog({ query, settings });

  const openRoute = useCallback((route: string) => router.push(route as never), []);
  const openSetting = useCallback(
    (item: SettingsSearchItem) => {
      if (item.key === 'shareApp') void shareApp(t);
      else router.push(item.route as never);
    },
    [t]
  );
  const ask = useCallback((q: string) => router.push(chatPrefillHref(q) as never), []);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={theme.colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder={t('featureCatalog.searchPlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          autoFocus={autoFocus}
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel={t('featureCatalog.searchPlaceholder')}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel={t('help.clearSearch')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {catalog.isSearching ? (
        <View style={styles.results}>
          <CatalogSearchResults
            query={query}
            featureResults={catalog.featureResults}
            results={catalog.results}
            hasResults={catalog.hasResults}
            onOpenRoute={openRoute}
            onOpenSetting={openSetting}
            onAsk={ask}
          />
        </View>
      ) : (
        catalog.sections.map(({ group, items }) => (
          <View key={group} style={styles.group}>
            <Text style={styles.groupHeader} numberOfLines={1} accessibilityRole="header">
              {t(featureGroupKey(group))}
            </Text>
            <View style={styles.grid}>
              {items.map((tile) => (
                <View key={tile.entry.id} style={styles.cell}>
                  <View style={styles.card}>
                    <FeatureTile tile={tile} onPress={openRoute} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

/** Half the gap between grid cards; each cell pads by it and the grid pulls back by it. */
const CELL_GUTTER = 6;

const createStyles = (theme: Theme) => ({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  page: {
    padding: theme.spacing[6],
    gap: theme.spacing[5],
    width: '100%' as const,
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center' as const,
  },
  searchBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[3],
    height: 44,
    gap: theme.spacing[2],
    width: '100%' as const,
    maxWidth: SETTINGS_FORM_MAX_WIDTH,
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  results: { width: '100%' as const, maxWidth: SETTINGS_FORM_MAX_WIDTH },
  group: {},
  groupHeader: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
    marginLeft: theme.spacing[1],
  },
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    marginHorizontal: -CELL_GUTTER,
  },
  cell: {
    width: '33.3333%' as const,
    padding: CELL_GUTTER,
  },
  card: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden' as const,
    ...theme.shadows.sm,
  },
});
