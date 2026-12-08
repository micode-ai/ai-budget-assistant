import type { Category, ContextHintsResponse, Expense, SimilarCategoryPair } from '@budget/shared-types';
import {
  mergeAtSaveDrawable,
  mergeAtSaveHint,
  openSecondAccountFirstHint,
  secondAccountFirstHint,
  type SavedTx,
} from '../postSaveHints';
import { postSaveDismissed, releaseClaimedPostSave, type PostSaveHint } from '../postSaveQueue';

const answer = (over: Partial<ContextHintsResponse> = {}): ContextHintsResponse => ({
  accountId: 'A',
  similarCategories: [],
  otherAccountsActive: false,
  recurringCandidates: [],
  unusedCategories: [],
  mirrorPairs: [],
  currentAccountHasTransactions: false,
  otherAccountsHaveTransactions: false,
  otherAccountMerchants: [],
  ...over,
});

const tx = (over: Partial<SavedTx> = {}): SavedTx => ({
  kind: 'expense',
  accountId: 'A',
  id: 'new-1',
  merchant: 'Lidl',
  categoryId: 'food',
  ...over,
});

const cat = (id: string, over: Partial<Category> = {}): Category =>
  ({
    id,
    name: id,
    type: 'expense',
    isSystem: false,
    isDeleted: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    syncVersion: 0,
    ...over,
  }) as Category;

const exp = (id: string, over: Partial<Expense> = {}): Expense =>
  ({
    id,
    accountId: 'A',
    merchant: 'Lidl',
    categoryId: 'groceries',
    amount: 1,
    isDeleted: false,
    ...over,
  }) as Expense;

const pair = (sourceId: string, targetId: string, over: Partial<SimilarCategoryPair> = {}): SimilarCategoryPair => ({
  sourceId,
  targetId,
  reason: 'sameName',
  sharedMerchants: [],
  ...over,
});

const live = [cat('food'), cat('groceries'), cat('cafe')];

describe('secondAccountFirstHint (H3)', () => {
  it('H3 needs the answer for the saved account, two counted accounts, an empty current account and an active other one', () => {
    const a = answer({ accountId: 'B', currentAccountHasTransactions: false, otherAccountsHaveTransactions: true });
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 2, new Set())).toEqual({
      id: 'secondAccountFirst',
      accountId: 'B',
      subject: 'B',
    });
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 1, new Set())).toBeNull();
    expect(
      secondAccountFirstHint(tx({ accountId: 'B' }), { ...a, currentAccountHasTransactions: true }, 2, new Set()),
    ).toBeNull();
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), null, 2, new Set())).toBeNull();
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 2, new Set(['B']))).toBeNull();
  });

  it('H3 needs an answer stamped with the saved account and another account with transactions', () => {
    const a = answer({ accountId: 'A', otherAccountsHaveTransactions: true });
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 2, new Set())).toBeNull();
    expect(
      secondAccountFirstHint(tx({ accountId: 'A' }), { ...a, otherAccountsHaveTransactions: false }, 2, new Set()),
    ).toBeNull();
  });

  it('H3 works for an income too', () => {
    const a = answer({ accountId: 'B', otherAccountsHaveTransactions: true });
    expect(secondAccountFirstHint(tx({ kind: 'income', accountId: 'B', merchant: null }), a, 3, new Set())).not.toBeNull();
  });

  it('opening H3 dismisses it, marks all-accounts visited and opens the screen', () => {
    const calls: string[] = [];
    openSecondAccountFirstHint('B', 'all-accounts', '/all-accounts', {
      dismiss: (id, subject) => calls.push(`dismiss ${id}:${subject}`),
      markVisited: (ids) => calls.push(`visited ${ids.join(',')}`),
      push: (href) => calls.push(`push ${href}`),
    });
    expect(calls).toEqual(['dismiss secondAccountFirst:B', 'visited all-accounts', 'push /all-accounts']);
  });
});

describe('mergeAtSaveHint (H5)', () => {
  it('H5 fires when the merchant sits in the other category of a live pair', () => {
    const a = answer({ similarCategories: [pair('food', 'groceries')] });
    expect(mergeAtSaveHint(tx(), a, live, [exp('old-1')])).toEqual({
      id: 'mergeAtSave',
      accountId: 'A',
      subject: 'food|groceries',
      pair: { sourceId: 'food', targetId: 'groceries' },
      merchant: 'Lidl',
      otherCategoryId: 'groceries',
    });
  });

  it('H5 matches the merchant key case- and space-insensitively, from either side of the pair', () => {
    const a = answer({ similarCategories: [pair('groceries', 'food')] });
    const h = mergeAtSaveHint(tx({ merchant: '  lidl ' }), a, live, [exp('old-1', { merchant: 'LIDL' })]);
    expect(h).toMatchObject({ subject: 'food|groceries', otherCategoryId: 'groceries', merchant: 'lidl' });
    const reverse = mergeAtSaveHint(tx({ categoryId: 'groceries' }), a, live, [exp('old-1', { categoryId: 'food' })]);
    expect(reverse).toMatchObject({ otherCategoryId: 'food', pair: { sourceId: 'groceries', targetId: 'food' } });
  });

  it('H5 fires from the pair shared merchants alone', () => {
    const a = answer({
      similarCategories: [pair('food', 'groceries', { reason: 'sharedMerchants', sharedMerchants: [' LIDL', 'Biedronka'] })],
    });
    expect(mergeAtSaveHint(tx(), a, live, [])).toMatchObject({ subject: 'food|groceries', otherCategoryId: 'groceries' });
  });

  it('H5 resolves a server category id to the live local row (clientId)', () => {
    const local = [cat('food-local', { clientId: 'food' }), cat('groceries')];
    const a = answer({ similarCategories: [pair('food', 'groceries')] });
    const h = mergeAtSaveHint(tx({ categoryId: 'food-local' }), a, local, [exp('old-1')]);
    expect(h).toMatchObject({
      subject: 'food|groceries',
      pair: { sourceId: 'food-local', targetId: 'groceries' },
      otherCategoryId: 'groceries',
    });
  });

  it('H5 does not count the saved expense itself (by clientId)', () => {
    const a = answer({ similarCategories: [pair('food', 'groceries')] });
    // The only Lidl row in "groceries" is the saved one, as pulled back under its server id.
    expect(mergeAtSaveHint(tx(), a, live, [exp('srv-9', { clientId: 'new-1' })])).toBeNull();
    expect(mergeAtSaveHint(tx(), a, live, [exp('new-1')])).toBeNull();
    expect(mergeAtSaveHint(tx(), a, live, [exp('x', { serverId: 'new-1' })])).toBeNull();
  });

  it('H5 ignores deleted rows and rows of another account', () => {
    const a = answer({ similarCategories: [pair('food', 'groceries')] });
    expect(mergeAtSaveHint(tx(), a, live, [exp('old-1', { isDeleted: true })])).toBeNull();
    expect(mergeAtSaveHint(tx(), a, live, [exp('old-1', { accountId: 'B' })])).toBeNull();
  });

  it('H5 is null on an income, without a merchant, or with no live pair', () => {
    const a = answer({ similarCategories: [pair('food', 'groceries')] });
    expect(mergeAtSaveHint(tx({ kind: 'income' }), a, live, [exp('old-1')])).toBeNull();
    expect(mergeAtSaveHint(tx({ merchant: '  ' }), a, live, [exp('old-1')])).toBeNull();
    expect(mergeAtSaveHint(tx({ merchant: null }), a, live, [exp('old-1')])).toBeNull();
    expect(mergeAtSaveHint(tx({ categoryId: 'cafe' }), a, live, [exp('old-1')])).toBeNull();
    expect(mergeAtSaveHint(tx({ categoryId: null }), a, live, [exp('old-1')])).toBeNull();
    // groceries was merged away after the answer: the pair is no longer live
    expect(mergeAtSaveHint(tx(), a, [cat('food')], [exp('old-1')])).toBeNull();
    // the answer is for another account
    expect(mergeAtSaveHint(tx(), { ...a, accountId: 'B' }, live, [exp('old-1')])).toBeNull();
  });

  it('H5 is null when the answer carries no pairs (encrypted account)', () => {
    expect(mergeAtSaveHint(tx(), answer({ similarCategories: [] }), live, [exp('old-1')])).toBeNull();
    expect(mergeAtSaveHint(tx(), null, live, [exp('old-1')])).toBeNull();
  });

  it('a queued H5 is drawable only while both categories are live in the store', () => {
    const h = mergeAtSaveHint(tx(), answer({ similarCategories: [pair('food', 'groceries')] }), live, [exp('old-1')]);
    expect(h).not.toBeNull();
    expect(mergeAtSaveDrawable(h!, live)).toBe(true);
    expect(mergeAtSaveDrawable(h!, [cat('food')])).toBe(false);
    expect(mergeAtSaveDrawable(h!, [cat('food'), cat('groceries', { isDeleted: true })])).toBe(false);
  });
});

describe('releaseClaimedPostSave (the re-queue rule)', () => {
  const h3: PostSaveHint = { id: 'secondAccountFirst', accountId: 'A', subject: 'A' };
  const h5: PostSaveHint = {
    id: 'mergeAtSave',
    accountId: 'A',
    subject: 'c1|c2',
    pair: { sourceId: 'c1', targetId: 'c2' },
    merchant: 'Shop',
    otherCategoryId: 'c2',
  };

  it('puts a claimed, never-drawn item back when the queue is empty', () => {
    expect(releaseClaimedPostSave(h3, false, null)).toBe(h3);
  });

  it('never puts back a drawn item: drawn is consumed', () => {
    expect(releaseClaimedPostSave(h3, true, null)).toBeNull();
  });

  it('does not overwrite a newer item queued since the claim', () => {
    expect(releaseClaimedPostSave(h3, false, h5)).toBeNull();
  });

  it('has nothing to put back when nothing was claimed', () => {
    expect(releaseClaimedPostSave(null, false, null)).toBeNull();
  });
});

describe('postSaveDismissed', () => {
  const h3: PostSaveHint = { id: 'secondAccountFirst', accountId: 'A', subject: 'A' };
  const h5: PostSaveHint = {
    id: 'mergeAtSave',
    accountId: 'A',
    subject: 'c1|c2',
    pair: { sourceId: 'c1', targetId: 'c2' },
    merchant: 'Shop',
    otherCategoryId: 'c2',
  };

  it('H5 is retired by its own key or by an H4 dismissal of the same pair', () => {
    expect(postSaveDismissed(h5, new Set())).toBe(false);
    expect(postSaveDismissed(h5, new Set(['mergeAtSave:c1|c2']))).toBe(true);
    expect(postSaveDismissed(h5, new Set(['similarCategories:c1|c2']))).toBe(true);
    expect(postSaveDismissed(h5, new Set(['similarCategories:c1|c3']))).toBe(false);
  });

  it('H3 is retired only by its own key', () => {
    expect(postSaveDismissed(h3, new Set(['secondAccountFirst:A']))).toBe(true);
    expect(postSaveDismissed(h3, new Set(['similarCategories:A']))).toBe(false);
  });
});
