import { selectHint } from '../selectHint';
import { isSilenced } from '../hintSilence';
import type { HintCandidate, HintSilence } from '../hintTypes';

const OPEN: HintSilence = { canEdit: true, demo: false, firstWeekVisible: false, anomalyVisible: false, whatsNewSession: false };
const read: HintCandidate = { id: 'homeTotalOneAccount', slot: 'homeTotal', subject: 'acc-1', write: false };
const write: HintCandidate = { id: 'similarCategories', slot: 'categoriesList', subject: 'a|b', write: true };
const permanent: HintCandidate = { id: 'allAccountsSwitcher', slot: 'switcherMenu', subject: '-', write: false, permanent: true };

describe('selectHint', () => {
  it('returns the first undismissed candidate', () => {
    expect(selectHint([write, read], new Set(), OPEN)).toBe(write);
    expect(selectHint([write, read], new Set(['similarCategories:a|b']), OPEN)).toBe(read);
    expect(selectHint([], new Set(), OPEN)).toBeNull();
  });

  it('skips a dismissed subject but shows a new subject of the same hint', () => {
    const other: HintCandidate = { ...write, subject: 'c|d' };
    const dismissed = new Set(['similarCategories:a|b']);
    expect(selectHint([write, other], dismissed, OPEN)).toBe(other);
    expect(selectHint([write], dismissed, OPEN)).toBeNull();
  });

  it('hides write hints when canEdit is false but keeps read hints', () => {
    const viewer = { ...OPEN, canEdit: false };
    expect(selectHint([write, read], new Set(), viewer)).toBe(read);
    expect(selectHint([write], new Set(), viewer)).toBeNull();
    expect(isSilenced(write, viewer)).toBe(true);
    expect(isSilenced(read, viewer)).toBe(false);
  });

  it('hides everything on the demo account', () => {
    const demo = { ...OPEN, demo: true };
    expect(selectHint([permanent, read, write], new Set(), demo)).toBeNull();
  });

  it('keeps a permanent hint under first-week and anomaly silence', () => {
    for (const s of [
      { ...OPEN, firstWeekVisible: true },
      { ...OPEN, anomalyVisible: true },
      { ...OPEN, whatsNewSession: true },
    ]) {
      expect(selectHint([read, write], new Set(), s)).toBeNull();
      expect(selectHint([read, permanent], new Set(), s)).toBe(permanent);
    }
  });
});
