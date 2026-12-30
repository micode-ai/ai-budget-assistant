#!/usr/bin/env bash
# Build the mobile app as a STATIC web bundle (Expo web export, SPA output).
#
# Output: apps/mobile/dist/ — plain static files (index.html + one JS bundle +
# assets). No running server needed; serve them from nginx (see
# docs/ops/web-deploy.md).
#
# The API the web app talks to is baked in AT BUILD TIME from EXPO_PUBLIC_API_URL.
# Defaults to production. Override to point the build at a local/staging API:
#   EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1 scripts/build-web.sh
#
# EXPO_PUBLIC_BUILD_SHA is optional and, when set, is appended to the version on
# the About screen as `1.26.0+a3f9c1e`. `web-deploy.yml` sets it to the commit
# being deployed; a local build normally leaves it unset.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/apps/mobile"

export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://api.ai-budget.pl/api/v1}"
echo "==> Building web bundle against API: $EXPO_PUBLIC_API_URL"

rm -rf dist
npx expo export --platform web

# `web.output: "single"` makes Expo render its own HTML shell and ignore
# app/+html.tsx, so the PWA tags are injected here instead. Everything in
# apps/mobile/public/ (manifest + icons) is copied into dist/ by the export.
node scripts/inject-pwa-tags.js dist/index.html
grep -q 'rel="manifest"' dist/index.html   || { echo "ERROR: PWA tags missing from dist/index.html" >&2; exit 1; }
grep -q 'id="boot-splash"' dist/index.html || { echo "ERROR: start-up splash missing from dist/index.html" >&2; exit 1; }
# Every preloaded font must exist, or the browser gets the SPA's index.html under a font URL.
for f in $(grep -oE '/fonts/[A-Za-z0-9_]+\.woff2' dist/index.html); do
  test -f "dist$f" || { echo "ERROR: $f is preloaded but not in dist" >&2; exit 1; }
done

node scripts/compress-web.js dist

echo ""
echo "==> Done. Static site in: $ROOT/apps/mobile/dist"
echo "    Deploy with, e.g.:"
echo "    rsync -avz --delete apps/mobile/dist/ <SSH_USER>@<SSH_HOST>:/srv/ai-budget-web/"
