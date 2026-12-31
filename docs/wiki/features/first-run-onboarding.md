# First-run onboarding

*Hub: [mobile-app](../mobile-app.md)*

## What this is

A brand-new user is routed once to a get-started screen — scan a receipt, type an expense, import
the last three months of a statement, voice, and on Android bank-notification capture — instead of
landing on an empty dashboard. **What leads depends on the device ([ABA-735](https://github.com/micode-ai/ai-budget-assistant/issues/773)).** The
phone and narrow web lead with a receipt scan, then manual entry: on a phone the statement file is
rarely at hand, import was the first transaction for 2 users ever against 33 typed and 14 scanned,
and scan-first users stayed longest. Desktop web keeps the import first (ABA-643): there the file is
on the same machine, and the post-import report ([bank-statement-import](bank-statement-import.md))
says where the money went and offers budgets and subscriptions on one tap. On web the same problem is solved as a dashboard
state rather than a screen.

## Entry points

- `apps/mobile/src/features/onboarding/shouldShowFirstRun.ts` — the pure predicate
- `apps/mobile/src/features/onboarding/resolveWebFirstRun.ts` — the three-valued web answer
- `apps/mobile/src/hooks/useFirstRunOnboarding.ts`
- `apps/mobile/app/get-started.tsx`
- `apps/mobile/src/db/expenseRepository.ts` — `countTransactions`
- `apps/mobile/src/features/onboarding/getStartedEntries.ts` — which entry leads and the order
  (`lead`: `'scan'` on the phone, `'import'` from `GetStartedDesktop`)
- `apps/mobile/src/components/onboarding/GetStartedMobile.tsx` — the entries; sets
  `importStore.origin` for the import
- `apps/mobile/src/features/import/importExit.ts` — where an import started here ends

## Key concepts

**A strict AND of four conditions:** the cold-start gate is open, the one-time flag is unseen, the
account has no transactions, and the user can edit. Viewers are excluded because they cannot create
a transaction at all.

**The trigger lives in `RootNavigator`,** deliberately not on the email-verification screen: Google
sign-in routes straight to the tabs and never passes through verification, so hanging it there would
silently exclude every Google sign-up.

**On web it is a dashboard state, not a screen.** One expense populates two cards while five others
keep reporting absence, so a separate screen only defers the problem.

## Invariants

**The notification question follows a saved expense, never the sign-in** ([ABA-1114](https://github.com/micode-ai/ai-budget-assistant/issues/1157), `features/notifications/notificationOffer.ts`).
The app says first what it will send, and only a yes opens the system dialog, which Android stops showing after two
refusals; at most two questions, two weeks apart. On Android the offer of bank-notification capture goes first (`askAfterExpense`, ABA-1127). At start `registerForPushNotifications()` never asks. On Android 13+ a
user with no saved expense therefore has no push token, and the next-day reminder reaches them by e-mail only.

**Count from SQLite, never from the stores.** The stores fill from SQLite only *after* the cold-start
gate opens, so an established user's in-memory list is empty for a moment on every cold start — long
enough to route them into onboarding on top of their own data. `useHydrationStore.isHydrating`
cannot substitute either: it is false both before hydration starts and after it ends, which is
exactly the window this check needs.

**Two guards keep an established user out, and both are load-bearing.** When the count comes back
> 0 the hook calls `markSeen()` itself — the flag is otherwise set only by the get-started screen's
own handlers, which an established user never visits, so before this it stayed false for the entire
installed base forever. And the whole check runs at most once per app session via a ref set when the
query is *issued*, which is what makes the account-switch path structurally unreachable: an account
the user has never opened has no local rows and counts zero.

**A failed count returns without marking seen.** It is not evidence either way, and burning the flag
on one transient SQLite error would cost a genuinely new user the screen forever.

**Web bails outright.** `db/client.web.ts` returns `[]` for every read, so the count is always zero
there and every established web user got the screen. Other SQLite-backed features degrade on web by
showing *less data*; this one degraded by interrupting the user with a screen whose premise is false.

**`resolveWebFirstRun` is three-valued (`wait | show | suppress`), not boolean.** A boolean cannot
express "we have not heard back", which is exactly what an offline first paint is — and would read
it as "brand-new user". The wait is bounded at ~5 s, after which the ordinary dashboard renders,
never the first-run state.

**`lastPullAt` is what makes a failed pull distinguishable from an empty account** at all.

**The destination after onboarding travels out-of-band.** `welcome.tsx` is a pricing screen despite
its name, and only the email-verification redirect routes through it. The flag is set
*synchronously before* navigating, because nothing orders a SQLite promise's continuation against
React committing a route change — a param-based hand-off could only narrow the window in which this
hook's param-less `router.replace` deletes the pricing screen from the registration funnel.

**Do not reintroduce `usePathname()` here.** `RootNavigator` renders a `<Stack.Screen>` for every row of
`src/navigation/routes.ts` with freshly allocated `options`, and that subscription re-rendered all of it on every
navigation in the app, on the JS thread during transition animations.

**Auto-advance fires on focus, not on the count change.** `finish()` is a global `router.replace`
and the entry screens are pushed on top, so acting immediately replaced the receipt screen underneath
its own open success alert.

**An import started from onboarding ends onboarding, not in settings.** `GetStartedMobile` (and the
web `FirstRunPanel`) set `importStore.origin = 'onboarding'` for the import entry; the import hub's
`reset()` deliberately does not clear it, and `exitImportFlow` — called by the report's Done/Not now
and by the small-import alert — marks seen and goes to `/welcome` or the tabs, the same destination
as `finish()`. Without it the user would land in Settings after their first import.

## Known gaps

- A restored device marks onboarding seen for a different reason — see
  [restore-credentials](restore-credentials.md).
- The web first-run state and the native screen are two implementations of one idea.

## History

The feature · ABA-643 (import leads, origin hand-off to the post-import report) · [ABA-735](https://github.com/micode-ai/ai-budget-assistant/issues/773) (the phone leads with a receipt scan) · ABA-507 (the web dashboard state, the setup checklist (since replaced by the first-week card, ABA-924), and the route-to-dialog
table it shares with the dashboard).
