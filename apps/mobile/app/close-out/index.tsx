import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { CloseOutChecklist, CloseOutStepKey } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { api } from '@/services/api';
import { ALL_BUDGETS_ROUTE } from '@/features/plan/planRoutes';
import { DuplicateGroups, MissingRecurring } from '@/components/close-out/CloseOutDetails';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';

/**
 * Where a step opens when it has nothing to list: always for `uncategorized`, which has its own
 * screen, and for the others only with an API older than ABA-1037.
 */
const STEP_ROUTE: Record<CloseOutStepKey, string> = {
  uncategorized: '/expense/categorize',
  duplicates: '/(tabs)/expenses',
  recurring_missing: '/(tabs)/expenses',
};

/** The budget period summary lives on All budgets. */
const RETROSPECTIVE_ROUTE = ALL_BUDGETS_ROUTE;

export default function CloseOutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [data, setData] = useState<CloseOutChecklist | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const currencyCode = useAuthStore((s) => s.user?.currencyCode || 'USD');

  const accountId = useAccountStore((s) => s.currentAccountId);

  const load = useCallback(async () => {
    // Unknown on a cold start (page refresh, link): a request without it is answered for the user's
    // default account. The callback changes with the account, so it runs again once it is known.
    if (!accountId) return;
    const isCurrent = () => useAccountStore.getState().currentAccountId === accountId;
    setLoading(true);
    setFailed(false);
    try {
      const checklist = await api.getCloseOutChecklist();
      if (isCurrent()) setData(checklist);
    } catch (e) {
      // Expected while offline; never console.error (RN LogBox overlay).
      console.warn('[close-out] load failed', e);
      if (isCurrent()) setFailed(true);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [accountId]);

  // Never leave one account's checklist under another's name.
  useEffect(() => {
    setData(null);
  }, [accountId]);

  // Re-count on every focus so a row ticks off as soon as the user comes back from fixing it.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (loading && !data) {
    return (
      <SafeAreaView style={styles.center} edges={['bottom']}>
        <ActivityIndicator color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  if (failed && !data) {
    return (
      <SafeAreaView style={styles.center} edges={['bottom']}>
        <Text style={styles.muted}>{t('closeOut.loadError')}</Text>
        <TouchableOpacity style={styles.button} onPress={load}>
          <Text style={styles.buttonText}>{t('closeOut.retry')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const steps = data?.steps ?? [];

  /** The records behind a step, listed under its row; null when the step opens a screen instead. */
  const details = (key: CloseOutStepKey) => {
    if (key === 'duplicates' && data?.duplicateGroups?.length) {
      return <DuplicateGroups groups={data.duplicateGroups} onChanged={load} />;
    }
    if (key === 'recurring_missing' && data?.missingRecurring?.length) {
      return <MissingRecurring bills={data.missingRecurring} currencyCode={currencyCode} />;
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <Text style={styles.intro}>
            {data?.hasWork === false ? t('closeOut.allClear') : t('closeOut.intro')}
          </Text>
          {data ? (
            <Text style={styles.muted}>{t('closeOut.daysLeft', { count: data.daysLeft })}</Text>
          ) : null}

          <View style={styles.card}>
            {steps.map((step, i) => {
              const done = step.count === 0;
              const list = details(step.key);
              return (
                <View key={step.key} style={i > 0 && styles.rowBorder}>
                  <TouchableOpacity
                    style={styles.row}
                    disabled={done || !!list}
                    onPress={() => router.push(STEP_ROUTE[step.key] as any)}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={done ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={done ? theme.colors.success : theme.colors.textTertiary}
                    />
                    <Text style={[styles.label, done && styles.labelDone]}>
                      {t(`closeOut.${step.key}`)}
                    </Text>
                    {done ? (
                      <Text style={styles.doneText}>{t('closeOut.done')}</Text>
                    ) : (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{step.count}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  {list}
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={() => router.push(RETROSPECTIVE_ROUTE as any)}
          >
            <Text style={styles.buttonText}>{t('closeOut.finish')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[3],
    backgroundColor: theme.colors.background,
  },
  // Centred, width-capped column: the same screen reads well on phone and on desktop web.
  content: { padding: theme.spacing[4], alignItems: 'center' as const },
  column: { width: '100%' as const, maxWidth: 640, gap: theme.spacing[3] },
  intro: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  muted: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    padding: theme.spacing[4],
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: theme.colors.border },
  label: { ...theme.textStyles.body, color: theme.colors.textPrimary, flex: 1 },
  labelDone: { color: theme.colors.textSecondary },
  doneText: { ...theme.textStyles.bodySm, color: theme.colors.success },
  badge: {
    minWidth: 28,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
    alignItems: 'center' as const,
  },
  badgeText: { ...theme.textStyles.bodySm, color: theme.colors.textInverse },
  button: {
    alignSelf: 'stretch' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[5],
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
  },
  buttonText: { ...theme.textStyles.body, color: theme.colors.textInverse },
});
