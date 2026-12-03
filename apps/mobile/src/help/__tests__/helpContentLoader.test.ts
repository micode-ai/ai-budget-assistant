import { toHelpLanguage, HELP_LANGUAGES, type HelpSection } from '../content';

// `loadHelpContent` itself uses `import()`, which Jest here cannot run without
// --experimental-vm-modules; the per-language modules it loads are checked directly.
function sectionsOf(lang: string): HelpSection[] {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require(`../content/${lang}`).sections;
}

describe('help content', () => {
  it('maps unknown languages to en', () => {
    expect(toHelpLanguage('xx')).toBe('en');
    expect(toHelpLanguage(undefined)).toBe('en');
    expect(toHelpLanguage('br')).toBe('br');
  });

  it('has one module per language with the same section ids as en', () => {
    const enIds = sectionsOf('en').map((s) => s.id);
    expect(enIds.length).toBeGreaterThan(0);
    for (const lang of HELP_LANGUAGES) {
      expect(sectionsOf(lang).map((s) => s.id)).toEqual(enIds);
    }
  });
});
