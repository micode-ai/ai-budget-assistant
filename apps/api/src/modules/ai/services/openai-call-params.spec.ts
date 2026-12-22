import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

// GPT-6 answers 400 to `max_tokens`, and to `temperature` or tools unless reasoning is off (ABA-1011), so a
// call site that misses a parameter is a dead feature. The mocks in other specs cannot notice that.
const SRC = join(__dirname, '../../..');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(path);
    return e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts') ? [path] : [];
  });
}

const files = sources(SRC).map((path) => ({ name: relative(SRC, path), text: readFileSync(path, 'utf8') }));

describe('OpenAI call parameters', () => {
  it('every chat completion turns reasoning off', () => {
    let calls = 0;
    const missing: string[] = [];
    for (const { name, text } of files) {
      for (const m of text.matchAll(/chat\.completions\.create\(/g)) {
        const args = text.slice(m.index, m.index! + 400);
        // The speech model (voice digest) is not a reasoning model.
        if (args.includes("modalities: ['text', 'audio']")) continue;
        calls++;
        if (!args.includes('...NO_REASONING')) missing.push(name);
      }
    }
    expect(calls).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  it('nothing sends max_tokens', () => {
    expect(files.filter((f) => /\bmax_tokens\s*:/.test(f.text)).map((f) => f.name)).toEqual([]);
  });

  it('no model retired in January or February 2027 is named in code', () => {
    const retired = /['"`](gpt-(4o|4o-mini|4\.1|4\.1-mini|4\.1-nano|4o-mini-tts)|tts-1(-hd)?|whisper-1)['"`]/;
    expect(files.filter((f) => retired.test(f.text)).map((f) => f.name)).toEqual([]);
  });
});
