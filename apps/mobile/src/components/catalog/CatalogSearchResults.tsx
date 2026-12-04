import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import type { CatalogTile } from '@/features/catalog/catalogModel';
import type { CatalogSearchResult, SettingsSearchItem } from '@/features/catalog/catalogSearch';
import { FeatureTile } from './FeatureTile';

interface CatalogSearchResultsProps {
  query: string;
  featureResults: CatalogTile[];
  results: CatalogSearchResult;
  hasResults: boolean;
  onOpenRoute: (route: string) => void;
  onOpenSetting: (item: SettingsSearchItem) => void;
  onAsk: (query: string) => void;
}

/**
 * Search results: Features / Settings / Help, each section only when it has hits, then the
 * "Ask the assistant" footer — always shown for a non-empty query, so a miss is never a dead end.
 */
export function CatalogSearchResults({
  query,
  featureResults,
  results,
  hasResults,
  onOpenRoute,
  onOpenSetting,
  onAsk,
}: CatalogSearchResultsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const trimmed = query.trim();

  return (
    <View>
      {!hasResults && <EmptyState icon="search-outline" title={t('featureCatalog.empty')} style={styles.empty} />}

      {featureResults.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader} accessibilityRole="header">
            {t('featureCatalog.results.features')}
          </Text>
          <View style={styles.card}>
            {featureResults.map((tile, i) => (
              <View key={tile.entry.id} style={i > 0 ? styles.divided : undefined}>
                <FeatureTile tile={tile} onPress={onOpenRoute} />
              </View>
            ))}
          </View>
        </View>
      )}

      {results.settings.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader} accessibilityRole="header">
            {t('featureCatalog.results.settings')}
          </Text>
          <View style={styles.card}>
            {results.settings.map((item, i) => (
              <TouchableOpacity
                key={item.key}
                style={[styles.row, i > 0 && styles.divided]}
                onPress={() => onOpenSetting(item)}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <Ionicons name="settings-outline" size={20} color={theme.colors.primary} />
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text style={styles.rowDescription} numberOfLines={1}>
                    {item.description}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {results.help.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader} accessibilityRole="header">
            {t('featureCatalog.results.help')}
          </Text>
          <View style={styles.card}>
            {results.help.map(({ section, tier, snippet }, i) => (
              <TouchableOpacity
                key={section.id}
                style={[styles.row, i > 0 && styles.divided]}
                onPress={() => onOpenRoute(`/help/${section.id}`)}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <Ionicons name="help-circle-outline" size={20} color={theme.colors.primary} />
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {section.title}
                  </Text>
                  <Text style={styles.rowDescription} numberOfLines={2}>
                    {tier === 'body' && snippet ? snippet : section.description}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {trimmed !== '' && (
        <Button
          label={t('featureCatalog.askAssistant', { query: trimmed })}
          icon="chatbubbles-outline"
          variant="secondary"
          onPress={() => onAsk(trimmed)}
          style={styles.ask}
        />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  empty: {
    paddingVertical: theme.spacing[6],
  },
  section: {
    marginBottom: theme.spacing[4],
  },
  sectionHeader: {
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
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  rowDescription: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  ask: {
    marginTop: theme.spacing[2],
  },
});
