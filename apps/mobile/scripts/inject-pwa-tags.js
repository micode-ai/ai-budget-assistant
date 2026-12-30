#!/usr/bin/env node
/**
 * Inject the PWA <head> tags, the font preloads and the start-up splash into the exported web index.html.
 *
 * Why this exists instead of `app/+html.tsx`, which is the documented way to
 * customise the HTML shell: with `web.output: "single"` (this app's setting, and
 * what the nginx SPA fallback assumes) Expo SDK 54 renders its own built-in
 * shell and ignores `+html.tsx` entirely — verified by building with `--clear`
 * and diffing the output. Switching to `output: "static"` to get that file
 * honoured would change the rendering mode of the whole app, which is a far
 * bigger change than a manifest link is worth.
 *
 * Run from `scripts/build-web.sh`, which is also what CI runs (web-deploy.yml),
 * so the deployed bundle gets these tags too.
 *
 * Fails loudly. A silent no-op here ships an app that cannot be installed, and
 * nothing downstream would notice — the same reasoning as the assetlinks guard
 * in web-deploy.yml.
 */
const fs = require('fs');

const TAGS = `    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#E37F2B" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="AI Budget" />
${['400Regular', '500Medium', '600SemiBold', '700Bold']
  .map((w) => `    <link rel="preload" href="/fonts/Montserrat_${w}.woff2" as="font" type="font/woff2" crossorigin />\n`)
  .join('')}    <style>
      #boot-splash { position: fixed; inset: 0; z-index: -1; display: flex; align-items: center; justify-content: center; background: #fff; }
      #boot-splash img { width: 96px; height: 96px; border-radius: 22px; animation: boot-splash 1.6s ease-in-out infinite; }
      @keyframes boot-splash { 50% { opacity: 0.55; } }
      @media (prefers-color-scheme: dark) { #boot-splash { background: #000; } }
      @media (prefers-reduced-motion: reduce) { #boot-splash img { animation: none; } }
    </style>
`;

// Shown until the bundle has run (ABA-1112). It lies BEHIND the app, so anything the app draws,
// an error screen included, covers it; useAppBootstrap removes it when the first screen is ready.
const SPLASH = `<div id="boot-splash" aria-hidden="true"><img src="/icon-192.png" alt="" /></div>
    `;
const ROOT = '<div id="root">';

const file = process.argv[2];
if (!file) {
  console.error('usage: inject-pwa-tags.js <index.html>');
  process.exit(1);
}

let html;
try {
  html = fs.readFileSync(file, 'utf8');
} catch (e) {
  console.error(`[pwa] cannot read ${file}: ${e.message}`);
  process.exit(1);
}

// Idempotent: a second run over an already-processed file is a no-op, not a
// duplicated block.
if (html.includes('rel="manifest"')) {
  console.log('[pwa] tags already present, nothing to do');
  process.exit(0);
}

if (!html.includes('</head>')) {
  console.error('[pwa] no </head> in the exported HTML — Expo changed its shell');
  process.exit(1);
}

if (!html.includes(ROOT)) {
  console.error('[pwa] no #root in the exported HTML — Expo changed its shell');
  process.exit(1);
}

fs.writeFileSync(file, html.replace('</head>', `${TAGS}  </head>`).replace(ROOT, `${SPLASH}${ROOT}`), 'utf8');
console.log(`[pwa] injected manifest, iOS install tags, font preloads and splash into ${file}`);
