import { View, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { featureTitleKey } from '@/features/catalog/featureRegistry';
import type { ForYouSuggestion } from '@/features/forYou/useForYouSuggestion';
import { openForYou } from '@/features/forYou/openForYou';
import { useFeatureVisitStore } from '@/stores/featureVisitStore';

/**
 * The home "For you" widget: one feature the user has not tried, suggested because of something
 * they already do. Phone home and the desktop rail render the same card. Presentational: the
 * suggestion is resolved once per dashboard (`useForYouSuggestion`) and passed in through
 * `HomeWidgetContext`; with none, `renderHomeWidget` returns `null` and the card takes no slot.
 */
export function ForYouCard({ suggestion }: { suggestion: ForYouSuggestion }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { rule, entry, href, notNow } = suggestion;
  const title = t(featureTitleKey(entry.id));
  const body = t(`forYou.rules.${rule.id}.body`);
  // Opening from the card counts as opening the feature, for every rule (see `openForYou`).
  const open = () =>
    openForYou(entry.id, href, {
      markVisited: useFeatureVisitStore.getState().markVisited,
      push: (to) => router.push(to as never),
    });

  return (
    <View style={styles.card} role="region" accessibilityLabel={title}>
      <TouchableOpacity
        style={styles.main}
        activeOpacity={0.7}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${t('forYou.title')}: ${title}. ${body}`}
      >
        <View style={styles.iconWrap}>
          <Ionicons name={entry.icon as keyof typeof Ionicons.glyphMap} size={22} color={theme.colors.primary} />
        </View>
        <View style={styles.texts}>
          <Text style={styles.caption}>{t('forYou.title')}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
      </TouchableOpacity>
      <View style={styles.actions}>
        <Button label={t('forYou.tryIt')} onPress={open} size="sm" accessibilityLabel={`${t('forYou.tryIt')}: ${title}`} />
        <TouchableOpacity
          onPress={notNow}
          activeOpacity={0.7}
          hitSlop={4}
          style={styles.notNow}
          accessibilityRole="button"
          accessibilityLabel={`${t('forYou.notNow')}: ${title}`}
        >
          <Text style={styles.notNowText}>{t('forYou.notNow')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
  },
  main: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[3],
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  texts: {
    flex: 1,
    minWidth: 0,
  },
  caption: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
  },
  title: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[1],
  },
  body: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[1],
  },
  actions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[3],
  },
  notNow: {
    minHeight: 36,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing[3],
  },
  notNowText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
});
