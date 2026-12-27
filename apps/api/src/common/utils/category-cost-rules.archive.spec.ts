import { applyCostCategoryRules, parseCostRules, type CostRuleStore } from './category-cost-rules';

const KINDS = ['fuel', 'service'] as const;
type Kind = (typeof KINDS)[number];

const expense = (categoryId: string | null) =>
  ({ categoryId, isDeleted: false, isPlanned: false, isSplitReceivable: false }) as any;

const sold = { id: 'sold', categoryRules: [{ categoryId: 'petrol', kind: 'fuel' }], archivedAt: new Date() };
const current = { id: 'current', categoryRules: [{ categoryId: 'petrol', kind: 'fuel' }], archivedAt: null };

function store(over: Partial<CostRuleStore<Kind>>) {
  const s = {
    loadOwners: jest.fn().mockResolvedValue([sold, current]),
    parseRules: (v: unknown) => parseCostRules(v, KINDS),
    loadRuleRows: jest.fn().mockResolvedValue([]),
    deleteRows: jest.fn().mockResolvedValue(undefined),
    loadCandidates: jest.fn().mockResolvedValue([]),
    attribute: jest.fn().mockResolvedValue(undefined),
    ...over,
  };
  return s;
}

describe('applyCostCategoryRules with an archived owner', () => {
  it('keeps its rows and lets no other owner take them', async () => {
    const s = store({
      loadRuleRows: jest.fn().mockResolvedValue([{ id: 'r1', ownerId: 'sold', kind: 'fuel', expense: expense('petrol') }]),
      loadCandidates: jest.fn().mockResolvedValue([{ id: 'e1', categoryId: 'petrol', current: { ownerId: 'sold', kind: 'fuel' } }]),
    });
    await expect(applyCostCategoryRules('a', s)).resolves.toEqual({ attributed: 0, released: 0 });
    expect(s.deleteRows).not.toHaveBeenCalled();
    expect(s.attribute).not.toHaveBeenCalled();
  });

  it('gives a new expense to the active owner of the category', async () => {
    const s = store({ loadCandidates: jest.fn().mockResolvedValue([{ id: 'e2', categoryId: 'petrol', current: null }]) });
    await applyCostCategoryRules('a', s);
    expect(s.attribute).toHaveBeenCalledWith('e2', { ownerId: 'current', kind: 'fuel' });
  });

  it('claims nothing when the only owner is archived', async () => {
    const s = store({ loadOwners: jest.fn().mockResolvedValue([sold]) });
    await expect(applyCostCategoryRules('a', s)).resolves.toEqual({ attributed: 0, released: 0 });
    expect(s.loadCandidates).not.toHaveBeenCalled();
  });

  it('keeps a row whose expense moved between two of its own categories', async () => {
    const two = { ...sold, categoryRules: [...sold.categoryRules, { categoryId: 'repairs', kind: 'service' }] };
    const s = store({
      loadOwners: jest.fn().mockResolvedValue([two]),
      loadRuleRows: jest.fn().mockResolvedValue([{ id: 'r1', ownerId: 'sold', kind: 'fuel', expense: expense('repairs') }]),
    });
    await expect(applyCostCategoryRules('a', s)).resolves.toEqual({ attributed: 0, released: 0 });
  });

  it('still releases its row when the expense leaves the category', async () => {
    const s = store({
      loadRuleRows: jest.fn().mockResolvedValue([{ id: 'r1', ownerId: 'sold', kind: 'fuel', expense: expense('food') }]),
    });
    await expect(applyCostCategoryRules('a', s)).resolves.toEqual({ attributed: 0, released: 1 });
    expect(s.deleteRows).toHaveBeenCalledWith(['r1']);
  });
});

it('leaves the replacement its rows when the sold one is restored (ABA-1059)', async () => {
  const s = store({
    loadOwners: jest.fn().mockResolvedValue([{ ...sold, archivedAt: null }, current]),
    loadRuleRows: jest.fn().mockResolvedValue([{ id: 'r1', ownerId: 'current', kind: 'fuel', expense: expense('petrol') }]),
    loadCandidates: jest.fn().mockResolvedValue([
      { id: 'e1', categoryId: 'petrol', current: { ownerId: 'current', kind: 'fuel' } },
      { id: 'e2', categoryId: 'petrol', current: null },
    ]),
  });
  await expect(applyCostCategoryRules('a', s)).resolves.toEqual({ attributed: 1, released: 0 });
  expect(s.attribute).toHaveBeenCalledWith('e2', { ownerId: 'sold', kind: 'fuel' });
});
