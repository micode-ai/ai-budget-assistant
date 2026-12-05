import type { HintCandidate, HintSilence } from './hintTypes';

/**
 * Whether a candidate must stay hidden regardless of dismissals.
 *
 * - The demo account shows nothing (its seeded rows would trigger hints about fake data).
 * - A write hint needs `canEdit` — viewers and archived trips keep only read hints.
 * - First-week card, anomaly alert and a What's New session silence the screen, except a
 *   `permanent` hint (H1), which is part of the screen rather than a nudge.
 */
export function isSilenced(c: HintCandidate, s: HintSilence): boolean {
  if (s.demo) return true;
  if (c.write && !s.canEdit) return true;
  if (c.permanent) return false;
  return s.firstWeekVisible || s.anomalyVisible || s.whatsNewSession;
}
