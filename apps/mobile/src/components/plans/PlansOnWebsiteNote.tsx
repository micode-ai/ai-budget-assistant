import React, { useEffect } from 'react';
import { AppState, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

/**
 * Says in words where a plan is changed, for the native app (ABA-1123). Keep it plain text: a
 * link, a button or a "copy address" action here would lead to a payment page, which Google Play
 * does not allow. Coming back to the app re-reads the plan, so a purchase on the website shows up.
 */
export function PlansOnWebsiteNote({ style }: { style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const { loadSubscription, loadUsage } = useSubscriptionStore.getState();
      void loadSubscription();
      void loadUsage();
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={[styles.note, style]}>
      <Ionicons name="information-circle-outline" size={20} color={theme.colors.textSecondary} />
      <Text style={styles.text}>{t('subscription.onWebsite')}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  note: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: 10,
    padding: 16,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
  },
  text: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.textPrimary,
  },
});
