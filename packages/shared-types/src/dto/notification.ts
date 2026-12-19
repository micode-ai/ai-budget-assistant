export interface UpdatePushTokenDto {
  pushToken: string | null;
}

export interface UpdateNotificationPreferencesDto {
  budgetAlerts?: boolean;
  sharedAccountActivity?: boolean;
  debtReminders?: boolean;
  recurringExpenses?: boolean;
  subscriptionRenewals?: boolean;
  anomalyAlerts?: boolean;
  trackingGap?: boolean;
  purchaseRequests?: boolean;
  tripSettleUp?: boolean;
  shoppingReminders?: boolean;
  shoppingDeals?: boolean;
  inflationShield?: boolean;
  monthlyWrapped?: boolean;
  monthEndCloseout?: boolean;
  groupActivity?: boolean;
  groupReminders?: boolean;
  /** Gazetka match community promo push. */
  leafletPromos?: boolean;
  quietHoursEnabled?: boolean;
  /** Minutes from local midnight (0-1439). */
  quietHoursStart?: number;
  quietHoursEnd?: number;
  /** Away mode: `YYYY-MM-DD` to pause logging nudges through that day (UTC), `null` to resume. */
  nudgesPausedUntil?: string | null;
}

export interface NotificationPreferencesResponse {
  budgetAlerts: boolean;
  sharedAccountActivity: boolean;
  debtReminders: boolean;
  recurringExpenses: boolean;
  subscriptionRenewals: boolean;
  anomalyAlerts: boolean;
  trackingGap: boolean;
  purchaseRequests: boolean;
  tripSettleUp: boolean;
  shoppingReminders: boolean;
  shoppingDeals: boolean;
  inflationShield: boolean;
  monthlyWrapped: boolean;
  monthEndCloseout: boolean;
  groupActivity: boolean;
  groupReminders: boolean;
  leafletPromos: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: number;
  quietHoursEnd: number;
  /** `YYYY-MM-DD` while away mode is active, else null. */
  nudgesPausedUntil: string | null;
}
