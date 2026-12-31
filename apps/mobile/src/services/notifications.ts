import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { api } from './api';
import { useAccountStore } from '@/stores/accountStore';
import { resolveExpenseIdForParticipant } from '@/stores/receiptSplitParticipantIndex';
import { inboundPushRoute } from '@/features/inboundMail/inboundMail';
import { groupPushRoute } from '@/features/groups/groupPush';
import { commentPushRoute } from '@/features/transactionComments/transactionComments';

// Configure foreground notification display (native only — expo-notifications
// throws "not available on web" for the handler API).
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Registers this device for push. Without `ask` it only registers where the permission is already
 * there; the question itself belongs to `features/notifications/notificationOffer.ts`.
 */
export async function registerForPushNotifications({ ask = false }: { ask?: boolean } = {}): Promise<string | null> {
  // Push notifications are not supported on web.
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    if (!Device.isDevice) {
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted' && ask) {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    // Android notification channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#4ECDC4',
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    if (!projectId) {
      console.warn('[Notifications] No EAS projectId found, skipping push token registration. Configure EAS to enable push notifications.');
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData.data;

    // Send token to server
    try {
      await api.updatePushToken(token);
    } catch (e) {
      console.error('[Notifications] Failed to send token to server:', e);
    }

    return token;
  } catch (e) {
    // Gracefully handle errors (e.g., Expo Go doesn't support push notifications since SDK 53)
    console.warn('[Notifications] Registration failed:', e);
    return null;
  }
}

export async function unregisterPushNotifications(): Promise<void> {
  try {
    await api.updatePushToken(null);
  } catch (e) {
    console.error('[Notifications] Failed to clear token:', e);
  }
}

export function handleNotificationResponse(
  response: Notifications.NotificationResponse,
): void {
  openNotificationData(response.notification.request.content.data);
}

/** Where a notification leads, from its push data: shared by a push tap and the history list. */
export function openNotificationData(data: Record<string, any> | null | undefined): void {
  if (!data?.type) return;

  switch (data.type) {
    case 'budget_alert':
      if (data.budgetId) {
        router.push(`/budget/${data.budgetId}`);
      }
      break;
    case 'shared_expense': {
      // A comment on my transaction (ABA-917) opens that transaction with its
      // thread; any other shared-activity push keeps opening the list.
      const commentRoute = commentPushRoute(data);
      if (!commentRoute) {
        router.push('/(tabs)/expenses');
        break;
      }
      // The thread belongs to a shared account, rarely the current one: switch
      // first so the detail screen finds the row and the API call is scoped.
      if (commentRoute.accountId) {
        const accountStore = useAccountStore.getState();
        if (
          accountStore.currentAccountId !== commentRoute.accountId &&
          accountStore.accounts.some((a) => a.id === commentRoute.accountId)
        ) {
          void accountStore.switchAccount(commentRoute.accountId);
        }
      }
      router.push({ pathname: commentRoute.pathname, params: commentRoute.params } as never);
      break;
    }
    case 'debt_reminder':
      // An instalment reminder (ABA-914) reuses this type and carries its plan id; a debt
      // reminder carries no route of its own and opens the Debts screen.
      if (data.installmentPlanId) {
        router.push({ pathname: '/installments/[id]', params: { id: String(data.installmentPlanId) } } as any);
      } else {
        router.push('/debts' as any);
      }
      break;
    case 'chat_mention': {
      const conversationId = data.conversationId ? String(data.conversationId) : undefined;
      const accountId = data.accountId ? String(data.accountId) : undefined;
      // The mentioned conversation belongs to `accountId`; switch to it so the
      // chat screen loads under the right account context.
      if (accountId) {
        const accountStore = useAccountStore.getState();
        if (accountStore.currentAccountId !== accountId && accountStore.accounts.some((a) => a.id === accountId)) {
          accountStore.switchAccount(accountId);
        }
      }
      router.push(
        conversationId
          ? { pathname: '/(tabs)/chat', params: { conversationId } }
          : '/(tabs)/chat',
      );
      break;
    }
    case 'purchase_request_created':
    case 'purchase_request_voted':
    case 'purchase_request_approved':
    case 'purchase_request_rejected':
      if (data.purchaseRequestId) {
        router.push(`/purchase-requests/${data.purchaseRequestId}` as any);
      } else {
        router.push('/purchase-requests' as any);
      }
      break;
    case 'inbound_receipt':
      // E-mail receipts (ABA-644). The batched, quota and Gmail-verification pushes carry
      // no item id and open the inbox; a single-item push opens the item.
      router.push(inboundPushRoute(data) as any);
      break;
    case 'activation_nudge':
      // ABA-737: the one nudge to a user who has logged nothing yet — straight to the
      // receipt scanner, the entry the phone's get-started screen now leads with.
      router.push('/expense/receipt' as any);
      break;
    case 'support_reply':
      // A developer reply to the user's support thread ("Write to the developer").
      router.push('/support' as any);
      break;
    case 'spending_anomaly':
      router.push('/alerts' as any);
      break;
    case 'account_deleted':
    case 'account_restored':
    case 'account_archived':
    case 'account_unarchived':
      // Reload first: a deleted account leaves the list (with its explanation), a restored one returns.
      void useAccountStore.getState().loadAccountsFromServer();
      router.push('/settings/accounts' as any);
      break;
    case 'account_ownership_offer':
    case 'account_ownership_transferred':
    case 'account_ownership_declined':
      // Reload first: after a handover my role on the account is different.
      void useAccountStore.getState().loadAccountsFromServer();
      router.push((data.accountId ? `/account/${data.accountId}` : '/settings/accounts') as any);
      break;
    case 'account_invitation':
      router.push({ pathname: '/alerts', params: { tab: 'invitations' } } as any);
      break;
    case 'shopping_reminder':
      router.push('/shopping-list' as any);
      break;
    case 'shopping_deal':
      router.push('/shopping-list' as any);
      break;
    case 'shopping_mode':
      router.push('/shopping-list' as any);
      break;
    case 'inflation_shield':
      router.push('/inflation-shield' as any);
      break;
    case 'wishlist_ready': {
      // ABA-903: a cooling-off wait ended. The list is stored per account, so switch to the
      // item's account first (as chat_mention does) — otherwise the ready item is not on the
      // list that opens. Pushes sent before `accountId` was added open the current account's list.
      const accountId = data.accountId ? String(data.accountId) : undefined;
      if (accountId) {
        const accountStore = useAccountStore.getState();
        if (accountStore.currentAccountId !== accountId && accountStore.accounts.some((a) => a.id === accountId)) {
          accountStore.switchAccount(accountId);
        }
      }
      router.push('/wishlist' as any);
      break;
    }
    case 'leaflet_promo': {
      // Gazetka match community push: opens the leaflet screen on its idle state (the account's
      // active leaflets), never the photo gallery: `from=push`, R14. The open is reported with the
      // push's `pushKey` (its server log row) — fire-and-forget, a failed report changes nothing.
      router.push({ pathname: '/leaflets', params: { from: 'push' } } as any);
      const pushKey = typeof data.pushKey === 'string' ? data.pushKey : undefined;
      if (pushKey) {
        api.markLeafletPushOpened(pushKey).catch((e: unknown) => {
          console.warn('[notifications] leaflet push open report failed', e);
        });
      }
      break;
    }
    case 'recurring_expense':
      // "Time to pay" reminder: open the create form attached to the series. A legacy push
      // without `kind` (the old auto-log notice) keeps opening the transactions list.
      if (data.kind === 'recurring_due' && data.expenseRecurringId) {
        router.push({
          pathname: '/expense/new',
          params: {
            recurringId: String(data.expenseRecurringId),
            recurringPeriod: String(data.recurringPeriod ?? 'monthly'),
          },
        } as never);
      } else if (data.kind === 'recurring_finished' && data.expenseId) {
        // The closing notice of a series (ABA-1068): its latest row carries the series banner.
        router.push(`/expense/${String(data.expenseId)}` as never);
      } else {
        router.push('/(tabs)/expenses');
      }
      break;
    case 'notification_capture': {
      // A bank push recorded by this phone (ABA-1127). It went to the account that was open then.
      const accountStore = useAccountStore.getState();
      const accountId = data.accountId ? String(data.accountId) : undefined;
      if (accountId && accountStore.currentAccountId !== accountId && accountStore.accounts.some((a) => a.id === accountId)) {
        void accountStore.switchAccount(accountId);
      }
      router.push(`/expense/${String(data.expenseId)}` as never);
      break;
    }
    case 'month_end_closeout':
      router.push('/close-out' as any);
      break;
    case 'monthly_wrapped':
      router.push({
        pathname: '/wrapped',
        params: { year: String(data.year ?? ''), month: String(data.month ?? '') },
      } as any);
      break;
    case 'group_activity':
    case 'group_reminder':
      // Groups are not account-scoped, so there is no account to switch to first. A balance
      // reminder (ABA-653) opens the settle screen; see groupPushRoute.
      router.push(groupPushRoute(data.type === 'group_reminder' ? 'group_reminder' : 'group_activity', data) as any);
      break;
    case 'rate_watch_hit': {
      const fromCurrency = data.fromCurrency ? String(data.fromCurrency) : undefined;
      const toCurrency = data.toCurrency ? String(data.toCurrency) : undefined;
      router.push({
        pathname: '/wallet/exchange',
        params: fromCurrency && toCurrency ? { fromCurrency, toCurrency } : {},
      } as any);
      break;
    }
    case 'split_payment_claimed':
    case 'split_item_flagged': {
      // Both carry only `participantId` (see guest.controller.ts) — no
      // `expenseId` to deep-link with directly. Resolve it from the local
      // index recorded by receiptSplitStore's create()/load() (see
      // receiptSplitParticipantIndex.ts). If unknown (different device,
      // reinstall), fall back to the expenses list rather than doing nothing
      // — same precedent as the 'shared_expense' case.
      const participantId = data.participantId ? String(data.participantId) : undefined;
      const expenseId = participantId ? resolveExpenseIdForParticipant(participantId) : undefined;
      if (expenseId) {
        router.push({ pathname: '/expense/split', params: { expenseId } } as any);
      } else {
        router.push('/(tabs)/expenses');
      }
      break;
    }
    default:
      break;
  }
}

export function setupNotificationListeners(): () => void {
  // Web no-op — listener APIs throw on web.
  if (Platform.OS === 'web') {
    return () => {};
  }

  const notificationSub = Notifications.addNotificationReceivedListener((_notification) => {
    // foreground notification received — no debug logging needed
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener(
    handleNotificationResponse,
  );

  return () => {
    notificationSub.remove();
    responseSub.remove();
  };
}
