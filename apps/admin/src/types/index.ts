// Admin-specific types

export type SubscriptionTier = 'free' | 'pro' | 'business';
export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'incomplete' | 'trialing' | 'paused';

// Dashboard
export interface DashboardStats {
  totalUsers: number;
  activeToday: number;
  totalExpenses: number;
  totalIncome: number;
  mrr: number;
  mrrChange: number;
  subscriptions: {
    free: number;
    pro: number;
    business: number;
    trialing: number;
  };
  aiUsage: {
    periodStart: string;
    periodEnd: string;
    totalCostUnits: number;
    totalEstimatedCostUsd: number;
    totalRequests: number;
    users: AdminUserUsageItem[];
  };
}

export interface AdminUserUsageItem {
  userId: string;
  userName: string;
  userEmail: string;
  tier: SubscriptionTier;
  totalCostUnits: number;
  estimatedCostUsd: number;
  requestCount: number;
  byFeature: Array<{
    featureType: string;
    costUnits: number;
    estimatedCostUsd: number;
    count: number;
  }>;
}

// Users
export interface AdminUserListItem {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  currencyCode: string;
  language: string;
  createdAt: string;
  lastSyncAt: string | null;
  /** The app build that last made a request (ABA-813); null until the user opens an app version that reports it. */
  appVersion?: string | null;
  appPlatform?: "android" | "ios" | "web" | string | null;
  /** Expenses this user created across all their accounts, deleted ones excluded. */
  expenseCount: number;
  subscription: {
    tier: SubscriptionTier;
    status: SubscriptionStatus;
    aiRequestsUsed: number;
    /** Cancelled in the Stripe portal; the tier lasts until `currentPeriodEnd`. */
    cancelAtPeriodEnd?: boolean;
    currentPeriodEnd?: string | null;
    trialEnd?: string | null;
  } | null;
  /** Paid tier granted by an admin with no payment behind it. Excluded from every MRR figure. */
  isComplimentary: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminUserDetail {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  currencyCode: string;
  timezone: string;
  language: string;
  createdAt: string;
  lastSyncAt: string | null;
  pushToken: string | null;
  weeklyEmailEnabled: boolean;
  monthlyDigestEnabled: boolean;
  aiResponseMode: string | null;
  aiModel: string | null;
  subscription: {
    id: string;
    tier: SubscriptionTier;
    status: SubscriptionStatus;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    trialStart: string | null;
    trialEnd: string | null;
    aiRequestsUsed: number;
    aiRequestsResetAt: string | null;
    cancelAtPeriodEnd: boolean;
    customAiLimit: number | null;
  } | null;
  /** Paid tier granted by an admin with no payment behind it. Excluded from every MRR figure. */
  isComplimentary: boolean;
  accounts: Array<{
    id: string;
    name: string;
    type: string;
    role: string;
    currencyCode: string;
    isActive: boolean;
    tripStatus: string | null;
  }>;
  aiUsage: AdminUserUsageItem;
  recentExpenses: Array<{
    id: string;
    amount: number;
    currencyCode: string;
    description: string | null;
    categoryName: string | null;
    date: string;
    source: string;
  }>;
  recentIncomes: Array<{
    id: string;
    amount: number;
    currencyCode: string;
    description: string | null;
    date: string;
  }>;
}

// Analytics
export interface AnalyticsOverview {
  newUsersToday: number;
  newUsersThisWeek: number;
  newUsersThisMonth: number;
  activeUsersToday: number;
  activeUsersThisWeek: number;
  mrr: number;
  mrrChange: number;
  totalRevenue: number;
  compedUsers: number;
  compedMrrUsd: number;
  dailyRegistrations: Array<{ date: string; count: number }>;
}

export interface AiUsageTrend {
  date: string;
  totalCost: number;
  totalRequests: number;
  byFeature: Record<string, { cost: number; count: number }>;
}

export interface SubscriptionStats {
  distribution: {
    free: number;
    pro: number;
    business: number;
    trialing: number;
  };
  mrr: number;
  payingUsers: number;
  compedUsers: number;
  compedMrrUsd: number;
  churnRate: number;
  conversionRate: number;
  recentChanges: Array<{
    id: string;
    adminName: string;
    action: string;
    targetId: string | null;
    details: Record<string, unknown> | null;
    createdAt: string;
  }>;
}

// Communications
export interface NotificationRecipient {
  id: string;
  name: string;
  email: string;
}

export interface NotificationLogItem {
  id: string;
  adminId: string;
  adminName?: string;
  type: 'push' | 'email' | 'broadcast';
  recipientCount: number;
  successCount: number;
  failCount: number;
  subject: string | null;
  body: string | null;
  filters: Record<string, unknown> | null;
  recipients: NotificationRecipient[];
  createdAt: string;
}

export interface ScheduledNotificationItem {
  id: string;
  adminId: string;
  adminName?: string;
  type: 'push' | 'email';
  title: string | null;
  subject: string | null;
  body: string;
  filters: Record<string, unknown> | null;
  userIds: string[] | null;
  scheduledAt: string;
  executedAt: string | null;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  createdAt: string;
}

// Audit Log
export interface AuditLogItem {
  id: string;
  adminId: string;
  adminName?: string;
  adminEmail?: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

// System Health
export interface SystemHealth {
  api: 'ok' | 'error';
  database: 'ok' | 'error';
  redis: 'ok' | 'error';
  uptime: number;
  memoryUsage: number;
}

// Real-time events
export interface RealtimeEvent {
  type: 'new_user' | 'ai_request' | 'error' | 'subscription_change';
  data: Record<string, unknown>;
  timestamp: string;
}

// Support (contact the developer). Mirrors packages/shared-types/src/entities/support.ts.
export type SupportThreadStatus = 'open' | 'closed';
export type SupportMessageAuthor = 'user' | 'developer';
export type SupportMessageVia = 'app' | 'admin' | 'telegram';
export type SupportThreadFilter = 'open' | 'closed' | 'muted';

export interface SupportContext {
  appVersion: string;
  buildSha?: string;
  platform: 'android' | 'ios' | 'web';
  osVersion?: string;
  locale: string;
  tier?: string;
  accountType?: string;
  fromRoute?: string;
}

export interface AdminSupportMessageView {
  id: string;
  author: SupportMessageAuthor;
  body: string;
  bodyLang: string;
  translatedBody: string | null;
  translatedLang: string | null;
  readAt: string | null;
  createdAt: string;
  via: SupportMessageVia;
  context: SupportContext | null;
}

export interface AdminSupportThreadSummary {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userLanguage: string;
  status: SupportThreadStatus;
  muted: boolean;
  developerUnreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
}
