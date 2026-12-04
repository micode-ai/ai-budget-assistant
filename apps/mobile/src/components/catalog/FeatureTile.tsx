import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { featureDescriptionKey, featureTitleKey } from '@/features/catalog/featureRegistry';
import { tileAccessibilityLabel, type CatalogTile } from '@/features/catalog/catalogModel';

interface FeatureTileProps {
  tile: CatalogTile;
  onPress: (href: string) => void;
}

/**
 * One feature in the catalog: icon, title, one-line description and its status in WORDS — "You use
 * this" or "Not tried yet", plus "New" / "Pro" when they apply. Never a number (product rule:
 * nothing derived from the user's behaviour is shown as a count).
 */
export function FeatureTile({ tile, onPress }: FeatureTileProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { entry, href, status } = tile;
  const title = t(featureTitleKey(entry.id));

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress(href)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={tileAccessibilityLabel(tile, t)}
    >
      <View style={styles.iconWrap}>
        <Ionicons
          name={entry.icon as keyof typeof Ionicons.glyphMap}
          size={20}
          color={theme.colors.primary}
        />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.description} numberOfLines={1}>
          {t(featureDescriptionKey(entry.id))}
        </Text>
        <View style={styles.chips}>
          {status.used ? (
            <Text style={[styles.chip, styles.chipUsed]}>{t('featureCatalog.status.used')}</Text>
          ) : (
            <Text style={[styles.chip, styles.chipNotTried]}>{t('featureCatalog.status.notTried')}</Text>
          )}
          {status.isNew && <Text style={[styles.chip, styles.chipNew]}>{t('featureCatalog.badge.new')}</Text>}
          {status.isPro && <Text style={[styles.chip, styles.chipPro]}>{t('featureCatalog.badge.pro')}</Text>}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
    </TouchableOpacity>
  );
}

// Chip pairs are the contrast-tested ones (`theme/__tests__/contrast.test.ts`): success on
// successLight, warning on warningLight, primary on primaryLight, textSecondary on surface.
const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  body: {
    flex: 1,
  },
  title: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  description: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[1.5],
    marginTop: theme.spacing[1.5],
  },
  chip: {
    ...theme.textStyles.caption,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
    overflow: 'hidden' as const,
  },
  chipUsed: {
    color: theme.colors.success,
    backgroundColor: theme.colors.successLight,
  },
  chipNotTried: {
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipNew: {
    color: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  chipPro: {
    color: theme.colors.warning,
    backgroundColor: theme.colors.warningLight,
  },
});
