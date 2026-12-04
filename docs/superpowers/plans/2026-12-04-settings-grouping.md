# Settings Grouping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Settings shows the same seven headed groups on phone and desktop, with the money tools first, a Help row and a phone Groups row; no row is removed.

**Architecture:** A new pure module `settingsGroups.ts` owns the group order, header label keys and an order-preserving `groupInOrder` helper. The desktop registry gains a `group` on every entry and is reordered to the spec. The phone hub's rows move out of the component into a pure `settingsHubRows.ts` (each row also carries a `group`), so a test can pin phone ↔ desktop parity; the component maps them and keeps badge / dot / share-action wiring by key.

**Tech Stack:** Expo / React Native, TypeScript, Jest, i18next (11 locales).

**Spec:** `docs/superpowers/specs/2026-12-04-settings-grouping-design.md`

## Global Constraints

- Group order: `tools`, `account`, `personalise`, `capture`, `data`, `help`, `share` (+ desktop-only `admin`, last, admin users only — planner's call, the spec does not place the admin link).
- Nothing is removed from Settings; feature-flagged rows keep their flags (`inboundMail`, `publicApi`); `ENTRY_POINT_ONLY_ROUTES` unchanged.
- Phone: profile card + pending-sync chip on top, admin card + logout at the bottom — unchanged.
- New i18n keys go into all 11 locales (`en de es fr pl ru ua be nl pt br`) — use the `i18n-add-strings` skill.
- Typography (ABA-894/897): text styles set a Montserrat family via `theme.textStyles.*` / `theme.fonts.*`, never `fontWeight`; literal sizes only from `FONT_SIZE_STEPS`. Colours from theme tokens.
- `src/` never imports from `app/`.

## Review Focus

1. A group whose only rows are feature-flagged off (or admin-only for a non-admin) must not render an empty header → `groupInOrder` omits empty groups; test in Task 1.
2. Purchase-requests badge, support unread dot and the share-app action must still work after the phone rows become data → keyed wiring in Task 3, manual check in Task 4.
3. Desktop row selection: a pane row stays current+inert, a link row always pressable, after the divider is removed → existing `isCurrentSelection` tests must stay green (Task 2).
4. Long group headers (de/pl/ru) must not wrap the header row → `numberOfLines={1}` on headers (Tasks 3, 2's nav).
5. Phone and desktop drifting apart later → parity test in Task 3.

---

### Task 1: Group model and the desktop registry

**Files:**
- Create: `apps/mobile/src/features/settings/settingsGroups.ts`
- Modify: `apps/mobile/src/features/settings/settingsRegistry.ts` (entry type, `SETTINGS_ENTRIES` order + `group`, new `help` link, header comment)
- Test: `apps/mobile/src/features/settings/__tests__/settingsGroups.test.ts` (new), `apps/mobile/src/features/settings/__tests__/settingsRegistry.test.ts`

**Interfaces:**
- Produces (settingsGroups.ts):
  - `export const SETTINGS_GROUPS = ['tools','account','personalise','capture','data','help','share','admin'] as const;`
  - `export type SettingsGroupKey = (typeof SETTINGS_GROUPS)[number];`
  - `export const SETTINGS_GROUP_LABEL_KEYS: Record<SettingsGroupKey, string>` → `'settingsGroups.<key>'`
  - `export function groupInOrder<T extends { group: SettingsGroupKey }>(items: readonly T[]): { group: SettingsGroupKey; items: T[] }[]` — groups in `SETTINGS_GROUPS` order, items keep input order, empty groups omitted.
- Produces (registry): `SettingsEntryBase.group: SettingsGroupKey` (required); `SettingsLinkKey` gains `'help'`.

- [ ] **Step 1: Write failing tests** in `settingsGroups.test.ts`:
  - `groupInOrder` returns groups in `SETTINGS_GROUPS` order for shuffled input, keeps item order within a group, omits a group with no items (`groupInOrder([{group:'share'},{group:'tools'}]).map(g=>g.group)` → `['tools','share']`).
  - every `SETTINGS_GROUP_LABEL_KEYS` value exists in `en` (reuse the `resolve`-by-dotted-key helper pattern from `settingsRegistry.test.ts`).

  In `settingsRegistry.test.ts` add:
  ```ts
  it('draws the spec groups in the spec order', () => {
    const drawn = groupInOrder(SETTINGS_ENTRIES).map((g) => [g.group, g.items.map((e) => e.key)]);
    expect(drawn).toEqual([
      ['tools', ['wallet', 'subscriptions', 'shoppingList', 'purchaseRequests', 'groups']],
      ['account', ['profile', 'accounts', 'subscription', 'security']],
      ['personalise', ['appearance', 'widgets', 'notifications', 'ai']],
      ['capture', ['import', 'bots', 'emailReceipts', 'connectedApps']],
      ['data', ['categories', 'merchants', 'products', 'tags', 'projects', 'children', 'vehicles', 'pets', 'data', 'developers']],
      ['help', ['help', 'support', 'whatsNew', 'about']],
      ['share', ['referral', 'shareApp']],
      ['admin', ['admin']],
    ]);
  });
  it('declares SETTINGS_ENTRIES already in drawing order', () => {
    expect(SETTINGS_ENTRIES.map((e) => e.key)).toEqual(groupInOrder(SETTINGS_ENTRIES).flatMap((g) => g.items.map((e) => e.key)));
  });
  it('links Help to the help center', () => {
    expect(SETTINGS_ENTRIES.find((e) => e.key === 'help')).toMatchObject({ kind: 'link', route: '/help', labelKey: 'help.title', group: 'help' });
  });
  ```
  Update `records which entries are panes today` to the new pane order: `['profile','accounts','security','appearance','widgets','notifications','ai','bots','emailReceipts','connectedApps','categories','merchants','products','tags','projects','children','vehicles','pets','data','developers','about']`.

- [ ] **Step 2: Run** `cd apps/mobile && npx jest src/features/settings` — expect FAIL (module missing / order mismatch).
- [ ] **Step 3: Implement** `settingsGroups.ts`; add `group` to `SettingsEntryBase`; add `{ kind: 'link', key: 'help', labelKey: 'help.title', route: '/help', group: 'help' }`; reorder `SETTINGS_ENTRIES` to the drawing order above, giving each entry its group. Rewrite the registry header's "deliberately has no group headers" / "panes above, links below a divider" paragraphs: groups decide position, the outbound arrow alone distinguishes a link. Keep `ENTRY_POINT_ONLY_ROUTES`.
- [ ] **Step 4: Add the `settingsGroups.*` keys** (`tools`, `account`, `personalise`, `capture`, `data`, `help`, `share`, `admin`) to all 11 locales via `i18n-add-strings`. English: "My tools", "Account", "Personalise", "Capture & connect", "Data", "Help", "Share", "Admin". Russian: «Мои инструменты», «Аккаунт», «Персонализация», «Ввод и подключения», «Данные», «Помощь», «Поделиться», «Админ».
- [ ] **Step 5: Run** `npx jest src/features/settings src/i18n` — expect PASS (incl. locale parity).
- [ ] **Step 6: Commit** `git commit -m "ABA-<N> Group the settings registry"` (step commits are squashed into one ABA commit before push).

### Task 2: Desktop left pane draws group headers

**Files:**
- Modify: `apps/mobile/src/components/settings/SettingsNav.tsx`

**Interfaces:**
- Consumes: `groupInOrder`, `SETTINGS_GROUP_LABEL_KEYS` (Task 1); existing `visibleSettingsEntries`, `isCurrentSelection`, `SettingsNavRow`.

- [ ] **Step 1: Replace the panes/divider/links blocks** with `groupInOrder(entries).map(({group, items}) => <header/> + items.map(renderRow))`. Header: `t(SETTINGS_GROUP_LABEL_KEYS[group])`, uppercase, `theme.textStyles` caption-sized style, `textTertiary`, `numberOfLines={1}`, `accessibilityRole="header"`, top spacing between groups. Drop the `divider` style and the "two blocks, one divider" comment; keep the outbound-arrow logic per row untouched.
- [ ] **Step 2: Run** `npx jest src/features/settings src/components/__tests__ src/__tests__/fontFamilyGuard.test.ts src/__tests__/fontSizeScaleGuard.test.ts` and `npm run typecheck` (from `apps/mobile`) — expect PASS.
- [ ] **Step 3: Commit.**

### Task 3: Phone hub renders groups from a pure row list

**Files:**
- Create: `apps/mobile/src/features/settings/settingsHubRows.ts`
- Modify: `apps/mobile/src/components/settings/SettingsHubMobile.tsx`
- Test: `apps/mobile/src/features/settings/__tests__/settingsHubRows.test.ts`

**Interfaces:**
- Consumes: `SettingsGroupKey`, `groupInOrder`, `SETTINGS_GROUP_LABEL_KEYS` (Task 1); `SETTINGS_ENTRIES`, `SettingsEntryKey`, `SettingsFeatureKey` (registry).
- Produces:
  ```ts
  export type PhoneHubRowKey = SettingsEntryKey | 'referenceData';
  export interface PhoneHubRow {
    key: PhoneHubRowKey; group: SettingsGroupKey; icon: string /* Ionicons name */;
    labelKey: string; descriptionKey: string; route: string;
    requiresFeature?: SettingsFeatureKey; action?: 'shareApp'; iconColor?: string;
  }
  export const PHONE_HUB_ROWS: readonly PhoneHubRow[];
  export function visiblePhoneHubRows(features: SettingsFeatures): readonly PhoneHubRow[];
  ```

- [ ] **Step 1: Write failing tests:**
  - `groupInOrder(PHONE_HUB_ROWS)` keys equal: tools `wallet, subscriptions, shoppingList, purchaseRequests, groups`; account `profile, accounts, subscription, security`; personalise `appearance, widgets, notifications, ai`; capture `import, bots, emailReceipts, connectedApps`; data `referenceData, data, developers`; help `help, support, whatsNew, about`; share `referral, shareApp`. No `admin` group.
  - parity: for every phone row whose key is a registry key, the registry entry has the same `group` and `route`, and the same `requiresFeature`.
  - `visiblePhoneHubRows({})` hides `emailReceipts`, `connectedApps`, `developers`; `{inboundMail:true, publicApi:true}` shows them.
  - every `labelKey`/`descriptionKey` exists in `en`.
- [ ] **Step 2: Run** `npx jest src/features/settings/__tests__/settingsHubRows.test.ts` — FAIL.
- [ ] **Step 3: Implement `settingsHubRows.ts`** carrying today's icons/label/description keys verbatim from `SettingsHubMobile.tsx` (Plan keeps `iconColor: '#4ECDC4'`; share row `route: 'share-app'`, `action: 'shareApp'`). New rows: `groups` — icon `people-circle-outline`, `labelKey: 'groups.title'`, `descriptionKey: 'groups.settingsSubtitle'`, route `/groups`; `help` — icon `help-circle-outline`, `labelKey: 'help.title'`, `descriptionKey: 'settingsNav.helpDesc'`, route `/help`. Add both new description keys in 11 locales (en: "Split ongoing costs with friends", "Guides and answers to common questions"; ru: «Общие расходы с друзьями», «Инструкции и ответы на частые вопросы»).
- [ ] **Step 4: Rewrite the hub's render**: one small uppercase header + one card per group from `groupInOrder(visiblePhoneHubRows(features))`; badge when `key === 'purchaseRequests' && pendingCount > 0`; dot when `key === 'support' && supportUnread`; `action === 'shareApp'` → `shareApp(t)`, else `router.push(route)`. Keep the store effects, profile card, pending-sync chip, admin card, logout. Replace the "all 20 rows, one card … if this rendering changes, that is a bug" comment with the grouping rule and a pointer to `settingsHubRows.ts`.
- [ ] **Step 5: Run** `npx jest src/features/settings src/i18n src/__tests__` and `npm run typecheck` — PASS.
- [ ] **Step 6: Commit.**

### Task 4: Verify in the app, docs, finish

**Files:**
- Modify: `docs/wiki/features/settings-desktop-shell.md`, `user_docs/<lang>/` settings section (11 locales) via the `finish-aba-task` skill

- [ ] **Step 1: Run** `npm run dev:web` (root) and check at 390px and 1280px widths: seven headers in order, Groups and Help rows open `/groups` and `/help`, purchase-requests badge and support dot still show, Share app opens the share sheet (web: no crash), a desktop pane row is highlighted and inert, link rows keep the outbound arrow. Screenshot both widths.
- [ ] **Step 2: Run** `npm run lint && npm run typecheck && npx jest` in `apps/mobile` — PASS.
- [ ] **Step 3: Finish** with the `finish-aba-task` skill: ABA issue, wiki page update (groups replace the panes/divider/links split; phone hub rows live in `settingsHubRows.ts` with a parity test), log line, user docs. Squash into one `ABA-<N> Group settings into labelled sections` commit; do not push without approval.
