import { buildCancelTarget, findCancelGuide, CANCEL_GUIDE_CATALOG } from '../cancelGuides';

describe('cancelGuides', () => {
  it('matches a known service case-insensitively', () => {
    expect(findCancelGuide('NETFLIX Premium')?.id).toBe('netflix');
  });
  it('matches through diacritics and punctuation', () => {
    expect(findCancelGuide('Canal+ Polska')?.id).toBe('canal-plus');
  });
  it('returns null for unknown or empty names', () => {
    expect(findCancelGuide('Siłownia Fit')).toBeNull();
    expect(findCancelGuide('  ')).toBeNull();
  });
  it('falls back to a search for unknown services', () => {
    const t = buildCancelTarget('Siłownia Fit');
    expect(t.kind).toBe('search');
    expect(t.url).toContain('how%20to%20cancel');
  });
  it('catalog is well-formed with https own-page urls and no affiliate params', () => {
    for (const g of CANCEL_GUIDE_CATALOG) {
      expect(g.url.startsWith('https://')).toBe(true);
      expect(g.url).not.toMatch(/aff|ref=|utm_/i);
      expect(g.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.patterns.length).toBeGreaterThan(0);
    }
    expect(new Set(CANCEL_GUIDE_CATALOG.map((g) => g.id)).size).toBe(CANCEL_GUIDE_CATALOG.length);
  });
});
