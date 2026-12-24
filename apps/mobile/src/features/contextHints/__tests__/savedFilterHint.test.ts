import { captureView, type SavedView, type ScreenFilterState } from '../../expenses/savedViews';
import { nextFilterMemory, savedFilterHint, savedFilterSubject, type FilterMemory } from '../savedFilterHint';

const food: ScreenFilterState = {
  kind: 'expenses',
  dateRange: 'month',
  searchQuery: '',
  categoryIds: ['food'],
  merchants: [], payment: null,
};

const view = (over: Partial<SavedView> = {}): SavedView => ({
  id: 'v',
  name: 'v',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...captureView(food),
  ...over,
});

describe('savedFilterHint', () => {
  it('silent when the visit started with that filter and nothing was applied', () => {
    expect(
      savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: false, views: [], isPro: true }),
    ).toBeNull();
  }); // Review Focus 4

  it('fires when the user re-applies the previous visit filter', () => {
    const h = savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: true, views: [], isPro: true });
    expect(h?.id).toBe('saveFilterView');
    expect(h).toMatchObject({ slot: 'savedViews', write: true });
  });

  it('silent for an empty filter, an existing matching view, or a free user at the limit', () => {
    const empty: ScreenFilterState = { kind: 'all', dateRange: 'all', searchQuery: '', categoryIds: [], merchants: [], payment: null };
    expect(
      savedFilterHint({ current: empty, previousVisit: captureView(empty), changedThisVisit: true, views: [], isPro: true }),
    ).toBeNull();
    expect(
      savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: true, views: [view()], isPro: true }),
    ).toBeNull();
    const five = [1, 2, 3, 4, 5].map((i) => view({ id: `v${i}`, categoryIds: [`other${i}`] }));
    expect(
      savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: true, views: five, isPro: false }),
    ).toBeNull();
    expect(
      savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: true, views: five, isPro: true })?.id,
    ).toBe('saveFilterView');
    expect(
      savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: true, views: five.slice(1), isPro: false })?.id,
    ).toBe('saveFilterView');
  });

  it('silent on the first visit, or when the filter differs from the previous visit', () => {
    expect(savedFilterHint({ current: food, previousVisit: null, changedThisVisit: true, views: [], isPro: true })).toBeNull();
    const cafe = captureView({ ...food, categoryIds: ['cafe'] });
    expect(savedFilterHint({ current: food, previousVisit: cafe, changedThisVisit: true, views: [], isPro: true })).toBeNull();
  });

  it('a tab or period alone is not a filter worth saving (the phone tab is always a kind)', () => {
    const tabOnly: ScreenFilterState = { kind: 'income', dateRange: 'week', searchQuery: '', categoryIds: [], merchants: [], payment: null };
    expect(
      savedFilterHint({ current: tabOnly, previousVisit: captureView(tabOnly), changedThisVisit: true, views: [], isPro: true }),
    ).toBeNull();
  });

  it('subject is canonical: sorted ids and merchants, lower-case query', () => {
    const a: ScreenFilterState = { ...food, searchQuery: ' Pizza ', categoryIds: ['b', 'a'], merchants: ['Lidl', 'Aldi'] };
    const b: ScreenFilterState = { ...food, searchQuery: 'pizza', categoryIds: ['a', 'b'], merchants: ['Aldi', 'Lidl'] };
    expect(savedFilterSubject(a)).toBe(savedFilterSubject(b));
    const h = savedFilterHint({ current: a, previousVisit: captureView(b), changedThisVisit: true, views: [], isPro: true });
    expect(h?.subject).toBe(savedFilterSubject(b));
  });
});

describe('nextFilterMemory', () => {
  const start: FilterMemory = { scope: 'u:A', previousVisit: captureView(food), changedThisVisit: false, baseline: savedFilterSubject(food) };

  it('the same snapshot re-rendered is not a change', () => {
    expect(nextFilterMemory(start, savedFilterSubject({ ...food }))).toBe(start);
  });

  it('any different snapshot marks the visit changed', () => {
    const cafe = { ...food, categoryIds: ['cafe'] };
    const next = nextFilterMemory(start, savedFilterSubject(cafe));
    expect(next.changedThisVisit).toBe(true);
    expect(next.previousVisit).toBe(start.previousVisit);
    // and back to the kept filter: still changed, so H14 may fire
    const back = nextFilterMemory(next, savedFilterSubject(food));
    expect(back.changedThisVisit).toBe(true);
    expect(
      savedFilterHint({ current: food, previousVisit: back.previousVisit, changedThisVisit: back.changedThisVisit, views: [], isPro: true })?.id,
    ).toBe('saveFilterView');
  });
});
