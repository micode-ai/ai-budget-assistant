import fs from 'fs';
import path from 'path';
import baseline from '../raw-controls-baseline.json';
import { ADVICE } from '../raw-controls';

const ROOT = path.resolve(__dirname, '../..');

/** Names a file imports from react-native, without type imports and aliases. */
function reactNativeImports(source: string): string[] {
  return [...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]react-native['"]/g)].flatMap((m) =>
    m[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]),
  );
}

describe('raw controls baseline (ABA-1128)', () => {
  it('has no entry that a file no longer needs, so the list only shrinks', () => {
    const stale: string[] = [];
    for (const [file, names] of Object.entries(baseline as Record<string, string[]>)) {
      const full = path.join(ROOT, file);
      const used = fs.existsSync(full) ? reactNativeImports(fs.readFileSync(full, 'utf8')) : [];
      for (const name of names) if (!used.includes(name)) stale.push(`${file}: ${name}`);
    }
    // Delete these from eslint/raw-controls-baseline.json.
    expect(stale).toEqual([]);
  });

  it('only lists names the rule knows', () => {
    const unknown = Object.values(baseline as Record<string, string[]>)
      .flat()
      .filter((n) => !(n in ADVICE));
    expect(unknown).toEqual([]);
  });
});
