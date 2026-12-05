import { hintKey, type HintCandidate, type HintSilence } from './hintTypes';
import { isSilenced } from './hintSilence';

/**
 * One hint per screen: the first candidate (candidate order IS the priority) that is neither
 * dismissed (`${id}:${subject}`) nor silenced. `null` when none qualifies.
 */
export function selectHint(
  candidates: readonly HintCandidate[],
  dismissed: ReadonlySet<string>,
  s: HintSilence,
): HintCandidate | null {
  for (const c of candidates) {
    if (dismissed.has(hintKey(c.id, c.subject))) continue;
    if (isSilenced(c, s)) continue;
    return c;
  }
  return null;
}
