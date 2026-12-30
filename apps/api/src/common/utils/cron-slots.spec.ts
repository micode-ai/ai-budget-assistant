import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts') ? [path] : [];
  });
}

/** Eight crons once started in the same minute, each reading whole tables through one small pool. */
it('no two daily or weekly crons start in the same minute', () => {
  const taken = new Map<string, string>();
  const clashes: string[] = [];
  for (const path of sources(join(__dirname, '../../modules'))) {
    for (const [, minute, hour] of readFileSync(path, 'utf8').matchAll(/@Cron\('(\d+) (\d+) \* \* [^']+'\)/g)) {
      const slot = `${hour}:${minute}`;
      if (taken.has(slot)) clashes.push(`${slot} ${taken.get(slot)} / ${path}`);
      taken.set(slot, path);
    }
  }
  expect(taken.size).toBeGreaterThan(20);
  expect(clashes).toEqual([]);
});
