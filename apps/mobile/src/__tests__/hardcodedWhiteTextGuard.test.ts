/**
 * ABA-895 guard: text and icons do not hardcode white.
 *
 * Since ABA-893 the ink on `primary` is `theme.colors.textInverse`, which is
 * DARK in the dark theme (white on the bright orange is 2.86:1). A literal
 * '#fff' stays white there and shows up next to dark-ink neighbours - the live
 * web build had dozens. Use `textInverse` on `primary`, `onSemantic` on fixed
 * success/danger fills, `readableOn(color)` on a user-chosen colour.
 *
 * The allowlist below is grounds that are genuinely not themed: the Wrapped
 * story cards' own dark gradient, controls over a receipt photo, bot brand
 * buttons (WhatsApp green, Slack purple) and a static fallback that an inline
 * themed colour overrides. A file may not grow
 * its count; a new file may not appear.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../..');
// Also inside an expression (`color={on ? '#FFFFFF' : x}`), which the first
// version of this guard missed and the live build showed (ABA-896 check).
const WHITE = /color: *'#(fff|FFF|ffffff|FFFFFF)'|color="#(fff|FFF|ffffff|FFFFFF)"|color=\{[^}\n]*'#(fff|FFF|ffffff|FFFFFF)'|color: [^,}\n]*[?:] *'#(fff|FFF|ffffff|FFFFFF)'/g;

const ALLOWED: Record<string, number> = {
  'app/wrapped/index.tsx': 8,
  'src/components/gamification/AchievementBadge.tsx': 1,
  'src/components/receipt/ReceiptImageViewer.tsx': 1,
  'src/components/receipt/ReceiptImageViewer.web.tsx': 2,
  'src/components/settings/bots/BotsSettings.tsx': 4,
};

function walk(dir: string, out: string[]) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === '__tests__') continue;
      // Android home-screen widgets: their own renderer, no theme.
      if (path.relative(ROOT, full).split(path.sep).join('/') === 'src/widgets') continue;
      walk(full, out);
    } else if (e.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
}

describe('hardcoded white text guard', () => {
  it('no new hardcoded white text or icon colours', () => {
    const files: string[] = [];
    walk(path.join(ROOT, 'app'), files);
    walk(path.join(ROOT, 'src'), files);
    const over: string[] = [];
    for (const file of files) {
      const rel = path.relative(ROOT, file).split(path.sep).join('/');
      const count = (fs.readFileSync(file, 'utf8').match(WHITE) || []).length;
      if (count > (ALLOWED[rel] ?? 0)) over.push(`${rel}: ${count} (allowed ${ALLOWED[rel] ?? 0})`);
    }
    expect(over).toEqual([]);
  });
});
