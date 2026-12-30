import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { createOpenAi } from './openai-client';

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts') ? [path] : [];
  });
}

describe('OpenAI clients', () => {
  it('carry a timeout and a single retry', () => {
    const client = createOpenAi('key', 'chat');
    expect(client.timeout).toBe(50_000);
    expect(client.maxRetries).toBe(1);
  });

  it('are never created without a timeout', () => {
    const bare = sources(join(__dirname, '../..')).filter((path) => {
      const made = readFileSync(path, 'utf8').match(/new OpenAI\(\{[\s\S]*?\}\)/g) ?? [];
      return made.some((call) => !/timeout|LIMITS/.test(call));
    });
    expect(bare).toEqual([]);
  });
});
