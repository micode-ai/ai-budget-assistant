/**
 * The settings shell's left pane, declared once.
 *
 * Nothing in this repo renders a component in CI, so this file exists for the
 * same reason `src/features/expenses/desktopTable.ts` does: it is the only
 * place a mistake in the shell's structure can be caught before a human sees
 * it. The shell (`src/components/settings/SettingsShell.tsx`) reads it and
 * decides nothing on its own.
 *
 * ## The rule, from the design spec
 *
 * > If the screen's purpose is to change how the app behaves for you, it is a
 * > **pane**. If its purpose is to look at or act on your money, it is a
 * > **link**.
 *
 * A pane fills the right side and the URL becomes `/settings/x`. A link
 * navigates out of the shell entirely and the URL becomes `/wallet`. Position
 * is decided by the entry's `group` (see `settingsGroups.ts`), not by its kind:
 * panes and links mix within a group, and the outbound arrow alone is what
 * tells a link from a pane.
 *
 * ## Why an entry can be a link
 *
 * A destination can only be *hosted* as a pane once its screen has been extracted out of
 * `app/` — `src/` may not import from `app/`, so until the extraction lands
 * there is nothing for the pane to render. The spec's answer is that an entry
 * not yet extracted **stays a link**: the left pane is then complete and
 * honest from day one, every row does exactly what its arrow promises, and a
 * later wave flips one entry from `link` to `pane` and changes nothing else.
 *
 * That is the property to preserve. If a later wave has to change the shape of
 * an entry rather than one word of it, the shape was wrong.
 *
 * ## Which rows are destined to be panes
 *
 * `SettingsPaneKey` is that list — every screen that configures the app,
 * whether it lives under `app/settings/` or (like `tags/manage`,
 * `account/list` and `projects`) had to be extracted from elsewhere first. A
 * key is in it whether or not its entry is a pane yet, so `kind: 'pane'` is a
 * compile error for anything outside it: wave 4 cannot promote `tags/manage`
 * without first admitting, in this type, that it moved the file.
 */

import type { SettingsGroupKey } from './settingsGroups';

/**
 * `'form'` caps the pane's content at {@link SETTINGS_FORM_MAX_WIDTH},
 * left-aligned — never centred, since centred content inside a left-aligned
 * shell reads adrift. `'full'` uses the whole pane, which is what the three
 * list screens want.
 */
export type SettingsPaneWidth = 'form' | 'full';

/** A form does not want 900px of line length. */
export const SETTINGS_FORM_MAX_WIDTH = 720;

/**
 * The destinations that configure the app, and are therefore hostable as a
 * pane once extracted — most under `app/settings/`, plus three (`accounts`,
 * `tags`, `projects`) extracted from elsewhere in wave 4. Membership here is a
 * statement about the screen, not about whether it has been extracted yet.
 *
 * A const array rather than a bare union so the same fact exists at runtime:
 * it is the only thing that can distinguish "a settings route that will be a
 * pane" from "a settings route that will never be one" (`/settings/import` is
 * the latter), which is what lets a test insist every future pane decides its
 * content width before it lands.
 */
export const SETTINGS_PANE_KEYS = [
  'profile',
  'appearance',
  'ai',
  'widgets',
  'notifications',
  'bots',
  'emailReceipts',
  'security',
  'data',
  'categories',
  'merchants',
  'products',
  'about',
  'accounts',
  'tags',
  'projects',
  'children',
  'vehicles',
  'pets',
  'developers',
  'connectedApps',
] as const;

export type SettingsPaneKey = (typeof SETTINGS_PANE_KEYS)[number];

/**
 * Everything else the left pane offers. These are places you work, commerce and
 * announcement flows, or screens that live outside `app/settings/` — none of
 * them is a control panel, so none is ever hosted in the right pane.
 */
export type SettingsLinkKey =
  | 'wallet'
  | 'shoppingList'
  | 'purchaseRequests'
  | 'subscriptions'
  | 'groups'
  | 'import'
  | 'subscription'
  | 'help'
  | 'referral'
  | 'shareApp'
  | 'whatsNew'
  | 'support'
  | 'admin';

export type SettingsEntryKey = SettingsPaneKey | SettingsLinkKey;

interface SettingsEntryBase {
  /** Stable id. Also the `screen` a route hands to `SettingsRoute`. */
  key: SettingsEntryKey;
  /**
   * An i18n key that already exists in all eleven locales.
   */
  labelKey: string;
  /** Which labelled group of the left pane (and the phone hub) the row sits in. */
  group: SettingsGroupKey;
  /** Where the row goes. For a pane this is also the URL the shell shows. */
  route: string;
  /**
   * Rendered only for an admin, mirroring today's hub, which puts the admin
   * row in its own card behind `user.isAdmin`.
   */
  adminOnly?: boolean;
  /**
   * Rendered only while the named server feature is on (ABA-644: the inbound e-mail flag
   * answers 404 on every route when off, and the app learns that at runtime). `publicApi` works
   * the same way: with `PUBLIC_API_ENABLED` off `/developer/apps` and `/connected-apps` answer 404.
   */
  requiresFeature?: SettingsFeatureKey;
  /**
   * A row that runs something instead of navigating (the native share sheet). `route` is then
   * only a placeholder and is never pushed; the shell and the phone hub both check `action` first.
   */
  action?: 'shareApp';
}

/** Server-flagged features a settings row can depend on. */
export type SettingsFeatureKey = 'inboundMail' | 'publicApi';
export type SettingsFeatures = Partial<Record<SettingsFeatureKey, boolean>>;

export interface SettingsPaneEntry extends SettingsEntryBase {
  kind: 'pane';
  key: SettingsPaneKey;
  width: SettingsPaneWidth;
}

export interface SettingsLinkEntry extends SettingsEntryBase {
  kind: 'link';
  /**
   * Present on a settings screen that is destined to be a pane and has not
   * been extracted yet, absent on a destination that will never be hosted.
   * Declaring it up front is what makes the flip to `kind: 'pane'` a one-word
   * change that cannot forget to decide the cap — and the cap is the whole
   * reported defect.
   */
  width?: SettingsPaneWidth;
}

export type SettingsEntry = SettingsPaneEntry | SettingsLinkEntry;

/**
 * The four rows that have no other entry point anywhere in the app: none of
 * them has a top-bar tab, so the settings left pane is the only way to reach
 * them. They may not be dropped, and by the rule above they may not become
 * panes either.
 */
export const ENTRY_POINT_ONLY_ROUTES: readonly string[] = [
  '/wallet',
  '/shopping-list',
  '/purchase-requests',
  '/subscriptions',
];

/**
 * Declared in drawing order: the shell draws `groupInOrder(SETTINGS_ENTRIES)`, so groups follow
 * `SETTINGS_GROUPS` and rows follow this array within a group (a test pins that this array is
 * already in that order). Panes and links mix inside a group; a row rises from link to pane in
 * place the day its screen is extracted.
 */
export const SETTINGS_ENTRIES: readonly SettingsEntry[] = [
  // --- My tools: places you work. Links, permanently: they are in settings only because a
  //     phone has no room for more tabs. ---
  { kind: 'link', key: 'wallet', labelKey: 'settingsNav.wallet', route: '/wallet', group: 'tools' },
  { kind: 'link', key: 'subscriptions', labelKey: 'subscriptionManager.title', route: '/subscriptions', group: 'tools' },
  { kind: 'link', key: 'shoppingList', labelKey: 'shoppingList.title', route: '/shopping-list', group: 'tools' },
  { kind: 'link', key: 'purchaseRequests', labelKey: 'purchaseRequests.settingsTitle', route: '/purchase-requests', group: 'tools' },
  // Shared expense groups (ABA-646). A permanent door for a user who hid the
  // `groups` quick action; groups are not account-scoped, so no account gating.
  { kind: 'link', key: 'groups', labelKey: 'groups.title', route: '/groups', group: 'tools' },

  // --- Account ---
  { kind: 'pane', key: 'profile', labelKey: 'settingsNav.profile', route: '/settings/profile', width: 'form', group: 'account' },
  // Extracted from outside `app/settings/`, like `tags`/`projects` below, but identity-adjacent
  // (who you are, where the money lives) rather than a reference list.
  { kind: 'pane', key: 'accounts', labelKey: 'accounts.manage', route: '/account/list', width: 'form', group: 'account' },
  // Commerce flow rather than a control panel, so a link.
  { kind: 'link', key: 'subscription', labelKey: 'subscription.managePlan', route: '/subscription', group: 'account' },
  { kind: 'pane', key: 'security', labelKey: 'settingsNav.security', route: '/settings/security', width: 'form', group: 'account' },

  // --- Personalise ---
  { kind: 'pane', key: 'appearance', labelKey: 'settingsNav.appearance', route: '/settings/appearance', width: 'form', group: 'personalise' },
  { kind: 'pane', key: 'widgets', labelKey: 'settingsNav.widgets', route: '/settings/widgets', width: 'form', group: 'personalise' },
  { kind: 'pane', key: 'notifications', labelKey: 'settingsNav.notifications', route: '/settings/notifications', width: 'form', group: 'personalise' },
  { kind: 'pane', key: 'ai', labelKey: 'settingsNav.ai', route: '/settings/ai', width: 'form', group: 'personalise' },

  // --- Capture & connect ---
  // A wizard, not a screen: five files driven by `useImportStore`, with a
  // preview and a column mapper that are full-width workspaces. A wizard
  // inside a pane is a trap, so this one is a link permanently.
  { kind: 'link', key: 'import', labelKey: 'bankImport.title', route: '/settings/import', group: 'capture' },
  { kind: 'pane', key: 'bots', labelKey: 'settings.bots.title', route: '/settings/bots', width: 'form', group: 'capture' },
  { kind: 'pane', key: 'emailReceipts', labelKey: 'emailReceipts.title', route: '/settings/email-receipts', width: 'form', requiresFeature: 'inboundMail', group: 'capture' },
  // Public API: third-party apps connected to your accounts.
  { kind: 'pane', key: 'connectedApps', labelKey: 'connectedApps.title', route: '/settings/connected-apps', width: 'form', requiresFeature: 'publicApi', group: 'capture' },

  // --- Data: the reference-data group, in the order `app/settings/reference.tsx` (the sub-hub
  //     these rows are promoted out of, which dissolves on desktop only) lists them.
  //
  // The `width` is NOT uniform across the group, and the split is deliberate:
  // `categories`/`merchants`/`products` take `'full'` because their rows carry
  // three or four columns of content, while `tags`/`projects` are
  // single-column lists of short rows and take `'form'` — at `'full'` a
  // trailing action would sit ~800px from the label it belongs to.
  { kind: 'pane', key: 'categories', labelKey: 'settingsNav.categories', route: '/settings/categories', width: 'full', group: 'data' },
  { kind: 'pane', key: 'merchants', labelKey: 'settingsNav.merchants', route: '/settings/merchants', width: 'full', group: 'data' },
  { kind: 'pane', key: 'products', labelKey: 'settingsNav.products', route: '/settings/products', width: 'full', group: 'data' },
  { kind: 'pane', key: 'tags', labelKey: 'settingsNav.tags', route: '/tags/manage', width: 'form', group: 'data' },
  { kind: 'pane', key: 'projects', labelKey: 'settingsNav.projects', route: '/projects', width: 'form', group: 'data' },
  // Child costs: the account's children (names only), `'form'` like tags/projects.
  { kind: 'pane', key: 'children', labelKey: 'children.title', route: '/settings/children', width: 'form', group: 'data' },
  // Vehicles and what they cost in fuel (ABA-796): cards with three figures each, `'form'` like children.
  { kind: 'pane', key: 'vehicles', labelKey: 'vehicles.title', route: '/settings/vehicles', width: 'form', group: 'data' },
  // Pets and what they cost (ABA-831): cards with care dates, `'form'` like vehicles.
  { kind: 'pane', key: 'pets', labelKey: 'pets.title', route: '/settings/pets', width: 'form', group: 'data' },
  { kind: 'pane', key: 'data', labelKey: 'settingsNav.data', route: '/settings/data', width: 'form', group: 'data' },
  // Public API: the OAuth apps you registered as a developer. Last in the group, since
  // almost nobody needs it.
  { kind: 'pane', key: 'developers', labelKey: 'developerApps.title', route: '/settings/developers', width: 'form', requiresFeature: 'publicApi', group: 'data' },

  // --- Help ---
  // The public help center in the app. About keeps its own Help link too.
  { kind: 'link', key: 'help', labelKey: 'help.title', route: '/help', group: 'help' },
  // Contact the developer: a conversation, not a control panel, so a link permanently. Carries an
  // unread dot (developer replies not yet seen); `from=settings` is the route pattern it opens from.
  { kind: 'link', key: 'support', labelKey: 'support.title', route: '/support?from=settings', group: 'help' },
  { kind: 'link', key: 'whatsNew', labelKey: 'settingsNav.whatsNew', route: '/whats-new', group: 'help' },
  { kind: 'pane', key: 'about', labelKey: 'settingsNav.about', route: '/settings/about', width: 'form', group: 'help' },

  // --- Share ---
  { kind: 'link', key: 'referral', labelKey: 'referral.settingsTitle', route: '/referral', group: 'share' },
  // Opens the system share sheet with a tagged Play link; no screen behind it.
  { kind: 'link', key: 'shareApp', labelKey: 'shareApp.title', route: '/settings', action: 'shareApp', group: 'share' },

  { kind: 'link', key: 'admin', labelKey: 'admin.openPanel', route: '/admin', adminOnly: true, group: 'admin' },
];

export function isPaneEntry(entry: SettingsEntry): entry is SettingsPaneEntry {
  return entry.kind === 'pane';
}

export function isLinkEntry(entry: SettingsEntry): entry is SettingsLinkEntry {
  return entry.kind === 'link';
}

/**
 * The rows this user may see. Splitting admin out here rather than in the
 * shell keeps the one conditional row testable — a leak would otherwise be
 * invisible to everything in CI.
 */
export function visibleSettingsEntries(
  isAdmin: boolean,
  features: SettingsFeatures = {},
): readonly SettingsEntry[] {
  return SETTINGS_ENTRIES.filter(
    (entry) => (isAdmin || !entry.adminOnly) && (!entry.requiresFeature || features[entry.requiresFeature] === true),
  );
}

/**
 * The entry the shell may host for a given selection, or `undefined`.
 *
 * `undefined` for a link key is the load-bearing case: it is what stops the
 * shell swallowing the shopping list, and what keeps a link row out of the
 * selected state. `undefined` for an unknown key covers a stale bookmark,
 * which falls back to the no-selection pane rather than a blank one.
 */
export function resolveSettingsPane(key: string | undefined): SettingsPaneEntry | undefined {
  if (!key) return undefined;
  return SETTINGS_ENTRIES.find((entry): entry is SettingsPaneEntry => isPaneEntry(entry) && entry.key === key);
}

/**
 * Whether this row is the pane the shell is already showing.
 *
 * **Two things read one value, and that is the whole point.** It paints the
 * row's selected state, and it suppresses the row's press — because
 * `router.push` on the route you are already on stacks a *second copy of that
 * screen* rather than doing nothing, so re-selecting the open pane used to
 * leave two mounted instances of it, each with its own state. Deriving both
 * from here means a row cannot look current without also being inert, or be
 * inert without looking current.
 *
 * Only the row you are on is suppressed. Every other row still pushes, which
 * matters more than it looks: the selection IS the URL, so a real push is what
 * blurs the pane being left and focuses the one arriving, and that is what
 * keeps `useFocusEffect` alive in the panes that refresh on return. A fix that
 * stopped the route changing at all would kill that with nothing failing.
 *
 * Keyed by the registry key, never by the pathname. A pathname comparison
 * invites a prefix match, and `/settings/ai` is a prefix of the real and
 * unrelated `/settings/ai-usage-details` — which would mark the AI row current,
 * and therefore dead, on a screen that is not it.
 *
 * A link is never current: it navigates out of the shell, so the shell is never
 * showing it, and a link row has to stay pressable every single time.
 */
export function isCurrentSelection(
  entry: SettingsEntry,
  selectedKey: SettingsEntryKey | undefined,
): boolean {
  return isPaneEntry(entry) && entry.key === selectedKey;
}

/**
 * Whether the desktop shell hosts this route in its right pane — which is the
 * same question as "does this route already have a left pane telling the user
 * where they are, and what else there is".
 *
 * `app/_layout.tsx` asks it to decide `headerShown`, mirroring what
 * `app/(tabs)/_layout.tsx` already does with `headerShown: !isDesktopWeb`:
 * there `WebTopBar` replaces the per-screen header, here the settings shell
 * does. On a hosted route the stack header is not merely redundant — its back
 * arrow is a false promise, since it leaves settings entirely rather than
 * returning to the pane list that is already on screen.
 *
 * It answers from {@link SETTINGS_ENTRIES} and never from a second list, which
 * is the whole point: a later wave promoting one entry from `link` to `pane`
 * drops that screen's header with no edit in `app/_layout.tsx` at all, and —
 * just as load-bearing — a settings route that is STILL a link keeps its
 * header, because such a route renders as a full page on desktop with no pane
 * list beside it and would otherwise strand the user with no way back.
 *
 * Accepts either the expo-router screen name (`settings/appearance`) or the
 * registry's own route (`/settings/appearance`): the two differ only by the
 * leading slash, and a caller holding one should not have to know which.
 */
export function isShellHostedSettingsRoute(routeName: string): boolean {
  const route = routeName.startsWith('/') ? routeName : `/${routeName}`;
  return SETTINGS_ENTRIES.some((entry) => isPaneEntry(entry) && entry.route === route);
}

/**
 * Whether this pathname IS the settings root — the shell with nothing
 * selected.
 *
 * Asked by `WebTopBar`'s gear, which pushes `/settings`, for the same reason
 * {@link isCurrentSelection} is asked by a left-pane row: `router.push` onto
 * the route you are already on stacks a second copy rather than doing nothing,
 * and here that copy is a second whole shell, with its own `loadPendingCount`.
 * The gear is reachable from every desktop screen, so it hits this more often
 * than any single nav row can.
 *
 * **Exact, never a prefix, and this is the load-bearing half.** From
 * `/settings/ai` the gear is a real navigation — and today the only one back to
 * the overview pane, which holds the profile card and the ONLY sign-out button
 * on desktop web, with no left-pane row of its own. A `startsWith('/settings')`
 * guard would therefore go dead across the entire settings area and take
 * signing out with it, which is far worse than the duplicate it set out to
 * prevent.
 *
 * More than one spelling of the same place is accepted because expo-router has
 * produced an `/index` form before in this app: `sectionTitle` in that same top
 * bar already defends `'/index'` for the dashboard. A missed spelling only
 * leaves the duplicate, while a wrong match kills the button — so the tolerance
 * runs in the safe direction only.
 */
export function isSettingsRootPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '');
  return path === '/settings' || path === '/settings/index';
}

/** `undefined` means "no cap" — the pane's own width. */
export function paneContentMaxWidth(entry: SettingsPaneEntry): number | undefined {
  return entry.width === 'form' ? SETTINGS_FORM_MAX_WIDTH : undefined;
}
