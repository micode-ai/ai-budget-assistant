# Web build and hosting

*Hub: [mobile-app](../mobile-app.md)*

## What this is

The Expo app also builds for the browser. That build is a real product — `app.ai-budget.pl` — not
a preview, and it ships on every push to `development`. This page covers the platform split in the
source, how the bundle is built, and the two nginx containers that serve it alongside the
marketing site.

## Entry points

- `scripts/build-web.sh` — `expo export --platform web` → `apps/mobile/dist/`
- `.github/workflows/web-deploy.yml` — builds on the runner, rsyncs to the VPS
- `apps/mobile/scripts/inject-pwa-tags.js` — PWA tags, called from `build-web.sh`
- `apps/mobile/public/manifest.webmanifest` — copied verbatim into `dist/`
- Platform variants: `secureStorage.web.ts`, `db/client.web.ts`, `useBiometric.web.ts`

Runbook: `docs/ops/web-deploy.md`.

## Key concepts

**Platform splits are per file, never per route.** A `.web.tsx` / `.web.ts` sibling replaces the
native module in the web bundle. `secureStorage` uses `localStorage`, `db/client.web.ts` is an
in-memory mock, `useBiometric` is a no-op. `expo-notifications`,
`react-native-android-widget` and `expo-screen-orientation` are guarded by `Platform.OS === 'web'`
or a platform file.

**A red suite stops the deploy (ABA-1109).** `web-deploy.yml` calls `mobile-quality.yml` (lint, typecheck, unit
tests) and its deploy job needs it, which adds about five minutes to every push, documentation included.
`mobile-quality.yml` has no trigger on `development`: the deploy already runs it there.

**Two containers, one reverse proxy.** `ai-budget-app-prod` serves the SPA at
`app.ai-budget.pl` from `/opt/ai-budget-app/html`; `ai-budget-web-prod` serves the apex
`ai-budget.pl` (marketing landing, blog, help) from `/opt/ai-budget-web/html`. Both sit behind the
shared `shared-nginx`, whose config lives at `/opt/shared-nginx/conf.d/ai-budget.conf`. The apex is
canonical: `www` has its own 443 block that 301s to it.

**`web-deploy.yml` has two rsync targets** — the SPA bundle to the app container's root, and the
assembled apex tree (landing + `/blog` + `/help` + sitemap/robots) to the web container's. It
**copies the committed `site/` trees and never runs the generators**.

**Compression and caching live in two places, neither in the repo.** The SPA container's
`/opt/ai-budget-app/default.conf` gzips JS/JSON/CSS/SVG/manifest/TTF and serves `/_expo/` and
`/assets/` as `public, max-age=31536000, immutable` (every file there is content-hashed); the
`api.ai-budget.pl` server block in `shared-nginx` gzips `application/json` only. Before 2026-12-03
neither did: the 19.2 MB bundle went out raw (now 4.1 MB on the wire), and the `/_expo/` prefix
rule was silently beaten by the extension regex, so the bundle was cached 30 days instead of
immutably. The app's block is kept in `docs/ops/ai-budget-app.nginx.conf`, the API's in `docs/ops/web-deploy.md`.

**Scripts go out in brotli (ABA-1120).** `apps/mobile/scripts/compress-web.js` writes `<file>.js.br` during the build,
because the nginx image has no brotli module; the app's block hands the file out when the browser accepts
it, and gzips otherwise. The main script is 1.51 MB instead of 2.05 MB. Splitting by route (`asyncRoutes`) was
measured on 2026-12-30 and left out: 1.62 MB in gzip, 1.27 MB with brotli, at the price of a load on the first visit
to every screen. The shared chunk stays 4.8 MB raw (reanimated, charts, English texts).

**What the main bundle carries.** Help text and the ten non-English locales are loaded on demand
(`src/help/useHelpContent.ts`, `src/i18n/localeLoaders.web.ts`) and Metro emits each as its own
chunk; the main bundle went from 19.2 MB to 7.6 MB raw (ABA-906). A static import of a
`help/content/<lang>.ts` or `i18n/locales/<lang>.ts` module from web code silently undoes it — the
export's file list (`npx expo export --platform web`) shows the chunks if it is intact.

**Start-up ([ABA-1112](https://github.com/micode-ai/ai-budget-assistant/issues/1155)).** `inject-pwa-tags.js` also puts a splash (`#boot-splash`) and four font preloads in the HTML,
so something shows at once instead of after the bundle. The splash lies behind the app (`z-index: -1`): whatever the
app draws covers it, an error screen too, and `useAppBootstrap` removes it. Web fonts are `public/fonts/*.woff2`
(399 KB against 1.33 MB of .ttf), listed in `theme/fontSources.web.ts`; the first screen waits for them 1.5 s at most.

## Invariants

**A deploy does not delete the hashed files of earlier builds at once** (ABA-1112). A tab opened before it still asks for
its own language, help and map chunks; the SPA fallback would answer with `index.html`. `web-deploy.yml` keeps
`_expo/static` and `assets` files for 14 days and uploads `index.html` last.

**Hashed-asset locations use `^~`.** nginx checks regex locations after a plain prefix match and
lets the regex win, so a bare `location /_expo/` loses to `location ~* \.(?:js|…)$` for every
bundle. `^~` stops the regex search.

**API gzip is JSON-only.** The API has no SSE (gzip would buffer it), and the HTML guest pages
(`s/`, `sl/`, `g/`) carry a cookie, so compressing them would open them to BREACH-style length
probing. Keep `gzip_types application/json` unless both of those change.

**`shared-nginx` has no `default_server`.** Any new `*.ai-budget.pl` host needs its own server
block or it silently lands on an unrelated site on the same box.

**The SPA is `noindex`.** `app.ai-budget.pl`'s block adds `X-Robots-Tag: noindex, nofollow`, and so
does `admin.ai-budget.pl`. Only the apex is indexable. The apex container uses
`try_files $uri $uri/ =404` with a real `404.html` — not the SPA fallback, which would produce soft
404s; the app container keeps `try_files … /index.html` for client routing.

**`docs/marketing` is gitignored**, so a newly generated asset needs `git add -f` or it 404s in
production while looking correct locally. `web-deploy.yml` carries a `test -f` guard for at least
one such asset after a badge shipped blank for two deploys.

**`app/+html.tsx` does not work here and must not be re-added.** With `web.output: "single"` —
the setting the nginx SPA fallback assumes — Expo SDK 54 renders its own shell and ignores that
file. Verified by building with `--clear` and diffing, not assumed. PWA tags are injected by a
script instead, which fails the build when `</head>` is absent, and `build-web.sh` greps the result
afterwards: a silent no-op would ship an app nobody can install.

**The PWA exists because there is no native iOS app.** "Add to Home Screen" is the only way an
iPhone gets an app-shaped AI Budget Assistant, so the manifest and icons are not decoration. The
manifest's `background_color: #000000` matches `expo-splash-screen.backgroundColor` in `app.json` so
launch does not flash; `orientation` is deliberately **omitted**, because `useOrientationLock`
already locks phones to portrait and unlocks tablets from JS, and a manifest value would fight it.
`apple-mobile-web-app-status-bar-style` is `default`, never `black-translucent` — translucent puts
content under the status bar, and the web layout has none of the native app's safe-area handling.

**Icons come in three shapes for three consumers**, all regenerated from `assets/icon.png` by
`apps/mobile/scripts/generate-web-icons.py`: `icon-192`/`icon-512` for the manifest;
`icon-maskable-512` scaled into the inner **80% safe zone**, because a maskable slot is cropped to
the launcher's shape and a full-bleed icon loses the top of the wallet; and `apple-touch-icon.png`
flattened opaque, because **iOS reads none of the manifest** — without that `<link>` an installed
shortcut uses a screenshot of the page as its icon.

**iOS has no install prompt, so the app explains it (ABA-645).** On an iPhone/iPad that is not
already running standalone, the phone dashboard shows `IosInstallCard` — Share → Add to Home Screen →
done — dismissible for `REPROMPT_DAYS` (14) via localStorage. The rules are pure helpers in
`src/features/install/iosInstall.ts` (tested): iPadOS is detected as `MacIntel` with touch, a
standalone launch is `navigator.standalone === true` or `(display-mode: standalone)`, and a social
in-app browser (Instagram, Facebook, TikTok…) gets "open in Safari first" instead of the steps,
because those webviews cannot add to the home screen. `IosInstallCard.tsx` is a real native no-op,
not a re-export of the `.web.tsx` (the `telemetry.ts` rule). It reports flow `ios_install`:
`started` when shown, `completed` once per session on a standalone iOS launch
(`features/web-telemetry.md`). The landing's own iOS handling is on `features/marketing-site.md`.

**A single-file bind mount does not survive `sed -i`.** `nginx.conf` is mounted as one file, so an
edit that replaces the inode leaves the container reading the old one — truncate in place. And
neither `nginx -s reload` nor `SIGHUP` reliably cycles the workers here; only
`docker restart shared-nginx` applied a config change, at the cost of 1–3 s across every site on
the box. `nginx -t` passing proves nothing about whether your edit landed — grep the file from
inside the container.

**On web, take photos inside the page — never through `<input capture>` on a path that must not
lose the photo (ABA-624).** On Android, `<input capture>` opens the separate camera app; while it is
in front Chrome may discard the backgrounded tab and reload it on return, so the photo — and any
half-filled form — vanishes before a request is sent. It depends on device memory, so it works on
the developer's phone and fails on a user's. Proven from production: no API request, a page
re-download and a new telemetry session ~12 s after the camera opened. Use
`src/features/camera/capturePhoto` (`.web.ts` shoots via getUserMedia in a DOM overlay; it falls
back to `<input capture>` only when the browser has no camera API). Receipt scanning still uses
the old path.

**Do not run `docker volume prune` or `docker image prune -a` on this host.** One Docker daemon is
shared with several unrelated projects; the volumes include the production database and
unused-but-tagged images are another project's rollback target.

**`<html lang>` follows the UI language.** The served `index.html` always says `lang="en"`; at
startup and on every i18next `languageChanged`, `src/i18n/index.ts` (web only, `Platform.OS` guard)
calls `applyDocumentLang` from `src/i18n/documentLang.ts`, which writes the BCP-47 tag (`ua`→`uk`,
`pt`→`pt-PT`, `br`→`pt-BR`, unknown→`en`; never raw `br`). Why: a page declared English that renders
Polish or Russian makes Chrome offer to translate it, and the translator rewrites text nodes React
owns — the next commit then throws `Failed to execute 'removeChild' on 'Node'` (React #11538), as
it did on the support screen. Screens that do their own translation also opt out with
`translate="no"` (`features/contact-developer.md`). Do not answer this crash with a global
`Node.prototype.removeChild` patch.

- **Browser inputs are allowed to shrink** (`apps/mobile/src/utils/webInputReset.web.ts`, ABA-1056). An `<input>`
  has an automatic minimum width that react-native-web does not reset, so a `flex: 1` field pushed its
  neighbours out of the card on a phone. Native layouts never show this; check a new form at 360px on web.

## Known gaps

- Offline-first flows are inert on web: `db/client.web.ts` returns `[]` for every read, so anything
  that gates on a local-row count behaves as if the account were empty. Several bugs have come from
  code that reads a persisted value on a path only native reaches.
- No service worker, so Chrome shows "Add to home screen" rather than an install prompt; iOS
  installs from the manifest alone, guided by the dashboard card (ABA-645). Deliberate: a naive shell-caching worker risks serving a stale
  JS bundle, and the web app has no offline story to cache for (no SQLite on web).
- Logging limits are set on the four compose-managed containers only; the two hand-created
  ai-budget web containers and `shared-nginx` have no `max-size`, and one had reached 244 MB.

## History

ABA-213 (static hosting) · ABA-234 (`www` → apex, cert expanded) · ABA-235 (web has no biometric,
so both the session-restore and the logout paths must gate token retention on
`Platform.OS !== 'web'` — otherwise a logout keeps tokens and the next refresh signs the user back
in) · ABA-269 (SPA moved to `app.ai-budget.pl`, apex became the marketing landing) · ABA-271 (real
404s, SPA noindex) · ABA-488 (PWA manifest and icons) · ABA-522 (the API rate limit that made cold
starts fail invisibly on web) · ABA-645 (iOS add-to-home-screen card and landing redirect; phase 2,
a native iOS app or not, is still open). · ABA-904 (gzip on the SPA container and API JSON, immutable caching of hashed assets — the bundle had gone out raw at 19.2 MB).
