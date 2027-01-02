/**
 * Captures 12 key screens of the web build in PL and DE, light and dark, phone and 1280 px, on
 * sample data (ABA-1128). `npm run screens` builds when there is no build yet, then captures.
 *
 *   npm run screens -- --build            rebuild first (after changing the app)
 *   npm run screens -- --only home,plan   --lang pl  --theme dark  --size phone
 *
 * Output: apps/mobile/.screens/shots/<screen>/<lang>-<theme>-<size>.png and .screens/index.html.
 * The run ends with the list of images that differ from the previous run.
 *
 * No real data can get in: every API request is answered inside the browser from
 * `capture-screens-data.mjs`, and the browser cannot resolve any host but localhost. The clock is fixed, so two runs of the same code give the same pictures.
 * Needs Chrome or Edge (or CHROME_PATH) and Node 22+ for its built-in WebSocket; no npm packages.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOW, SCREENS, USER_ID, answer } from './capture-screens-data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.screens');
const DIST = path.join(OUT, 'dist');
const PORT = 4317;
const ORIGIN = `http://localhost:${PORT}`;
const PARALLEL = 4;
const QUIET_MS = 700;
const CALM_CHECKS = 6; // 100 ms apart
const SIZES = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
  desktop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
};

const args = process.argv.slice(2);
const pick = (name, all) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return all;
  const wanted = (args[i + 1] ?? '').split(',');
  const unknown = wanted.filter((w) => !all.includes(w));
  if (unknown.length) throw new Error(`--${name}: unknown ${unknown.join(', ')}; use ${all.join(', ')}`);
  return wanted;
};
const LATEST_NEWS_ID = [
  ...fs.readFileSync(path.join(ROOT, 'src/features/whatsNew/whatsNewEntries.ts'), 'utf8').matchAll(/^ {4}id: '([^']+)'/gm),
].at(-1)[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function build() {
  console.log('Building the web app (a few minutes)...');
  const r = spawnSync('npx expo export --platform web --output-dir .screens/dist', {
    cwd: ROOT,
    shell: true,
    stdio: ['ignore', 'ignore', 'inherit'],
    // The deployed address on purpose: Metro caches inlined EXPO_PUBLIC_* values, so a local one
    // could leak into a later build. Nothing reaches it from the capture browser.
    env: { ...process.env, EXPO_PUBLIC_API_URL: 'https://api.ai-budget.pl/api/v1' },
  });
  if (r.status !== 0) throw new Error('The web build failed');
}

function findBrowser() {
  const win = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const found = [
    process.env.CHROME_PATH,
    ...win.map((d) => path.join(d, 'Google/Chrome/Application/chrome.exe')),
    ...win.map((d) => path.join(d, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('No Chrome found; set CHROME_PATH');
  return found;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const missing = new Set();

/** The stub API: answers a paused request to any host's `/api/v1`. */
function reply(request) {
  const url = new URL(request.url);
  const route = url.pathname.slice('/api/v1'.length);
  const auth = request.headers.Authorization ?? request.headers.authorization ?? '';
  const preflight = request.method === 'OPTIONS';
  const body = preflight ? {} : answer(request.method, route, url.searchParams, auth.replace('Bearer ', ''));
  if (body === undefined) missing.add(`${request.method} ${route}`);
  return {
    responseCode: body == null ? 404 : 200,
    responseHeaders: [
      { name: 'content-type', value: 'application/json' },
      { name: 'access-control-allow-origin', value: '*' },
      { name: 'access-control-allow-headers', value: '*, authorization' },
      { name: 'access-control-allow-methods', value: '*' },
    ],
    body: Buffer.from(JSON.stringify(body ?? { message: 'Not in the sample data' })).toString('base64'),
  };
}

/** The static build, with index.html for every route. */
function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, ORIGIN);
    const file = path.join(DIST, decodeURIComponent(url.pathname));
    const inside = file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
    const target = inside ? file : path.join(DIST, 'index.html');
    res.writeHead(200, {
      'content-type': TYPES[path.extname(target)] ?? 'application/octet-stream',
      // Kept within one run (each run has a fresh profile), so only the first page load is slow.
      'cache-control': inside ? 'max-age=3600' : 'no-store',
    });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, 'localhost', () => resolve(server));
  });
}

/** A minimal DevTools client: one socket, requests by id, events by session. */
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('Could not connect to the browser'));
  });
  let id = 0;
  const waiting = new Map();
  const listeners = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const w = waiting.get(m.id);
      if (!w) return;
      waiting.delete(m.id);
      clearTimeout(w.timer);
      if (m.error) w.reject(new Error(`${w.method}: ${m.error.message}`));
      else w.resolve(m.result);
    } else listeners.get(m.sessionId)?.(m.method, m.params);
  };
  return {
    send: (method, params = {}, sessionId) =>
      new Promise((resolve, reject) => {
        const own = ++id;
        // Headless Chrome now and then never answers a screenshot; without a limit the run hangs.
        const timer = setTimeout(() => {
          waiting.delete(own);
          reject(new Error(`${method}: no answer in 15 s`));
        }, 15_000);
        waiting.set(own, { resolve, reject, method, timer });
        ws.send(JSON.stringify({ id: own, method, params, sessionId }));
      }),
    listen: (sessionId, fn) => listeners.set(sessionId, fn),
    close: () => ws.close(),
  };
}

/** Runs before the app: a signed-in sample session, a fixed clock, no animation. */
function pageSetup({ lang, theme }) {
  const user = {
    id: USER_ID,
    email: 'sample@example.com',
    name: 'Anna',
    currencyCode: 'PLN',
    timezone: 'Europe/Warsaw',
    defaultAccountId: 'acc-1',
    isVerified: true,
    themeMode: theme,
    createdAt: '2026-01-05T10:00:00.000Z',
    updatedAt: '2026-01-05T10:00:00.000Z',
  };
  const storage = {
    accessToken: `${lang}.${theme}`,
    refreshToken: 'sample',
    user: JSON.stringify(user),
    appLanguage: lang,
    'first-run\\seen': 'true',
    'whats-new\\lastSeenId': LATEST_NEWS_ID, // or its sheet covers every screen
    'widget-visibility\\widget-order-default': '2', // the default order a new user gets
  };
  return `(() => {
    for (const [k, v] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(k, v);
    const Real = Date, fixed = ${NOW.getTime()}, start = Real.now();
    const now = () => fixed + (Real.now() - start);
    window.__lastChange = performance.now();
    new MutationObserver(() => { window.__lastChange = performance.now(); })
      .observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    // A blinking caret would make two identical screens differ.
    document.addEventListener('DOMContentLoaded', () => {
      document.head.appendChild(document.createElement('style')).textContent = '* { caret-color: transparent !important; }';
    });
    window.Date = new Proxy(Real, {
      construct: (T, a, N) => (a.length ? Reflect.construct(T, a, N) : new T(now())),
      apply: () => new Real(now()).toString(),
      get: (T, k) => (k === 'now' ? now : Reflect.get(T, k)),
    });
  })();`;
}

/**
 * Still for a moment: nothing redrawn and nothing that stands for loading: a spinner (ActivityIndicator is
 * a progressbar holding an svg), a skeleton, the bar at the top. Quiet alone is not enough, a busy machine
 * pauses a page long enough to look finished.
 */
const SETTLED = `(() => {
  if (document.readyState !== 'complete' || document.getElementById('boot-splash')) return false;
  if (document.fonts.status !== 'loaded' || performance.now() - window.__lastChange < ${QUIET_MS}) return false;
  if ([...document.images].some((image) => !image.complete)) return false;
  const bar = document.querySelector('[data-testid=loading-bar]');
  if (bar && Number(getComputedStyle(bar).opacity) > 0) return false;
  return !document.querySelector('[role=progressbar] svg, [data-testid=skeleton]') && (document.getElementById('root')?.innerText ?? '').trim().length > 40;
})()`;

async function captureCombo(cdp, combo, screens, report) {
  const { browserContextId } = await cdp.send('Target.createBrowserContext');
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  const pending = new Map(); // request id -> the page load it belongs to
  const left = new Set(); // page loads already navigated away from
  let current;
  let lastChange = Date.now();
  let errors = [];
  cdp.listen(sessionId, (method, p) => {
    if (method === 'Fetch.requestPaused') {
      // A page that navigated away no longer waits for its answer.
      send('Fetch.fulfillRequest', { requestId: p.requestId, ...reply(p.request) }).catch(() => undefined);
      return;
    }
    if (method === 'Network.requestWillBeSent') pending.set(p.requestId, p.loaderId);
    else if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') pending.delete(p.requestId);
    else if (method === 'Runtime.exceptionThrown') {
      errors.push(p.exceptionDetails.exception?.description?.split('\n')[0] ?? p.exceptionDetails.text);
      return;
    } else return;
    lastChange = Date.now();
  });
  await Promise.all([send('Page.enable'), send('Network.enable'), send('Runtime.enable'), send('Fetch.enable', { patterns: [{ urlPattern: '*/api/v1/*' }] })]);
  await send('Emulation.setDeviceMetricsOverride', SIZES[combo.size]);
  // Each page draws as if it were the one in front; a page in the background gets no animation frames.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Warsaw' });
  await send('Emulation.setLocaleOverride', { locale: combo.lang });
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: combo.theme },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: pageSetup(combo) });

  /** Opens the route and waits until it is still. Returns the picture and what went wrong. */
  const shoot = async (route) => {
    const problems = [];
    errors = [];
    lastChange = Date.now();
    // A request cut off by leaving a page never reports its end, so those of earlier pages do not count.
    if (current) left.add(current);
    current = (await send('Page.navigate', { url: ORIGIN + route })).loaderId;
    const deadline = Date.now() + 30_000;
    // Several calm answers in a row: one may fall between a long script and the request it is about to send.
    let calm = 0;
    while (calm < CALM_CHECKS && Date.now() < deadline) {
      await sleep(100);
      const quiet = [...pending.values()].every((page) => left.has(page)) && Date.now() - lastChange > QUIET_MS;
      calm = quiet && (await send('Runtime.evaluate', { expression: SETTLED })).result.value === true ? calm + 1 : 0;
    }
    if (calm < CALM_CHECKS) problems.push('did not settle in 30 s');
    // A redirect would give a good-looking picture of the wrong screen.
    const at = (await send('Runtime.evaluate', { expression: 'location.pathname' })).result.value;
    if (at !== route) problems.push(`ended on ${at} instead of ${route}`);
    problems.push(...new Set(errors));
    return { problems, data: (await send('Page.captureScreenshot', { format: 'png' })).data };
  };

  for (const [name, route] of screens) {
    const label = `${name}/${combo.lang}-${combo.theme}-${combo.size}`;
    const { problems, data } = await shoot(route).catch(() => shoot(route));
    for (const p of problems) report.problems.push(`${label}: ${p}`);
    const file = path.join(OUT, 'shots', `${label}.png`);
    const image = Buffer.from(data, 'base64');
    if (!fs.existsSync(file)) report.added++;
    else if (!fs.readFileSync(file).equals(image)) report.changed.push(label);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, image);
    report.total++;
  }
  await cdp.send('Target.disposeBrowserContext', { browserContextId });
}

/** One page with every image, for looking them over side by side. */
function writeIndex() {
  const shots = path.join(OUT, 'shots');
  const rows = SCREENS.filter(([name]) => fs.existsSync(path.join(shots, name))).map(([name]) => {
    const files = fs.readdirSync(path.join(shots, name)).sort().reverse();
    return `<h2>${name}</h2><div>${files.map((f) => `<figure><img loading="lazy" src="shots/${name}/${f}"><figcaption>${f}</figcaption></figure>`).join('')}</div>`;
  });
  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Screens</title><style>body{font:14px sans-serif;margin:24px}div{display:flex;gap:12px;overflow-x:auto}figure{margin:0}img{height:420px;border:1px solid #999}</style>${rows.join('')}`,
  );
}

async function main() {
  const names = pick('only', SCREENS.map(([name]) => name));
  const screens = SCREENS.filter(([name]) => names.includes(name));
  const combos = pick('lang', ['pl', 'de']).flatMap((lang) =>
    pick('theme', ['light', 'dark']).flatMap((theme) =>
      pick('size', Object.keys(SIZES)).map((size) => ({ lang, theme, size })),
    ),
  );
  if (args.includes('--build') || !fs.existsSync(path.join(DIST, 'index.html'))) build();

  const server = await serve();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-'));
  const browser = spawn(
    findBrowser(),
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--font-render-hinting=none', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const report = { total: 0, added: 0, changed: [], problems: [] };
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let text = '';
      const timer = setTimeout(() => reject(new Error(`The browser did not start: ${text}`)), 20_000);
      browser.stderr.on('data', (d) => {
        const m = (text += d).match(/DevTools listening on (ws:\S+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      browser.once('error', reject);
    });
    const cdp = await connect(wsUrl);
    const queue = [...combos];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let combo = queue.shift(); combo; combo = queue.shift()) await captureCombo(cdp, combo, screens, report);
      }),
    );
    const exited = new Promise((r) => browser.once('exit', r));
    await cdp.send('Browser.close').catch(() => undefined);
    cdp.close();
    await Promise.race([exited, sleep(5000)]);
  } finally {
    browser.kill();
    server.closeAllConnections();
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  writeIndex();
  console.log(`${report.total} images in ${path.join(OUT, 'shots')}; new ${report.added}, changed ${report.changed.length}`);
  for (const c of report.changed.sort()) console.log(`  changed  ${c}`);
  for (const m of [...missing].sort()) console.log(`  not in the sample data  ${m}`);
  for (const p of report.problems) console.log(`  PROBLEM  ${p}`);
  if (report.problems.length) process.exitCode = 1;
}

await main();
