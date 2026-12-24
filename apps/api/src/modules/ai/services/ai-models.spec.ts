import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const SRC = join(__dirname, '../../..');
const HOME = join('modules', 'ai', 'services', 'ai-models.ts');

// A quoted string that starts like an OpenAI model id.
const MODEL_ID =
  /['"`](ft:)?(gpt-|chatgpt-|o[1-9](-mini|-pro|-preview)?(?=['"`-])|text-embedding-|(text|omni)-moderation-|whisper-|tts-|dall-e-|sora-|computer-use-)/;

// Specs are left out: they pin the expected id on purpose.
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(path);
    return e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts') ? [path] : [];
  });
}

describe('OpenAI model ids', () => {
  it('recognises the families in use', () => {
    for (const id of ['gpt-6-luna', 'gpt-transcribe', 'text-embedding-3-small', 'o3', 'o4-mini', 'whisper-1']) {
      expect(MODEL_ID.test(`'${id}'`)).toBe(true);
    }
  });

  it('are named only in ai-models.ts', () => {
    const offenders = sources(SRC)
      .filter((path) => relative(SRC, path) !== HOME && MODEL_ID.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });
});
