import type { TelegramLinkCodeResponse, TelegramLinkStatusResponse, SettleMethod, UserPaymentMethod } from '@budget/shared-types';
import { httpClient } from './http-client';
import type { Acquisition } from './attribution.types';

export const usersApi = {
  getProfile() {
    return httpClient.request<any>('/users/me');
  },

  searchUsers(query: string) {
    return httpClient.request<{ id: string; name: string; email: string }[]>(
      `/users/search?q=${encodeURIComponent(query)}`,
    );
  },

  updateProfile(data: { name?: string; currencyCode?: string; timezone?: string; language?: string; contributeCommunityPrices?: boolean; themeMode?: string; accentColor?: string | null; paymentMethod?: SettleMethod | null; paymentHandle?: string | null; inflationCountry?: string | null; leafletConsentNoticeAt?: 'now' }) {
    return httpClient.request<any>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async updateAcquisition(acquisition: Acquisition): Promise<void> {
    await httpClient.request<void>('/users/me/acquisition', {
      method: 'PATCH',
      body: JSON.stringify(acquisition),
    });
  },

  /** Replaces the caller's whole payment-method list in one call (up to 5 entries).
   * Server clears the legacy paymentMethod/paymentHandle pair in the same transaction. */
  replacePaymentMethods(paymentMethods: UserPaymentMethod[]) {
    return httpClient.request<{ paymentMethods: UserPaymentMethod[] }>('/users/me/payment-methods', {
      method: 'PUT',
      body: JSON.stringify({ paymentMethods }),
    });
  },

  updateAiResponseMode(mode: string) {
    return httpClient.request<{ success: boolean; mode: string }>('/users/me/ai-response-mode', {
      method: 'PATCH',
      body: JSON.stringify({ mode }),
    });
  },

  updateAiModel(model: string) {
    return httpClient.request<{ success: boolean; model: string }>('/users/me/ai-model', {
      method: 'PATCH',
      body: JSON.stringify({ model }),
    });
  },

  updatePushToken(token: string | null) {
    return httpClient.request<{ success: boolean }>('/users/me/push-token', {
      method: 'PATCH',
      body: JSON.stringify({ pushToken: token }),
    });
  },

  getNotificationPreferences() {
    return httpClient.request<{ budgetAlerts: boolean; sharedAccountActivity: boolean; debtReminders: boolean; recurringExpenses: boolean; subscriptionRenewals: boolean; anomalyAlerts: boolean; trackingGap: boolean; purchaseRequests: boolean; tripSettleUp: boolean; shoppingReminders?: boolean; shoppingDeals?: boolean; inflationShield?: boolean; monthlyWrapped?: boolean; monthEndCloseout?: boolean; groupActivity?: boolean; groupReminders?: boolean; leafletPromos?: boolean; quietHoursEnabled?: boolean; quietHoursStart?: number; quietHoursEnd?: number; nudgesPausedUntil?: string | null }>(
      '/users/me/notification-preferences',
    );
  },

  updateNotificationPreferences(prefs: { budgetAlerts?: boolean; sharedAccountActivity?: boolean; debtReminders?: boolean; recurringExpenses?: boolean; subscriptionRenewals?: boolean; anomalyAlerts?: boolean; trackingGap?: boolean; purchaseRequests?: boolean; tripSettleUp?: boolean; shoppingReminders?: boolean; shoppingDeals?: boolean; inflationShield?: boolean; monthlyWrapped?: boolean; monthEndCloseout?: boolean; groupActivity?: boolean; groupReminders?: boolean; leafletPromos?: boolean; quietHoursEnabled?: boolean; quietHoursStart?: number; quietHoursEnd?: number; nudgesPausedUntil?: string | null }) {
    return httpClient.request<{ budgetAlerts: boolean; sharedAccountActivity: boolean; debtReminders: boolean; recurringExpenses: boolean; subscriptionRenewals: boolean; anomalyAlerts: boolean; trackingGap: boolean; purchaseRequests: boolean; tripSettleUp: boolean; shoppingReminders?: boolean; shoppingDeals?: boolean; inflationShield?: boolean; monthlyWrapped?: boolean; monthEndCloseout?: boolean; groupActivity?: boolean; groupReminders?: boolean; leafletPromos?: boolean; quietHoursEnabled?: boolean; quietHoursStart?: number; quietHoursEnd?: number; nudgesPausedUntil?: string | null }>(
      '/users/me/notification-preferences',
      {
        method: 'PATCH',
        body: JSON.stringify(prefs),
      },
    );
  },

  generateTelegramLinkCode() {
    return httpClient.request<TelegramLinkCodeResponse>('/users/me/telegram-link-code', {
      method: 'POST',
    });
  },

  getTelegramLinkStatus() {
    return httpClient.request<TelegramLinkStatusResponse>('/users/me/telegram-link');
  },

  unlinkTelegram() {
    return httpClient.request<void>('/users/me/telegram-link', { method: 'DELETE' });
  },

  generateWhatsAppLinkCode(): Promise<{ code: string; expiresAt: string; waPhoneNumber: string }> {
    return httpClient.request<{ code: string; expiresAt: string; waPhoneNumber: string }>(
      '/users/me/whatsapp-link-code',
      { method: 'POST' },
    );
  },

  getWhatsAppLinkStatus(): Promise<{ linked: boolean; waPhoneNumber?: string; waProfileName?: string | null; linkedAt?: string }> {
    return httpClient.request<{ linked: boolean; waPhoneNumber?: string; waProfileName?: string | null; linkedAt?: string }>(
      '/users/me/whatsapp-link',
    );
  },

  unlinkWhatsApp(): Promise<{ success: boolean }> {
    return httpClient.request<{ success: boolean }>('/users/me/whatsapp-link', { method: 'DELETE' });
  },

  generateSlackLinkCode(): Promise<{ code: string; expiresAt: string }> {
    return httpClient.request<{ code: string; expiresAt: string }>(
      '/users/me/slack-link-code',
      { method: 'POST' },
    );
  },

  getSlackLinkStatus(): Promise<{ linked: boolean; slackProfileName?: string; linkedAt?: string }> {
    return httpClient.request<{ linked: boolean; slackProfileName?: string; linkedAt?: string }>(
      '/users/me/slack-link',
    );
  },

  unlinkSlack(): Promise<{ success: boolean }> {
    return httpClient.request<{ success: boolean }>('/users/me/slack-link', { method: 'DELETE' });
  },

  getReferralCode() {
    return httpClient.request<{ code: string }>('/referrals/my-code');
  },

  getReferralStats() {
    return httpClient.request<any>('/referrals/stats');
  },

  getReferralList() {
    return httpClient.request<any[]>('/referrals/list');
  },
};
