# Screen captures — 12 screens before and after a change

*Hub: [mobile-app](../mobile-app.md)*

## What this is

One command that pictures 12 key screens of the web build in Polish and German, light and dark, phone
(390 px) and desktop (1280 px): 96 images, and a list of the ones that differ from the previous run. Use it
before and after a change to shared UI. It is a local tool, not a CI gate.

## Entry points

- `apps/mobile/scripts/capture-screens.mjs` — build, browser, captures, comparison
- `apps/mobile/scripts/capture-screens-data.mjs` — the screen list and the sample data

```bash
cd apps/mobile
npm run screens                # first run builds the web app
npm run screens -- --build     # rebuild after changing the app
npm run screens -- --only home,goals --lang pl --theme dark --size phone
```

Output goes to `apps/mobile/.screens/` (ignored by git); open `index.html` there. A full run takes one to
two minutes without the build. It needs Chrome or Edge and Node 22+, no npm packages.

## Invariants

**Sample data only.** Every API request is answered inside the browser, and the browser can resolve no host
but localhost. The build carries the production API address, because Metro caches inlined `EXPO_PUBLIC_*`
values, so changing the variable is not a safeguard.

**Every screen is a full page load.** `history.pushState` with a synthetic `popstate` leaves Expo Router on
the same screen; that version produced 96 pictures of the dashboard and reported no problem. The run
therefore reports a page that ended on another address.

**Only the current page's requests count as pending.** A request cut off by leaving a page never reports its
end, and counting it stalls every later screen for 30 seconds.

**The clock is fixed** and the caret is hidden, so the same code gives the same picture.

**A new endpoint on a captured screen needs a sample answer**, or the run lists it as missing.

## Known gaps

- Web only: a native header, keyboard or safe area is not covered.
- Under load an image of the expense form occasionally differs between two runs of the same code. Repeat
  with `--only expense-new` before looking for a cause.

## History

[ABA-1128](https://github.com/micode-ai/ai-budget-assistant/issues/1171) — introduced with the lint rule in [shared-ui-primitives](shared-ui-primitives.md). Its first runs found
that the goals page claimed "no goals yet" after a reload on web: it loaded once, before the account was
known, and the store dropped the answer.
