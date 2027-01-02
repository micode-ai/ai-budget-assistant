import React, { useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { getIntlLocale } from '@/i18n';
import { LoadGate } from '@/components/shared/LoadGate';
import { useListLoad } from '@/features/loading/useListLoad';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useAlertStore } from '@/stores/alertStore';
import { useAccountStore } from '@/stores/accountStore';
import { showAlert } from '@/utils/alert';
import { joinErrorMessage } from '@/utils/joinError';
import { useInvitationStore } from '@/stores/invitationStore';
import { InvitationCard } from '@/components/alerts/InvitationCard';
import { FormChip } from '@/components/shared/FormChip';
import { NotificationRow } from '@/components/alerts/NotificationRow';
import { openNotification } from '@/features/notifications/openNotification';
import { useNotificationHistoryStore } from '@/stores/notificationHistoryStore';
import { renderAlertBody, TYPE_ICON } from '@/features/alerts/alertPresentation';
import { openAlertTargets as openAlertTargetsImpl } from '@/features/alerts/resolveAlertExpense';
import { buildMarkRecurringUpdate, isMergeableDuplicate } from '@/features/dashboard/attentionActions';
import { useExpenseStore } from '@/stores/expenseStore';
import type { AnomalyAlert } from '@budget/shared-types';

// Types a "Normal for me" mute makes sense for (a merge suggestion is a one-off pair).
const NORMALIZABLE = new Set<AnomalyAlert['type']>([
  'category_spike',
  'price_increase',
  'duplicate_charge',
  'recurring_suggestion',
  'price_overcharge',
]);

export default function AlertsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const { alerts, isLoading, unreadCount, loadAlerts, markRead, markAllRead, dismiss, markNormal } =
    useAlertStore();
  const params = useLocalSearchParams<{ tab?: string }>();
  const notifications = useNotificationHistoryStore((s) => s.items);
  const unreadNotifications = useNotificationHistoryStore((s) => s.unreadCount);
  const notificationsLoading = useNotificationHistoryStore((s) => s.isLoading);
  const notificationsFailed = useNotificationHistoryStore((s) => s.loadFailed);
  const loadNotifications = useNotificationHistoryStore((s) => s.load);
  const markAllNotificationsRead = useNotificationHistoryStore((s) => s.markAllRead);
  const [activeTab, setActiveTab] = React.useState<'alerts' | 'invitations' | 'notifications'>(() => {
    if (params.tab === 'invitations' || params.tab === 'notifications') return params.tab;
    // A badge lit only by the history opens on the history.
    return useAlertStore.getState().unreadCount === 0 && useNotificationHistoryStore.getState().unreadCount > 0
      ? 'notifications'
      : 'alerts';
  });
  const { invitations, isLoading: invitationsLoading, loadInvitations, respond } = useInvitationStore();
  const canEdit = useAccountStore((s) => s.canEdit());
  const alertsStatus = useListLoad('alerts', loadAlerts);
  const invitationsStatus = useListLoad('invitations', loadInvitations);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleAccept = async (id: string) => {
    try {
      await respond(id, 'accept');
      const { loadAccounts } = useAccountStore.getState();
      await loadAccounts();
    } catch (e) {
      showAlert(t('errors.error'), joinErrorMessage(e, t));
    }
  };

  const handleDecline = async (id: string) => {
    try {
      await respond(id, 'decline');
    } catch (e) {
      showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
    }
  };

  // Alert id currently being resolved (waiting on a fresh expense pull) — drives a
  // small inline spinner and blocks double-taps.
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);

  const openAlertTargets = useCallback(
    (alert: AnomalyAlert, ids: (string | undefined)[], navigate: () => void) =>
      openAlertTargetsImpl(alert, ids, navigate, { canEdit, dismiss, t, setResolvingId }),
    [canEdit, dismiss, t],
  );

  const handlePress = useCallback(
    (alert: AnomalyAlert) => {
      if (resolvingId) return; // a resolve pull is already in flight
      if (canEdit) markRead(alert.id); // write endpoints are viewer-blocked server-side
      if (alert.type === 'recurring_suggestion' && canEdit) {
        const p = alert.params as Record<string, string>;
        router.push({
          pathname: '/subscriptions/new' as any,
          params: { name: p.merchant, amount: String(p.amount), detectedFrom: p.merchant },
        });
      } else if (alert.type === 'possible_merge' && canEdit) {
        const p = alert.params as Record<string, string>;
        // Navigate to the merge screen; both ids come from the alert params.
        // aId = the expense that triggered the alert; bId = the other candidate.
        const aId = p.expenseId ?? alert.expenseId ?? '';
        const bId = p.otherExpenseId ?? '';
        void openAlertTargets(alert, [aId, bId], () =>
          router.push({ pathname: '/expense/merge' as any, params: { aId, bId } }),
        );
      } else if (alert.type === 'duplicate_charge' && canEdit && isMergeableDuplicate(alert)) {
        // duplicate_charge where one side is auto-captured/imported and the other
        // is a scanned receipt — the feed suggests merging the two records (the
        // receipt's items + image travel to the survivor) instead of just
        // flagging a double charge. Same navigation contract as possible_merge.
        // `isMergeableDuplicate` (attentionActions) is the shared predicate —
        // desktop's `alertAction` already routes this pair to the merge screen,
        // so this branch keeps the alerts screen in agreement with it.
        const p = alert.params as Record<string, string>;
        const aId = alert.expenseId ?? '';
        const bId = p.otherExpenseId ?? '';
        void openAlertTargets(alert, [aId, bId], () =>
          router.push({ pathname: '/expense/merge' as any, params: { aId, bId } }),
        );
      } else if (alert.expenseId) {
        const targetId = alert.expenseId;
        void openAlertTargets(alert, [targetId], () =>
          router.push(`/expense/${targetId}` as any),
        );
      }
    },
    [markRead, canEdit, resolvingId, openAlertTargets],
  );

  // `expenseStore.updateExpense` is fire-and-forget (optimistic local write,
  // server call swallowed to a console.warn retry), so there is nothing to
  // await here — see `useAlertTapThrough.onMarkRecurring`'s sibling doc
  // comment, which this mirrors for the screen that does not use that hook.
  const handleMarkRecurring = (alert: AnomalyAlert) => {
    const update = buildMarkRecurringUpdate(alert);
    if (!update) return; // the button only renders when this would be non-null
    const { expenseId, ...patch } = update;
    useExpenseStore.getState().updateExpense(expenseId, patch);
    if (canEdit) markRead(alert.id);
    dismiss(alert.id);
  };

  const handleMarkNormal = async (alert: AnomalyAlert) => {
    const ok = await markNormal(alert.id);
    if (!ok) showAlert(t('errors.error'), t('alerts.markNormalFailed'));
  };

  const renderAlert = ({ item }: { item: AnomalyAlert }) => {
    const { title, body } = renderAlertBody(item, t);
    const icon = TYPE_ICON[item.type] || 'alert-circle-outline';
    const isUnread = !item.readAt;
    // `recurring_suggestion` already navigates to /subscriptions/new on a
    // whole-card tap (see `handlePress`) — Mark as recurring is a second,
    // independent action and gets its own small button rather than
    // repurposing the card tap, so both remain reachable.
    const markRecurringUpdate =
      canEdit && item.type === 'recurring_suggestion' ? buildMarkRecurringUpdate(item) : null;

    return (
      <TouchableOpacity
        style={[styles.card, isUnread && styles.cardUnread]}
        activeOpacity={0.7}
        onPress={() => handlePress(item)}
      >
        <View style={styles.cardRow}>
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: isUnread ? theme.colors.primaryLight : theme.colors.background },
            ]}
          >
            <Ionicons
              name={icon}
              size={22}
              color={isUnread ? theme.colors.primary : theme.colors.textTertiary}
            />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.alertTitle}>{title}</Text>
            {body.length > 0 && <Text style={styles.alertBody}>{body}</Text>}
            <Text style={styles.alertDate}>
              {new Date(item.createdAt).toLocaleDateString(getIntlLocale(), {
                day: 'numeric',
                month: 'short',
              })}
            </Text>
            {markRecurringUpdate && (
              <TouchableOpacity
                style={styles.markRecurringBtn}
                onPress={() => handleMarkRecurring(item)}
                hitSlop={8}
              >
                <Text style={styles.markRecurringText}>{t('alerts.markAsRecurring')}</Text>
              </TouchableOpacity>
            )}
            {canEdit && NORMALIZABLE.has(item.type) && (
              <TouchableOpacity
                style={styles.markRecurringBtn}
                onPress={() => handleMarkNormal(item)}
                hitSlop={8}
              >
                <Text style={styles.markRecurringText}>{t('alerts.markNormal')}</Text>
              </TouchableOpacity>
            )}
          </View>
          {resolvingId === item.id ? (
            <ActivityIndicator size="small" color={theme.colors.primary} style={styles.dismissBtn} />
          ) : (
            canEdit && (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.dismissBtn} hitSlop={8} onPress={() => dismiss(item.id)}>
                <Ionicons name="close" size={18} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            )
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // The history is the reader's own, so a viewer may mark it read; alerts are account data.
  const markAllAction =
    activeTab === 'notifications'
      ? unreadNotifications > 0
        ? markAllNotificationsRead
        : undefined
      : canEdit && unreadCount > 0
        ? markAllRead
        : undefined;
  const headerRight = markAllAction
      ? () => (
          <TouchableOpacity
            onPress={() => markAllAction()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('alerts.markAllRead')}
          >
            {/* An icon: the words ran into the title in most languages. */}
            <Ionicons name="checkmark-done" size={24} color={theme.colors.textInverse} />
          </TouchableOpacity>
        )
      : undefined;

  const tabs = [
    { key: 'alerts', label: t('alerts.tabAlerts'), count: unreadCount },
    { key: 'notifications', label: t('alerts.tabNotifications'), count: unreadNotifications },
    { key: 'invitations', label: t('alerts.tabInvitations'), count: invitations.length },
  ] as const;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen options={{ headerRight }} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {tabs.map((tab) => (
            <FormChip
              key={tab.key}
              role="radio"
              label={tab.count > 0 ? `${tab.label} (${tab.count})` : tab.label}
              selected={activeTab === tab.key}
              onPress={() => setActiveTab(tab.key)}
            />
          ))}
        </ScrollView>
      </View>
      {activeTab === 'alerts' && (
        <TouchableOpacity style={styles.mutedLink} onPress={() => router.push('/alerts/muted' as any)}>
          <Ionicons name="volume-mute-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.mutedLinkText}>{t('alerts.mutedLink')}</Text>
        </TouchableOpacity>
      )}
      {activeTab === 'notifications' ? (
        notifications.length === 0 ? (
          <View style={styles.center}>
            {notificationsLoading ? (
              <ActivityIndicator size="large" color={theme.colors.primary} />
            ) : notificationsFailed ? (
              <>
                <Ionicons name="cloud-offline-outline" size={56} color={theme.colors.textTertiary} />
                <Text style={styles.emptyText}>{t('alerts.notificationsLoadFailed')}</Text>
                <TouchableOpacity onPress={() => loadNotifications()} hitSlop={8}>
                  <Text style={styles.retryText}>{t('common.retry')}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Ionicons name="notifications-off-outline" size={56} color={theme.colors.textTertiary} />
                <Text style={styles.emptyText}>{t('alerts.notificationsEmpty')}</Text>
              </>
            )}
          </View>
        ) : (
          <FlatList
            data={notifications}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.historyItem}>
                <NotificationRow notification={item} onPress={() => void openNotification(item)} />
              </View>
            )}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={notificationsLoading} onRefresh={loadNotifications} />}
            showsVerticalScrollIndicator={false}
          />
        )
      ) : activeTab === 'invitations' ? (
        invitations.length === 0 && invitationsStatus !== 'ready' ? (
          <LoadGate failed={invitationsStatus === 'failed'} onRetry={() => void loadInvitations()} />
        ) : invitations.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="mail-open-outline" size={56} color={theme.colors.textTertiary} />
            <Text style={styles.emptyText}>{t('alerts.invitationsEmpty')}</Text>
          </View>
        ) : (
          <FlatList
            data={invitations}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <InvitationCard
                invitation={item}
                onAccept={() => handleAccept(item.id)}
                onDecline={() => handleDecline(item.id)}
              />
            )}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={invitationsLoading} onRefresh={loadInvitations} />}
            showsVerticalScrollIndicator={false}
          />
        )
      ) : alerts.length === 0 && alertsStatus !== 'ready' ? (
        <LoadGate failed={alertsStatus === 'failed'} onRetry={() => void loadAlerts()} />
      ) : alerts.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="notifications-off-outline" size={56} color={theme.colors.textTertiary} />
          <Text style={styles.emptyText}>{t('alerts.empty')}</Text>
        </View>
      ) : (
        <FlatList
          data={alerts}
          keyExtractor={(item) => item.id}
          renderItem={renderAlert}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadAlerts} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  mutedLink: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
  },
  mutedLinkText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  tabRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
  },
  center: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[6],
    gap: theme.spacing[3],
  },
  listContent: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[10],
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.sm,
  },
  cardUnread: {
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
  },
  cardRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  cardInfo: {
    flex: 1,
    gap: theme.spacing[0.5],
  },
  alertTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  alertBody: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  alertDate: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  dismissBtn: {
    padding: theme.spacing[1],
    alignSelf: 'flex-start' as const,
  },
  markRecurringBtn: {
    marginTop: theme.spacing[1.5],
    alignSelf: 'flex-start' as const,
    paddingVertical: theme.spacing[1],
    paddingHorizontal: theme.spacing[2.5],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  markRecurringText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.primary,
  },
  historyItem: {
    marginBottom: theme.spacing[3],
  },
  retryText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.primary,
  },
  emptyText: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
  },
});
