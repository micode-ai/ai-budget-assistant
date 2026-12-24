import fs from 'fs';
import path from 'path';
import en from '@/i18n/locales/en';
import { SETTINGS_ENTRIES, isPaneEntry } from '@/features/settings/settingsRegistry';
import { APP_ROUTES, ROUTES_WITHOUT_ENTRY, getRouteOptions } from '../routes';

const appDir = path.resolve(__dirname, '../../../app');

/** Screen names of the root stack, as expo-router derives them from `app/`. */
function rootScreens(dir = appDir, prefix = ''): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      const full = path.join(dir, entry.name);
      // A directory with its own layout is one screen of this stack.
      if (fs.existsSync(path.join(full, '_layout.tsx'))) return [prefix + entry.name];
      return rootScreens(full, `${prefix}${entry.name}/`);
    }
    // `+native-intent` and friends are not screens; `.web.tsx` is the same route.
    if (!/\.tsx?$/.test(entry.name) || /^[_+]/.test(entry.name)) return [];
    return [prefix + entry.name.replace(/(\.(web|native|ios|android))?\.tsx?$/, '')];
  });
}

const files = [...new Set(rootScreens())];
const names = APP_ROUTES.map((route) => route.name);

describe('APP_ROUTES', () => {
  it('has a row for every route file', () => {
    expect(files.filter((f) => !names.includes(f) && !ROUTES_WITHOUT_ENTRY.includes(f))).toEqual([]);
  });

  it('names only routes that exist, once each', () => {
    const listed = [...names, ...ROUTES_WITHOUT_ENTRY];
    expect(listed.filter((n) => !files.includes(n))).toEqual([]);
    expect(listed.filter((n, i) => listed.indexOf(n) !== i)).toEqual([]);
  });

  it('gives every drawn header a title', () => {
    const untitled = APP_ROUTES.filter((r) => r.header !== 'hidden' && r.titleKey === undefined);
    expect(untitled.map((r) => r.name)).toEqual([]);
  });

  it('uses title keys that exist in the source locale', () => {
    const lookup = (key: string) =>
      key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en);
    const missing = APP_ROUTES.flatMap((r) => (r.titleKey && typeof lookup(r.titleKey) !== 'string' ? [r.titleKey] : []));
    expect(missing).toEqual([]);
  });

  // Catches: a new desktop settings pane whose route keeps a redundant stack header.
  it("marks every settings pane's route as shell-hosted", () => {
    for (const pane of SETTINGS_ENTRIES.filter(isPaneEntry)) {
      const route = APP_ROUTES.find((r) => `/${r.name.replace(/\/index$/, '')}` === pane.route);
      if (route) expect([route.name, route.header]).toEqual([route.name, 'settings']);
    }
  });
});

describe('getRouteOptions', () => {
  const t = (key: string) => key;
  const options = (name: string, isDesktopWeb: boolean) =>
    getRouteOptions(APP_ROUTES.find((r) => r.name === name)!, { t, isDesktopWeb });

  it('hides a hosted settings header on desktop only', () => {
    for (const name of ['settings/ai', 'projects/index']) {
      expect(options(name, false).headerShown).toBe(true);
      expect(options(name, true).headerShown).toBe(false);
    }
  });

  it('hides the settings root header on desktop only', () => {
    expect(options('settings/index', false).headerShown).toBe(true);
    expect(options('settings/index', true).headerShown).toBe(false);
  });

  it('sets presentation only where asked', () => {
    expect(options('expense/new', false).presentation).toBe('modal');
    expect(options('wrapped/index', false).presentation).toBe('fullScreenModal');
    expect('presentation' in options('expense/[id]', false)).toBe(false);
  });
});
