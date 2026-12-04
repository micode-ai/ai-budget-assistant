import * as fs from 'fs';
import * as path from 'path';

import { sectionsMeta } from '../../../help/sections';
import en from '../../../i18n/locales/en';
import de from '../../../i18n/locales/de';
import es from '../../../i18n/locales/es';
import fr from '../../../i18n/locales/fr';
import pl from '../../../i18n/locales/pl';
import ru from '../../../i18n/locales/ru';
import ua from '../../../i18n/locales/ua';
import be from '../../../i18n/locales/be';
import nl from '../../../i18n/locales/nl';
import pt from '../../../i18n/locales/pt';
import br from '../../../i18n/locales/br';
import {
  FEATURE_GROUPS,
  FEATURE_REGISTRY,
  featureDescriptionKey,
  featureHref,
  featureKeywordsKey,
  featureTitleKey,
} from '../featureRegistry';

const appDir = path.resolve(__dirname, '../../../../app');
const helpIds = new Set(sectionsMeta.map((s) => s.id));

/** `/x/y` or `x/y` (an expo-router route name) → is there a screen file for it? */
function routeFileExists(route: string): boolean {
  const clean = route.split('?')[0].replace(/^\//, '').replace(/\/$/, '');
  if (clean === '') return fs.existsSync(path.join(appDir, '(tabs)', 'index.tsx'));
  return (
    fs.existsSync(path.join(appDir, `${clean}.tsx`)) ||
    fs.existsSync(path.join(appDir, clean, 'index.tsx'))
  );
}

const LOCALES: Record<string, unknown> = { en, de, es, fr, pl, ru, ua, be, nl, pt, br };

function lookup(obj: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>(
    (acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined),
    obj,
  );
}

describe('FEATURE_REGISTRY integrity', () => {
  it('has unique kebab-case ids', () => {
    const ids = FEATURE_REGISTRY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('puts at least one entry in every group, and only known groups', () => {
    for (const g of FEATURE_GROUPS) {
      expect(FEATURE_REGISTRY.some((e) => e.group === g)).toBe(true);
    }
    for (const e of FEATURE_REGISTRY) expect(FEATURE_GROUPS).toContain(e.group);
  });

  it('points every route at an existing screen or help section', () => {
    const broken = FEATURE_REGISTRY.filter((e) => {
      if (e.route.startsWith('/help/')) return !helpIds.has(e.route.slice('/help/'.length));
      return !routeFileExists(e.route);
    }).map((e) => `${e.id} → ${e.route}`);
    expect(broken).toEqual([]);
  });

  it('points every visitRoutes name at an existing screen', () => {
    const broken: string[] = [];
    for (const e of FEATURE_REGISTRY) {
      for (const r of e.visitRoutes ?? []) {
        expect(r.startsWith('/')).toBe(false);
        // A concrete help article name matches the live `help/[id]` route through its params.
        const ok = r.startsWith('help/') ? helpIds.has(r.slice('help/'.length)) : routeFileExists(r);
        if (!ok) broken.push(`${e.id} → ${r}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('writes since as YYYY-MM-DD', () => {
    for (const e of FEATURE_REGISTRY) {
      if (e.since !== undefined) expect(e.since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it.each(Object.keys(LOCALES))('has every catalog string in %s', (lang) => {
    const locale = LOCALES[lang];
    const missing: string[] = [];
    const check = (key: string) => {
      const v = lookup(locale, key);
      if (typeof v !== 'string' || v.trim() === '') missing.push(key);
    };
    check('featureCatalog.title');
    for (const g of FEATURE_GROUPS) check(`featureCatalog.groups.${g}`);
    for (const e of FEATURE_REGISTRY) {
      check(featureTitleKey(e.id));
      check(featureDescriptionKey(e.id));
      check(featureKeywordsKey(e.id));
    }
    expect(missing).toEqual([]);
  });

  it.each(Object.keys(LOCALES))('gives every feature 3-8 keywords in %s', (lang) => {
    const bad: string[] = [];
    for (const e of FEATURE_REGISTRY) {
      const raw = lookup(LOCALES[lang], featureKeywordsKey(e.id));
      const words = typeof raw === 'string' ? raw.split(',').map((w) => w.trim()).filter(Boolean) : [];
      if (words.length < 3 || words.length > 8) bad.push(`${e.id}: ${words.length}`);
    }
    expect(bad).toEqual([]);
  });

  it('carries no catalog item strings for unknown ids', () => {
    const items = lookup(en, 'featureCatalog.items') as Record<string, unknown>;
    const ids = new Set(FEATURE_REGISTRY.map((e) => e.id));
    expect(Object.keys(items).filter((k) => !ids.has(k))).toEqual([]);
  });
});

describe('featureHref', () => {
  it('returns a plain route unchanged', () => {
    const e = FEATURE_REGISTRY.find((x) => x.id === 'goals')!;
    expect(featureHref(e, null)).toBe('/goals');
  });
  it('fills the current account into an [id] route, or refuses without one', () => {
    const e = FEATURE_REGISTRY.find((x) => x.id === 'invite-members')!;
    expect(featureHref(e, 'acc-1')).toBe('/account/acc-1');
    expect(featureHref(e, null)).toBeNull();
  });
});
