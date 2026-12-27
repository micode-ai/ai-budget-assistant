import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAccountStore, getTripDaysLeft } from '@/stores/accountStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { useCategoryStore } from '@/stores/categoryStore';
import { useWalletStore } from '@/stores/walletStore';
import { useBudgetStore } from '@/stores/budgetStore';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { AccountType, Currency } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES, getCurrencySymbol } from '@budget/shared-utils';
import { useAuthStore } from '@/stores/authStore';
import { TOP_BAR_HEIGHT, WEB_TOP_BAR_PADDING_X } from '@/components/webLayout.constants';
import { ACCOUNT_MENU_WALLET_ROW } from '@/components/accountMenu.constants';
import { fontFamilies } from '@/theme/typography';
import { useFeatureVisitStore } from '@/stores/featureVisitStore';
import { resolveExcludedAccounts } from '@/features/all-accounts/useAllAccounts';
import { countedAccounts } from '@/features/contextHints/countedAccounts';
import { isSilenced } from '@/features/contextHints/hintSilence';
import type { HintCandidate } from '@/features/contextHints/hintTypes';
import { useHintSilence } from '@/features/contextHints/useHintSilence';
import { ALL_ACCOUNTS_FEATURE_ID, ALL_ACCOUNTS_ROUTE } from '@/features/contextHints/contextHintConstants';

/** H1 — a structural row, not a nudge: permanent, no ✕, only the demo account hides it. */
const ALL_ACCOUNTS_ROW: HintCandidate = {
  id: 'allAccountsSwitcher',
  slot: 'switcherMenu',
  subject: '-',
  write: false,
  permanent: true,
};


const ACCOUNT_TYPE_ICONS: Record<AccountType, keyof typeof Ionicons.glyphMap> = {
  personal: 'person-outline',
  business: 'briefcase-outline',
  shared: 'people-outline',
  investment: 'trending-up-outline',
  trip: 'briefcase-outline',
};

export function AccountSwitcher({
  compact = false,
  showCurrency = true,
  maxTriggerWidth,
  desktop = false,
  shrinkable = false,
}: {
  compact?: boolean;
  /**
   * Let the trigger shrink below its width cap in a crowded row (its label truncates with an
   * ellipsis), so the controls to its right can never be pushed off-screen. Off by default:
   * only the phone hero and tab header, whose right cluster grew a search button, opt in.
   */
  shrinkable?: boolean;
  /** Hide the inline currency symbol when a separate CurrencyPill sits next to the switcher. */
  showCurrency?: boolean;
  /**
   * Override the trigger's width cap, for a caller whose bar has room to
   * spare.
   *
   * Optional and unset by default, so every existing call site — including
   * BOTH phone ones, the home hero and the tab header — renders exactly as
   * before. The caps themselves are unchanged: `compact` still means 110 and
   * the full trigger still means 140, because those exist for phone headers
   * where horizontal space is genuinely scarce.
   *
   * It exists because `WebTopBar` inherited `compact` for its type scale and
   * got the phone's width cap with it, truncating a perfectly ordinary
   * account name to "Investm…" on a bar with a `flex: 1` spacer and hundreds
   * of pixels going spare. Raising the shared cap would have changed the
   * phone; a caller-supplied override cannot.
   */
  maxTriggerWidth?: number;
  /**
   * Desktop web only: size and right-anchor the menu panel under `WebTopBar`,
   * and use a raw `<div>` scrim instead of a `Pressable`.
   *
   * Defaults to `false`, so BOTH phone call sites — the home hero and the tab
   * header — render byte-identically to before. The `desktop?: boolean`
   * defaulting to false is the design language's own convention for a
   * component both platforms render (`InflationIndexSection`): the mobile call
   * site passes nothing and therefore keeps its layout by construction rather
   * than by discipline.
   *
   * **The `<div>` below is unreachable from native, structurally.** Only
   * `WebTopBar` passes this prop, `WebTopBar` is imported only by
   * `WebShell.web.tsx`, and native's `WebShell.tsx` is a real no-op that
   * imports neither — so on a phone this branch is dead code that React Native
   * never evaluates, not a runtime `Platform` check that could be reached.
   */
  desktop?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [pastTripsExpanded, setPastTripsExpanded] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const closeMenu = () => {
    setVisible(false);
    setCurrencyOpen(false);
  };
  const { t } = useTranslation();
  const { accounts, currentAccountId, switchAccount, ensureAccountsLoaded } = useAccountStore();
  const { loadCategories } = useCategoryStore();
  const { loadWallet } = useWalletStore();
  const { loadBudgets } = useBudgetStore();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const currentAccount = accounts.find((a) => a.id === currentAccountId);

  // Archived trips get their own collapsible section below the main list
  // (they're read-only — TripArchivedGuard blocks writes server-side — but
  // still switchable so members can review old spend).
  const visibleAccounts = accounts.filter((a) => a.tripStatus !== 'archived');
  const archivedTripAccounts = accounts.filter((a) => a.tripStatus === 'archived');

  const user = useAuthStore((s) => s.user);
  const setCurrency = useAuthStore((s) => s.setCurrency);
  const currencyCode = (user?.currencyCode || 'USD') as Currency;

  // H1: shown from two counted accounts — the set the all-accounts screen sums (archived trips and
  // the device exclusion list left out, viewer accounts kept).
  const hintSilence = useHintSilence();
  const showAllAccountsRow =
    visible &&
    countedAccounts(accounts, resolveExcludedAccounts(user?.id, accounts)).length >= 2 &&
    !isSilenced(ALL_ACCOUNTS_ROW, hintSilence);

  const openAllAccounts = () => {
    closeMenu();
    // Opening it counts as opening the feature, as from the "For you" card (`openForYou`).
    useFeatureVisitStore.getState().markVisited([ALL_ACCOUNTS_FEATURE_ID]);
    router.push(ALL_ACCOUNTS_ROUTE);
  };

  const handleSwitch = async (accountId: string) => {
    closeMenu();
    if (accountId === currentAccountId) return;
    await switchAccount(accountId);
    // Reload all data for the new account. hydrateTransactions serializes
    // expenses→incomes to avoid SQLite contention; other stores run in parallel.
    await Promise.all([hydrateTransactions(), loadCategories(), loadWallet(), loadBudgets()]);
  };

  const handleTriggerPress = () => {
    // Always open the menu so the currency control is reachable even with a
    // single account. Account management is the "Manage accounts" button inside.
    setVisible(true);
    // On web the list is rebuilt from the server on every page load, so a
    // single failed `GET /accounts` leaves this menu empty for the rest of the
    // session — and this menu is the only place a user would go to fix that.
    // A no-op whenever the list is already there (i.e. always, on native).
    void ensureAccountsLoaded();
  };

  const renderAccountRow = (item: (typeof accounts)[number]) => {
    const isActive = item.id === currentAccountId;
    return (
      <TouchableOpacity
        key={item.id}
        style={[styles.accountItem, isActive && styles.accountItemActive]}
        onPress={() => handleSwitch(item.id)}
      >
        <View style={styles.accountIcon}>
          <Ionicons
            name={ACCOUNT_TYPE_ICONS[item.type]}
            size={20}
            color={isActive ? theme.colors.primary : theme.colors.textSecondary}
          />
        </View>
        <View style={styles.accountInfo}>
          <View style={styles.accountNameRow}>
            {item.type === 'trip' && (
              <Ionicons
                name="briefcase-outline"
                size={13}
                color={theme.colors.textTertiary}
                style={styles.tripNameIcon}
              />
            )}
            <Text
              style={[styles.accountName, isActive && styles.accountNameActive]}
              numberOfLines={1}
            >
              {item.name}
            </Text>
          </View>
          <Text style={styles.accountType}>{t(`accounts.types.${item.type}`)}</Text>
          {item.type === 'trip' && item.tripStatus === 'active' && (
            <TouchableOpacity
              onPress={() => {
                closeMenu();
                router.push(`/trip/${item.id}/settle-up`);
              }}
            >
              <Text style={styles.tripBadge}>
                {t('trip.daysLeft', { count: getTripDaysLeft(item) ?? 0 })}
              </Text>
            </TouchableOpacity>
          )}
          {item.type === 'trip' && item.tripStatus === 'settling' && (
            <TouchableOpacity
              onPress={() => {
                closeMenu();
                router.push(`/trip/${item.id}/settle-up`);
              }}
            >
              <Text style={[styles.tripBadge, styles.tripBadgeUrgent]}>{t('trip.tripEnded')}</Text>
            </TouchableOpacity>
          )}
        </View>
        {isActive && <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />}
      </TouchableOpacity>
    );
  };

  return (
    <>
      <TouchableOpacity
        style={[
          styles.trigger,
          compact && styles.triggerCompact,
          maxTriggerWidth !== undefined && { maxWidth: maxTriggerWidth },
          shrinkable && styles.triggerShrinkable,
        ]}
        onPress={handleTriggerPress}
      >
        <Ionicons
          name={ACCOUNT_TYPE_ICONS[currentAccount?.type || 'personal']}
          size={compact ? 14 : 18}
          color={theme.colors.textInverse}
        />
        <Text style={[styles.triggerText, compact && styles.triggerTextCompact]} numberOfLines={1}>
          {currentAccount?.name || t('accounts.personal')}
        </Text>
        {showCurrency && (
          <Text style={[styles.triggerCurrency, compact && styles.triggerCurrencyCompact]}>
            {` · ${getCurrencySymbol(currencyCode)}`}
          </Text>
        )}
        <Ionicons name="chevron-down" size={compact ? 12 : 16} color={theme.colors.textInverse} />
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => closeMenu()}
      >
        <MenuScrim desktop={desktop} styles={styles} theme={theme} onDismiss={() => closeMenu()}>
          <View style={[styles.dropdown, desktop && styles.dropdownDesktop]}>
            <Text style={styles.dropdownTitle}>{t('accounts.switchAccount')}</Text>

            {showAllAccountsRow && (
              <TouchableOpacity
                style={styles.allAccountsRow}
                onPress={openAllAccounts}
                accessibilityRole="button"
              >
                <View style={styles.accountIcon}>
                  <Ionicons name="layers-outline" size={20} color={theme.colors.primary} />
                </View>
                <Text style={styles.allAccountsText} numberOfLines={2}>
                  {t('contextHints.allAccountsRow')}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            )}

            {/* The one part that scrolls. It holds everything that can grow, so the fixed rows
                below stay on screen and can never squeeze the accounts out (ABA-1056). */}
            <ScrollView style={styles.menuScroll}>
              {currencyOpen ? (
                <View style={styles.currencyChips}>
                  {SUPPORTED_CURRENCIES.map((c) => {
                    const active = c.code === currencyCode;
                    return (
                      <TouchableOpacity
                        key={c.code}
                        style={[styles.currencyChip, active && styles.currencyChipActive]}
                        onPress={() => {
                          closeMenu();
                          setCurrency(c.code);
                        }}
                      >
                        <Text style={[styles.currencyChipText, active && styles.currencyChipTextActive]}>
                          {c.code}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <>
                  {visibleAccounts.map(renderAccountRow)}

                  {archivedTripAccounts.length > 0 && (
                    <View style={styles.pastTripsSection}>
                      <TouchableOpacity
                        style={styles.pastTripsHeader}
                        onPress={() => setPastTripsExpanded((v) => !v)}
                      >
                        <Text style={styles.pastTripsTitle}>{t('trip.pastTrips')}</Text>
                        <Ionicons
                          name={pastTripsExpanded ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={theme.colors.textTertiary}
                        />
                      </TouchableOpacity>
                      {pastTripsExpanded && archivedTripAccounts.map(renderAccountRow)}
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            {/* Without the inline symbol a CurrencyPill stands next to the trigger, or the screen has
                no use for the display currency. Open, the chips take the accounts' place. */}
            {showCurrency && (
              <TouchableOpacity
                style={styles.manageButton}
                onPress={() => setCurrencyOpen((v) => !v)}
                accessibilityRole="button"
                aria-expanded={currencyOpen}
              >
                <Ionicons name="cash-outline" size={18} color={theme.colors.primary} />
                <Text style={styles.manageButtonText}>{`${t('accounts.displayCurrency')}: ${currencyCode}`}</Text>
                <Ionicons
                  name={currencyOpen ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={theme.colors.primary}
                />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.walletRow}
              onPress={() => {
                closeMenu();
                router.push(ACCOUNT_MENU_WALLET_ROW.route);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="wallet-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.manageButtonText}>{t(ACCOUNT_MENU_WALLET_ROW.labelKey)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.manageButton}
              onPress={() => {
                closeMenu();
                router.push('/account/list');
              }}
            >
              <Ionicons name="settings-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.manageButtonText}>{t('accounts.manage')}</Text>
            </TouchableOpacity>
          </View>
        </MenuScrim>
      </Modal>
    </>
  );
}

/**
 * The dismiss-on-click backdrop behind either menu.
 *
 * **On desktop it is a raw `<div>`, never a `Pressable`.** react-native-web
 * gives every `Pressable` a `tabIndex` attribute, and ANY tabindex — including
 * `-1` — makes an element a valid `.focus()` target, which is all RN's
 * `ModalFocusTrap` checks for when it walks for the first focusable
 * descendant. So a `Pressable` scrim is the trap's FIRST target and swallows
 * the focus that should land on a real control inside the panel. The design
 * language names this exactly and `ExpenseDialog` already solves it the same
 * way. A bare `<div>` with no tabindex is genuinely unfocusable, so the walk
 * skips it and recurses into the panel.
 *
 * The CSS mirrors `styles.overlay` axis for axis: RN's overlay is a column
 * flex container, so its `justifyContent` is the VERTICAL axis (top) and its
 * `alignItems` is the HORIZONTAL one (right) — hence `flexDirection: 'column'`
 * here rather than relying on the CSS default of `row`, which would silently
 * swap the two.
 *
 * Off desktop it is the exact `Pressable` that shipped, so the phone is
 * unchanged.
 */
function MenuScrim({
  desktop,
  styles,
  theme,
  onDismiss,
  children,
}: {
  desktop: boolean;
  styles: ReturnType<typeof createStyles>;
  theme: Theme;
  onDismiss: () => void;
  children: React.ReactNode;
}) {
  if (!desktop) {
    return (
      <Pressable style={styles.overlay} onPress={onDismiss}>
        {children}
      </Pressable>
    );
  }
  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        justifyContent: 'flex-start',
        // Clears the bar rather than the magic `60` the mobile overlay uses.
        paddingTop: TOP_BAR_HEIGHT + 4,
        // The bar's own horizontal padding, so the panel's right edge lines
        // up with the trigger that opened it. A shared constant, so no
        // measurement and no positioning math — and no third copy to drift.
        paddingRight: WEB_TOP_BAR_PADDING_X,
        backgroundColor: theme.colors.overlay,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Standalone display-currency pill for the home hero header. Opens the same
 * currency chips the AccountSwitcher menu offers; changes route through
 * authStore.setCurrency (single source of the optimistic/persist logic).
 * Currency is a user preference, not account-scoped — no canEdit gate.
 */
export function CurrencyPill({ compact = false }: { compact?: boolean }) {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const setCurrency = useAuthStore((s) => s.setCurrency);
  const currencyCode = (user?.currencyCode || 'USD') as Currency;

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, compact && styles.triggerCompact, styles.currencyPillTrigger]}
        onPress={() => setVisible(true)}
      >
        <Text style={[styles.triggerCurrency, compact && styles.triggerCurrencyCompact]}>
          {getCurrencySymbol(currencyCode)}
        </Text>
        <Ionicons name="chevron-down" size={compact ? 12 : 16} color={theme.colors.textInverse} />
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setVisible(false)}>
          <View style={styles.dropdown}>
            <Text style={styles.dropdownTitle}>{t('accounts.displayCurrency')}</Text>
            <View style={styles.currencyPillChips}>
              {SUPPORTED_CURRENCIES.map((c) => {
                const active = c.code === currencyCode;
                return (
                  <TouchableOpacity
                    key={c.code}
                    style={[styles.currencyChip, active && styles.currencyChipActive]}
                    onPress={() => {
                      setVisible(false);
                      setCurrency(c.code);
                    }}
                  >
                    <Text
                      style={[
                        styles.currencyChipText,
                        active && styles.currencyChipTextActive,
                      ]}
                    >
                      {c.code}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const createStyles = (theme: Theme) => ({
  trigger: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginLeft: theme.spacing[4],
    paddingHorizontal: theme.spacing[2.5],
    paddingVertical: theme.spacing[1.5],
    backgroundColor: 'rgba(255,255,255,0.2)' as const,
    borderRadius: theme.borderRadius.xl,
    maxWidth: 140,
    gap: theme.spacing[1],
  },
  triggerCompact: {
    marginLeft: 0,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[1],
    maxWidth: 110,
  },
  triggerShrinkable: {
    flexShrink: 1,
    minWidth: 0,
  },
  triggerText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textInverse,
    flexShrink: 1,
  },
  triggerTextCompact: {
    fontSize: 12,
  },
  triggerCurrency: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textInverse,
    fontFamily: fontFamilies.bold,
    flexShrink: 0,
  },
  triggerCurrencyCompact: {
    fontSize: 12,
  },
  currencyPillTrigger: {
    marginLeft: theme.spacing[2],
    maxWidth: undefined,
  },
  currencyPillChips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[5],
    paddingBottom: theme.spacing[3],
  },
  overlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-start' as const,
    paddingTop: 60,
  },
  // Desktop: a real width, replacing the horizontal margins. The full-width
  // band this fixes had a one-line cause — `dropdown` set `marginHorizontal`
  // and NO `width` and NO `maxWidth`, inside an overlay with
  // `justifyContent: 'flex-start'`, so the panel stretched to the viewport
  // minus 40px: an 1880px panel at 1920. It was never sized, only inset.
  // `maxHeight: '82%'` below already handles seven accounts, so the list needs
  // nothing.
  dropdownDesktop: {
    width: 340,
    marginHorizontal: 0,
  },
  dropdown: {
    marginHorizontal: theme.spacing[5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[1],
    maxHeight: '82%' as const,
    ...theme.shadows.lg,
  },
  dropdownTitle: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    paddingHorizontal: theme.spacing[5],
    marginBottom: theme.spacing[3],
  },
  accountItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[5],
  },
  allAccountsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  allAccountsText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.primary,
    flex: 1,
    marginRight: theme.spacing[2],
  },
  accountItemActive: {
    backgroundColor: theme.colors.primaryLight,
  },
  accountIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surfaceSecondary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    marginRight: theme.spacing[3],
  },
  accountInfo: {
    flex: 1,
  },
  accountName: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  accountNameActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  accountType: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[0.5],
  },
  accountNameRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  tripNameIcon: {
    marginRight: theme.spacing[1],
  },
  tripBadge: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[0.5],
  },
  tripBadgeUrgent: {
    color: theme.colors.danger,
    fontWeight: '600' as const,
  },
  pastTripsSection: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  pastTripsHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[2.5],
  },
  pastTripsTitle: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
  },
  manageButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: theme.spacing[1.5],
  },
  walletRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: theme.spacing[1.5],
  },
  manageButtonText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.primary,
  },
  menuScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  currencyChips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[3],
  },
  currencyChip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  currencyChipActive: {
    backgroundColor: theme.colors.primary,
  },
  currencyChipText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  currencyChipTextActive: {
    color: theme.colors.textInverse,
    fontWeight: '700' as const,
  },
});
