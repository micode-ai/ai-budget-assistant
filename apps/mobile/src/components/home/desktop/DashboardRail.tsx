import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { InvestmentCard, renderHomeWidget } from '@/components/home/HomeWidgetSwitch';
import { WidgetBoundary } from '@/components/home/WidgetBoundary';
import { FirstWeekCard } from '@/components/home/FirstWeekCard';
import { BackupReminderCard } from '@/components/home/BackupReminderCard';
import {
  ROUTE_EXPENSE_NEW,
  ROUTE_INCOME_NEW,
  ROUTE_RECEIPT,
  ROUTE_VOICE,
} from '@/features/dashboard/dashboardDialogs';
import { RailQuickLinks } from './RailQuickLinks';
import type { HomeWidgetContext } from '@/components/home/HomeWidgetContext';
import type { RailQuickLink } from '@/features/dashboard/railQuickLinks';
import type { FirstWeekCardState } from '@/features/firstWeek/firstWeekCard';
import type { FirstWeekOpenId } from '@/features/firstWeek/firstWeekSteps';
import type { WidgetKey } from '@/stores/widgetVisibilityStore';

/** Fixed rail COLUMN width (`docs/design/2026-09-05-dashboard-web.md`'s
 *  wireframe: "~300px, fixed") — each physical column is this wide,
 *  whether one or two columns are shown (round 6's second rail). Moved
 *  here from `DashboardDesktop.tsx` because this component now owns
 *  deciding how many physical columns to render, not just their contents. */
const RAIL_WIDTH = 300;

/** The five keys `FocusColumn` owns — excluded from the rail regardless of
 *  where the user has dragged them in `widgetOrder`. Round 6 added
 *  `wallets`, moved into the focus column as a fifth fixed slot (see
 *  `FocusColumn`'s own doc comment) — it is no longer ever a rail card,
 *  in either the one-rail or two-rail regime. */
const FOCUS_COLUMN_KEYS = new Set<WidgetKey>([
  'safeToSpend',
  'netProfit',
  'incomeExpenses',
  'monthlyBudget',
  'wallets',
]);

interface DashboardRailProps {
  ctx: HomeWidgetContext;
  widgetOrder: WidgetKey[];
  /** True at >= `SECOND_RAIL_MIN_WIDTH` (round 6, `webLayout.constants.ts`)
   *  — splits the widgetOrder-driven list across two 300px columns instead
   *  of one. Owns its own root element's width either way, so
   *  `DashboardDesktop` no longer wraps this component in a sizing `View`. */
  secondRailVisible: boolean;
  /**
   * The first-week card's state, from the ONE `useFirstWeekCard` call in
   * `DashboardDesktop`. `hidden` draws nothing — the hook decides whether the
   * card shows (window, role, dismissal, "all set" already seen), so this
   * component holds no opinion about what "done" means.
   */
  firstWeek: FirstWeekCardState;
  /** Draw the card's "invite your partner" line. */
  firstWeekPartner: boolean;
  /** Opens a step through `onOpenRoute`'s table (dialog or navigate). */
  onOpenFirstWeekStep: (id: FirstWeekOpenId) => void;
  /** Persists the ✕. */
  onDismissFirstWeek: () => void;
  /**
   * The non-capture quick actions, already resolved by
   * `resolveRailQuickLinks` — order, visibility, viewer and account-type
   * filtering all decided in `DashboardDesktop`, the same way the first-week
   * card's state is. An empty array means the card is not drawn at all,
   * which is the right answer for a user who turned every one of them off.
   */
  quickLinks: RailQuickLink[];
  /**
   * Open a route's destination — a dialog over the dashboard where one exists,
   * a navigation otherwise. Used by the quick-action card, the quick-links card
   * and (through `DashboardDesktop`) the first-week card.
   *
   * Required, and it takes a ROUTE rather than a dialog kind, so the decision
   * stays in `resolveDialogAction`'s single table and this component never
   * holds a second opinion about what a route opens. `DashboardDesktop` owns
   * the dialog slot because this rail is mounted in only one of its two
   * branches — a dialog held here would not exist at all in the first-run
   * branch, which offers the same actions.
   */
  onOpenRoute: (route: string) => void;
}

/**
 * Desktop web's fixed-width standing rail (`docs/design/2026-09-05-
 * dashboard-web.md`'s "The rail"; round 6 added a second physical column):
 * the fixed quick-action list (below), then the first-week card while the
 * user is in their first week, then the quick-links card (`RailQuickLinks` — the
 * non-capture quick actions), then `InvestmentCard` (investment accounts only —
 * its pre-existing "always first, outside `widgetOrder`" special case,
 * unchanged), then every remaining `WIDGET_KEYS` entry — everything except
 * the five now living in `FocusColumn` — in the user's own stored order,
 * filtered. Nothing else about that order changes.
 *
 * **This component belongs to the ordinary dashboard alone.** The loading and
 * first-run states are branched in `DashboardDesktop` and never mount a rail
 * at all — the first-run screen is one full-width composition, because a
 * standing column with nothing in it reads as a broken column rather than as
 * a preview of one.
 *
 * **Below `SECOND_RAIL_MIN_WIDTH`**: one 300px column, exactly as before
 * round 6 — quick actions, then the first-week card, then the quick links, then
 * `InvestmentCard`, then every rail widget in order, single-file.
 *
 * **At/above `SECOND_RAIL_MIN_WIDTH`**: two 300px columns. Quick actions,
 * the first-week card, the quick links and `InvestmentCard` stay fixed at the top
 * of the LEFT column only — quick actions is an action, not information, and per the
 * product owner it must not be pushed below the fold by whatever the user
 * has stacked into `widgetOrder`, nor by the first-week card, which is why the
 * card sits under it rather than over it; `InvestmentCard` was already
 * "always first" before round 6 and this keeps it that way. The `widgetOrder`-driven list is then split
 * ROW-MAJOR, alternating left/right (item 0 left, item 1 right, item 2
 * left, ...) over only the widgets that actually render something (a
 * currently-hidden widget consumes no column slot) — never column-major
 * (fill the whole left column, then the right). Column-major would bury the
 * user's own items 1-5 in one rail and 6-10 in the other, and their own
 * priority order — the entire point of a user-orderable list — would stop
 * being readable across the two columns.
 *
 * Reads the same whatever is in it: nearly empty just ends (no minimum
 * height, no filler content — the user's own choice to turn most widgets
 * off, same as a short sidebar); much longer than the focus column just
 * keeps going, because both columns live inside the SAME single `ScrollView`
 * (`DashboardDesktop`) — the shorter column simply ends and the page's one
 * scrollbar keeps moving. With two rail columns this can now be true of
 * either rail column independently — neither is padded to match the other.
 */
export function DashboardRail({
  ctx,
  widgetOrder,
  secondRailVisible,
  firstWeek,
  firstWeekPartner,
  onOpenFirstWeekStep,
  onDismissFirstWeek,
  quickLinks,
  onOpenRoute,
}: DashboardRailProps) {
  const { canEdit, currentAccountType, investmentSummary } = ctx;
  const styles = useStyles(createStyles);

  // De-dupe exactly like `DashboardMobile` — a duplicate key in the stored
  // order would render the same widget twice (doubled card + broken modal).
  const railKeys = [...new Set(widgetOrder)].filter((key) => !FOCUS_COLUMN_KEYS.has(key));

  const investmentEl =
    currentAccountType === 'investment' && investmentSummary ? <WidgetBoundary key="investment"><InvestmentCard ctx={ctx} /></WidgetBoundary> : null;

  // Rendered exactly as `DashboardMobile` renders them: the one widget that
  // used to need a `{ desktop: true }` option here (`financialHealth`, whose
  // breakdown panel becomes a centred dialog) now gets that from `SheetDialog`
  // reading the width itself. Filter
  // out the `null`s (hidden widgets) BEFORE any two-column split below — a
  // hidden widget must not consume a left/right slot, or a mix of
  // hidden/visible widgets could lopside the split (e.g. every visible one
  // landing in the same column) and defeat the reason for splitting at all.
  const railWidgets = railKeys
    .map((key) => renderHomeWidget(key, ctx))
    .filter((el): el is NonNullable<typeof el> => el !== null);

  const fixedTop = (
    <>
      {canEdit && <RailQuickActions onOpenRoute={onOpenRoute} />}
      {/* The first-week card outlives the first-run state, and here it sits
          BELOW the quick actions, not above them — the placement the old setup
          checklist it replaced was given by the product owner, against a
          deployed build where a card at the top pushed "+ Add Expense" down by
          roughly 150px. On the landing screen the primary action outranks a
          progress list. In the FIRST-RUN composition the same component is a
          full-width band instead, which is `FirstRunPanel`'s to place.

          It takes no `WidgetKey` and no slot — exactly as `InvestmentCard`
          does — and draws nothing when the hook says `hidden`.

          It stays inside `fixedTop`, which the two-rail branch renders into
          the LEFT column only — the column the quick actions are in. "Below
          the quick actions" has to mean below them in the same column; a
          card that drifted into the second rail at >= 1680px would be beside
          them, not below. */}
      <FirstWeekCard
        state={firstWeek}
        partner={firstWeekPartner}
        onOpenStep={onOpenFirstWeekStep}
        onDismiss={onDismissFirstWeek}
      />
      {/* The non-capture quick actions — see `RailQuickLinks` and the pure
          `railQuickLinks.ts` behind it.

          BELOW the first-week card, not above it. That card is transient (it
          disappears after the first week, a ✕, or "all set") and it is aimed at
          exactly the user who has not found anything yet, so it keeps the
          position it was moved into; this card is permanent, and for
          everyone past onboarding it sits directly under the capture card,
          which is where the shortcuts belong.

          Inside `fixedTop`, so at >= `SECOND_RAIL_MIN_WIDTH` it stays in the
          LEFT column with the capture card rather than drifting into the
          second rail, where "under the quick actions" would become "beside
          them". */}
      {quickLinks.length > 0 && <RailQuickLinks links={quickLinks} onOpenRoute={onOpenRoute} />}
      {/* Under the permanent cards: a rare nudge never pushes an action down. */}
      <BackupReminderCard suppressed={firstWeek.kind !== 'hidden'} />
      {investmentEl}
    </>
  );

  if (!secondRailVisible) {
    return (
      <View style={styles.rail}>
        {fixedTop}
        {railWidgets}
      </View>
    );
  }

  // Row-major alternate: even index -> left column, odd index -> right
  // column (see the doc comment above for why never column-major).
  const leftWidgets = railWidgets.filter((_, i) => i % 2 === 0);
  const rightWidgets = railWidgets.filter((_, i) => i % 2 === 1);

  return (
    <View style={styles.twoRailWrapper}>
      <View style={styles.rail}>
        {fixedTop}
        {leftWidgets}
      </View>
      <View style={styles.rail}>{rightWidgets}</View>
    </View>
  );
}

/**
 * The rail's own fixed, first item (design's "What the quick-action strip
 * becomes") — NOT sourced from `quickActionStore` at all: a small vertical
 * list, "+ Expense" as the one primary (filled) action, then Income / Scan
 * Receipt / Voice as three smaller secondary rows. Deliberately fixed and
 * not user-configurable — the product owner named these four specific
 * actions as part of the layout's own shape, not as a rendering of whatever
 * quick actions happen to be enabled on mobile (see the design's
 * Departures). Hidden for a viewer, same as the mobile strip — none of
 * these four actions is something a viewer can do.
 *
 * **All four open a dialog over the dashboard rather than navigating.** All
 * four routes are in `resolveDialogAction`'s table, and this component names
 * routes rather than dialogs so that table stays the only thing deciding. This
 * was the last surface still pushing: for a while the same action — "Scan a
 * receipt" — opened over the dashboard from the first-run panel on day one and
 * replaced the dashboard from this card on day two.
 */
function RailQuickActions({ onOpenRoute }: { onOpenRoute: (route: string) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.quickCard}>
      <TouchableOpacity
        style={styles.primaryButton}
        onPress={() => onOpenRoute(ROUTE_EXPENSE_NEW)}
        activeOpacity={0.8}
        accessibilityRole="button"
      >
        <Ionicons name="add" size={18} color={theme.colors.textInverse} />
        <Text style={styles.primaryButtonText}>{t('dashboard.addExpense')}</Text>
      </TouchableOpacity>
      <View style={styles.secondaryRow}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => onOpenRoute(ROUTE_INCOME_NEW)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Ionicons name="cash-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.secondaryButtonText} numberOfLines={2}>
            {t('incomes.addIncome')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => onOpenRoute(ROUTE_RECEIPT)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Ionicons name="camera-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.secondaryButtonText} numberOfLines={2}>
            {t('dashboard.scanReceipt')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => onOpenRoute(ROUTE_VOICE)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Ionicons name="mic-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.secondaryButtonText} numberOfLines={2}>
            {t('dashboard.voiceInput')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  // One physical rail column — `RAIL_WIDTH` fixed, never shrinks (the
  // focus column's own `flex:1, minWidth:0` is what absorbs any slack).
  // Used for both the single-rail case and each column of the two-rail
  // case (round 6).
  rail: {
    width: RAIL_WIDTH,
    flexShrink: 0,
  },
  // Round 6: holds the two 300px rail columns side by side, with the same
  // gap (`theme.spacing[5]` = 20) `DashboardDesktop`'s own layout row uses
  // between the focus column and the rail — verified against a real
  // deployed build's measured layout (`SECOND_RAIL_MIN_WIDTH`'s own comment
  // in `webLayout.constants.ts`).
  twoRailWrapper: {
    flexDirection: 'row' as const,
    gap: theme.spacing[5],
  },
  quickCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    gap: theme.spacing[3],
  },
  primaryButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[3],
  },
  primaryButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
  secondaryRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
  },
  secondaryButton: {
    flex: 1,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  secondaryButtonText: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
});
