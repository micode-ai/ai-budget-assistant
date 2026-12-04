import * as fs from 'fs';
import * as path from 'path';

import { ALL_BUDGETS_ROUTE, PLAN_ROUTE, WISHLIST_ADD_ROUTE } from '../planRoutes';
import { FEATURE_REGISTRY } from '../../catalog/featureRegistry';
import { featuresForRouteName } from '../../catalog/featureStatus';
import { ENTRY_POINT_ONLY_ROUTES, SETTINGS_ENTRIES } from '../../settings/settingsRegistry';
import { PHONE_HUB_ROWS } from '../../settings/settingsHubRows';

const mobileRoot = path.resolve(__dirname, '../../../..');

describe('plan routes', () => {
  it('exposes the three route constants', () => {
    expect(PLAN_ROUTE).toBe('/(tabs)/plan');
    expect(ALL_BUDGETS_ROUTE).toBe('/budgets');
    expect(WISHLIST_ADD_ROUTE).toBe('/wishlist?add=1');
  });

  // Catches: the catalog's Budgets tile still opening the tab, which is now Plan.
  it('points the budgets registry entry at All budgets', () => {
    const budgets = FEATURE_REGISTRY.find((e) => e.id === 'budgets');
    expect(budgets?.route).toBe(ALL_BUDGETS_ROUTE);
  });

  // Catches: past visits under the old tab, or visits to All budgets, no longer counting.
  it('counts All budgets and the old tab route as a budgets visit', () => {
    const budgets = FEATURE_REGISTRY.find((e) => e.id === 'budgets');
    expect(budgets?.visitRoutes).toEqual(expect.arrayContaining(['budgets/index', '(tabs)/budgets']));
    // expo-router reports `budgets/index` for the stack route and `budgets` for the old tab.
    expect(featuresForRouteName('budgets/index')).toContain('budgets');
    expect(featuresForRouteName('budgets')).toContain('budgets');
  });

  // Catches: seeing a section on Plan marking a feature visited (spec: only opening it does).
  it('matches no feature on the Plan tab', () => {
    expect(featuresForRouteName('(tabs)/plan')).toEqual([]);
    expect(featuresForRouteName('plan')).toEqual([]);
  });

  // Catches: Subscriptions lingering in Settings after Plan became its home.
  it('has no Subscriptions row in Settings', () => {
    expect(SETTINGS_ENTRIES.map((e) => e.key)).not.toContain('subscriptions');
    expect(SETTINGS_ENTRIES.map((e) => e.route)).not.toContain('/subscriptions');
    expect(PHONE_HUB_ROWS.map((r) => r.key)).not.toContain('subscriptions');
    expect(PHONE_HUB_ROWS.map((r) => r.route)).not.toContain('/subscriptions');
    expect(ENTRY_POINT_ONLY_ROUTES).not.toContain('/subscriptions');
  });

  // Catches: a link that means "the budgets list" still pointing at the tab, which now
  // redirects — every caller must go through `planRoutes.ts`.
  it('leaves no hardcoded link to the old budgets tab', () => {
    const allowed = new Set([
      path.join(mobileRoot, 'src', 'features', 'plan', 'planRoutes.ts'),
      path.join(mobileRoot, 'app', '(tabs)', 'budgets.tsx'),
    ]);
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
          walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !allowed.has(full)) {
          if (fs.readFileSync(full, 'utf8').includes('/(tabs)/budgets')) offenders.push(path.relative(mobileRoot, full));
        }
      }
    };
    walk(path.join(mobileRoot, 'src'));
    walk(path.join(mobileRoot, 'app'));
    expect(offenders).toEqual([]);
  });

  // Catches: a redirect loop. `(tabs)/budgets` (the hidden old tab, which redirects) and
  // `budgets/index` (All budgets) share the URL `/budgets`; expo-router must resolve it to the
  // stack route from anywhere, or the redirect would land on itself.
  // It resolves to `budgets/index` because an index route gets an extra static part that beats
  // the `(tabs)` group similarity in expo-router's ranking — re-check this on expo-router upgrades.
  it('resolves /budgets to All budgets, not the old tab, from any screen', () => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { inMemoryContext } = require('expo-router/build/testing-library/context-stubs');
    const { getRoutes } = require('expo-router/build/getRoutes');
    const { getNavigationConfig } = require('expo-router/build/getLinkingConfig');
    const { getStateFromPath } = require('expo-router/build/fork/getStateFromPath');
    /* eslint-enable @typescript-eslint/no-require-imports */
    const Screen = () => null;
    const files = Object.fromEntries(
      ['_layout', '(tabs)/_layout', '(tabs)/index', '(tabs)/expenses', '(tabs)/budgets', '(tabs)/plan', 'budgets/index', 'budget/[id]']
        .map((f) => [f, Screen]),
    );
    const routes = getRoutes(inMemoryContext(files), { internal_stripLoadRoute: true, skipGenerated: true, importMode: 'lazy' });
    const config = getNavigationConfig(routes, true, { sitemap: false, notFound: false });
    type NavState = { index?: number; routes: { name: string; state?: NavState }[] };
    const leafNames = (state: NavState | undefined): string[] => {
      const names: string[] = [];
      for (let s = state; s; ) {
        const r = s.routes[s.index ?? s.routes.length - 1];
        names.push(r.name);
        s = r.state;
      }
      return names;
    };
    for (const segments of [[], ['(tabs)'], ['(tabs)', 'expenses'], ['budget', '[id]']]) {
      expect(leafNames(getStateFromPath(ALL_BUDGETS_ROUTE, config, segments))).toEqual(['__root', 'budgets/index']);
    }
    expect(leafNames(getStateFromPath(PLAN_ROUTE, config, []))).toEqual(['__root', '(tabs)', 'plan']);
  });
});
