import React, { useCallback, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { KeyboardAwareScreen } from '@/components/KeyboardAwareScreen';
import { useFeatureCatalog } from '@/features/catalog/useFeatureCatalog';
import { featureGroupKey } from '@/features/catalog/featureRegistry';
import type { SettingsSearchItem } from '@/features/catalog/catalogSearch';
import { chatPrefillHref } from '@/features/chat/chatPrefill';
import { shareApp } from '@/features/share/shareApp';
import { FeatureTile } from './FeatureTile';
import { CatalogSearchResults } from './CatalogSearchResults';

export interface FeatureCatalogViewProps {
  /** `/features?focus=1` (the header search icon): focus the field and raise the keyboard. */
  autoFocus?: boolean;
}

/**
 * "All features" on the phone: a search field on top; an empty query shows every feature the
 * user may open, grouped by job; a query shows Features / Settings / Help hits and the
 * ask-the-assistant footer. The header (title + back) is the stack's, registered in
 * `app/_layout.tsx`. Rendered by `FeatureCatalogView` (native) and by `FeatureCatalogView.web.tsx`
 * below 1024; the desktop layout is `desktop/FeatureCatalogDesktop.tsx`.
 */
export function FeatureCatalogMobile({ autoFocus = false }: FeatureCatalogViewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const catalog = useFeatureCatalog({ query });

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
    <View style={styles.container}>
      <View style={styles.searchWrap}>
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
            returnKeyType="search"
            accessibilityLabel={t('featureCatalog.searchPlaceholder')}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel={t('help.clearSearch')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <KeyboardAwareScreen
        contentContainerStyle={[styles.content, { paddingBottom: theme.spacing[10] + insets.bottom }]}
      >
        {catalog.isSearching ? (
          <CatalogSearchResults
            query={query}
            featureResults={catalog.featureResults}
            results={catalog.results}
            hasResults={catalog.hasResults}
            onOpenRoute={openRoute}
            onOpenSetting={openSetting}
            onAsk={ask}
          />
        ) : (
          catalog.sections.map(({ group, items }) => (
            <View key={group} style={styles.group}>
              <Text style={styles.groupHeader} numberOfLines={1} accessibilityRole="header">
                {t(featureGroupKey(group))}
              </Text>
              <View style={styles.card}>
                {items.map((tile, i) => (
                  <View key={tile.entry.id} style={i > 0 ? styles.divided : undefined}>
                    <FeatureTile tile={tile} onPress={openRoute} />
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </KeyboardAwareScreen>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  searchWrap: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    paddingBottom: theme.spacing[2],
  },
  searchBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    height: 44,
    gap: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  content: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[2],
  },
  group: {
    marginBottom: theme.spacing[5],
  },
  groupHeader: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
    marginLeft: theme.spacing[1],
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden' as const,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
});
