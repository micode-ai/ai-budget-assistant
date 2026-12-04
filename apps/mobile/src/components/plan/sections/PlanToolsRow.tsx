import React from 'react';
import { Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { featureHref, featureTitleKey, type FeatureEntry } from '@/features/catalog/featureRegistry';
import { useTheme, useStyles, type Theme } from '@/theme';

/**
 * The planning tools as links (scenario simulator, spending calendar, …): every visible `plan`
 * registry entry that is not a section, with the catalog's own icon and title.
 */
export function PlanToolsRow({
  tools,
  currentAccountId,
  style,
}: {
  tools: FeatureEntry[];
  currentAccountId: string | null;
  /** Extra card style, layered over the default (the desktop board's bordered card). */
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  if (tools.length === 0) return null;
  return (
    <View style={[styles.card, style]}>
      <Text style={styles.title} accessibilityRole="header">
        {t('plan.sections.tools')}
      </Text>
      <View style={styles.chips}>
        {tools.map((tool) => {
          const href = featureHref(tool, currentAccountId);
          if (!href) return null;
          return (
            <TouchableOpacity
              key={tool.id}
              style={styles.chip}
              onPress={() => router.push(href as never)}
              activeOpacity={0.7}
              accessibilityRole="link"
            >
              <Ionicons
                name={tool.icon as keyof typeof Ionicons.glyphMap}
                size={16}
                color={theme.colors.primary}
              />
              <Text style={styles.chipText} numberOfLines={1}>
                {t(featureTitleKey(tool.id))}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    gap: theme.spacing[3],
  },
  title: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primaryLight,
  },
  chipText: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
});
