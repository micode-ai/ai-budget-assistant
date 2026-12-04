/**
 * The phone settings hub's rows, declared once.
 *
 * The phone draws `groupInOrder(visiblePhoneHubRows(features))`: one labelled card per group
 * (see `settingsGroups.ts`), rows in this array's order within a group. It mirrors the desktop
 * registry (`settingsRegistry.ts`) in group, route and feature gate - a test pins that - but is
 * a separate list because the phone shows a description and an icon the desktop nav does not,
 * and one row (`referenceData`, the reference sub-hub) exists only here: on desktop its children
 * are promoted into the Data group as panes.
 */

import type { Ionicons } from '@expo/vector-icons';
import type { SettingsGroupKey } from './settingsGroups';
import type { SettingsEntryKey, SettingsFeatureKey, SettingsFeatures } from './settingsRegistry';

export type PhoneHubRowKey = SettingsEntryKey | 'referenceData';

export interface PhoneHubRow {
  key: PhoneHubRowKey;
  group: SettingsGroupKey;
  icon: keyof typeof Ionicons.glyphMap;
  labelKey: string;
  descriptionKey: string;
  route: string;
  requiresFeature?: SettingsFeatureKey;
  /** Runs instead of navigating to `route`. */
  action?: 'shareApp';
  iconColor?: string;
}

export const PHONE_HUB_ROWS: readonly PhoneHubRow[] = [
  // --- My tools ---
  { key: 'wallet', group: 'tools', icon: 'wallet-outline', labelKey: 'settingsNav.wallet', descriptionKey: 'settingsNav.walletDesc', route: '/wallet' },
  { key: 'subscriptions', group: 'tools', icon: 'repeat-outline', labelKey: 'subscriptionManager.title', descriptionKey: 'subscriptionManager.settingsSubtitle', route: '/subscriptions' },
  { key: 'shoppingList', group: 'tools', icon: 'basket-outline', labelKey: 'shoppingList.title', descriptionKey: 'shoppingList.settingsSubtitle', route: '/shopping-list' },
  { key: 'purchaseRequests', group: 'tools', icon: 'cart-outline', labelKey: 'purchaseRequests.settingsTitle', descriptionKey: 'purchaseRequests.settingsSubtitle', route: '/purchase-requests' },
  { key: 'groups', group: 'tools', icon: 'people-circle-outline', labelKey: 'groups.title', descriptionKey: 'groups.settingsSubtitle', route: '/groups' },

  // --- Account ---
  { key: 'profile', group: 'account', icon: 'person-outline', labelKey: 'settingsNav.profile', descriptionKey: 'settingsNav.profileDesc', route: '/settings/profile' },
  // Until this row existed, the accounts screen (and the financial month setting) was reachable
  // only by opening the account pill in the header, which does not read as navigation.
  { key: 'accounts', group: 'account', icon: 'albums-outline', labelKey: 'accounts.manage', descriptionKey: 'settingsNav.accountsDesc', route: '/account/list' },
  { key: 'subscription', group: 'account', icon: 'diamond-outline', labelKey: 'subscription.managePlan', descriptionKey: 'settingsNav.subscriptionDesc', route: '/subscription', iconColor: '#4ECDC4' },
  { key: 'security', group: 'account', icon: 'shield-outline', labelKey: 'settingsNav.security', descriptionKey: 'settingsNav.securityDesc', route: '/settings/security' },

  // --- Personalise ---
  { key: 'appearance', group: 'personalise', icon: 'color-palette-outline', labelKey: 'settingsNav.appearance', descriptionKey: 'settingsNav.appearanceDesc', route: '/settings/appearance' },
  { key: 'widgets', group: 'personalise', icon: 'grid-outline', labelKey: 'settingsNav.widgets', descriptionKey: 'settingsNav.widgetsDesc', route: '/settings/widgets' },
  { key: 'notifications', group: 'personalise', icon: 'notifications-outline', labelKey: 'settingsNav.notifications', descriptionKey: 'settingsNav.notificationsDesc', route: '/settings/notifications' },
  { key: 'ai', group: 'personalise', icon: 'sparkles-outline', labelKey: 'settingsNav.ai', descriptionKey: 'settingsNav.aiDesc', route: '/settings/ai' },

  // --- Capture & connect ---
  { key: 'import', group: 'capture', icon: 'cloud-download-outline', labelKey: 'bankImport.title', descriptionKey: 'bankImport.subtitle', route: '/settings/import' },
  { key: 'bots', group: 'capture', icon: 'chatbubbles-outline', labelKey: 'settings.bots.title', descriptionKey: 'settings.bots.subtitle', route: '/settings/bots' },
  { key: 'emailReceipts', group: 'capture', icon: 'mail-outline', labelKey: 'emailReceipts.title', descriptionKey: 'emailReceipts.subtitle', route: '/settings/email-receipts', requiresFeature: 'inboundMail' },
  { key: 'connectedApps', group: 'capture', icon: 'apps-outline', labelKey: 'connectedApps.title', descriptionKey: 'connectedApps.subtitle', route: '/settings/connected-apps', requiresFeature: 'publicApi' },

  // --- Data ---
  { key: 'referenceData', group: 'data', icon: 'library-outline', labelKey: 'settingsNav.referenceData', descriptionKey: 'settingsNav.referenceDataDesc', route: '/settings/reference' },
  { key: 'data', group: 'data', icon: 'cloud-outline', labelKey: 'settingsNav.data', descriptionKey: 'settingsNav.dataDesc', route: '/settings/data' },
  { key: 'developers', group: 'data', icon: 'code-slash-outline', labelKey: 'developerApps.title', descriptionKey: 'developerApps.subtitle', route: '/settings/developers', requiresFeature: 'publicApi' },

  // --- Help ---
  { key: 'help', group: 'help', icon: 'help-circle-outline', labelKey: 'help.title', descriptionKey: 'settingsNav.helpDesc', route: '/help' },
  { key: 'support', group: 'help', icon: 'mail-outline', labelKey: 'support.title', descriptionKey: 'support.settingsSubtitle', route: '/support?from=settings' },
  { key: 'whatsNew', group: 'help', icon: 'megaphone-outline', labelKey: 'settingsNav.whatsNew', descriptionKey: 'settingsNav.whatsNewDesc', route: '/whats-new' },
  { key: 'about', group: 'help', icon: 'information-circle-outline', labelKey: 'settingsNav.about', descriptionKey: 'settingsNav.aboutDesc', route: '/settings/about' },

  // --- Share ---
  { key: 'referral', group: 'share', icon: 'people-outline', labelKey: 'referral.settingsTitle', descriptionKey: 'referral.settingsSubtitle', route: '/referral' },
  { key: 'shareApp', group: 'share', icon: 'share-social-outline', labelKey: 'shareApp.title', descriptionKey: 'shareApp.description', route: '/settings', /* never pushed: the action runs instead */ action: 'shareApp' },
];

/** The rows this user may see; a gated row shows only while its server feature is on. */
export function visiblePhoneHubRows(features: SettingsFeatures): readonly PhoneHubRow[] {
  return PHONE_HUB_ROWS.filter((r) => !r.requiresFeature || features[r.requiresFeature] === true);
}
