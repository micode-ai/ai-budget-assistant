import * as fs from 'fs';
import * as path from 'path';
import { resolveDialogAction } from '../../dashboard/dashboardDialogs';
import { FIRST_WEEK_STEPS } from '../firstWeekSteps';

/**
 * Desktop: the first-week card replaced the old setup checklist (`SetupChecklist` over
 * `resolveSetupSteps`, dismissed through `firstRunStore.checklistDismissed`). Its steps open the
 * same dialogs the dashboard's quick actions do, through the one route-to-dialog table.
 */

describe('first-week steps on the desktop dashboard', () => {
  it('opens every step but the goal as a dialog over the dashboard', () => {
    // Breaks if: a step's route drifts from the dialog table (e.g. `/wallet/set-balance` renamed in
    // one place only) — the step would then navigate away from the dashboard instead of opening in
    // place, which is the whole reason the desktop routes through `resolveDialogAction`.
    for (const step of FIRST_WEEK_STEPS.filter((s) => s.route !== '/goals/new')) {
      expect({ id: step.id, action: resolveDialogAction(step.route).kind }).toEqual({
        id: step.id,
        action: 'dialog',
      });
    }
  });

  it('navigates for the goal step, which has no dashboard dialog', () => {
    // Breaks if: `/goals/new` is added to the table without a dialog mounted in `DashboardDesktop`
    // (nothing would open), or the goal step's route changes.
    expect(resolveDialogAction('/goals/new')).toEqual({ kind: 'navigate', route: '/goals/new' });
    expect(FIRST_WEEK_STEPS.some((s) => s.route === '/goals/new')).toBe(true);
  });
});

const ROOT = path.resolve(__dirname, '../../../..');
const SELF = path.resolve(__filename);
const GONE = /resolveSetupSteps|SetupChecklist|checklistDismissed/;

function walk(dir: string, out: string[]) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules') continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(e.name) && path.resolve(full) !== SELF) {
      out.push(full);
    }
  }
}

describe('the old setup checklist is gone', () => {
  it('no file under src/ or app/ references it', () => {
    // Breaks if: any caller, comment or test still names the removed checklist — two checklists on
    // desktop (the user's decision was one checklist on both platforms), or a stale pointer to a
    // module that no longer exists.
    const files: string[] = [];
    walk(path.join(ROOT, 'src'), files);
    walk(path.join(ROOT, 'app'), files);
    const offenders = files
      .filter((f) => GONE.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
    expect(offenders).toEqual([]);
  });
});
