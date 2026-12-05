import type { Category, Expense, MerchantRuleReapplyPreview } from '@budget/shared-types';
import type { MerchantGroup } from '../../../utils/merchant';
import {
  merchantVariantGroup,
  merchantVariantHint,
  merchantVariantsText,
  moveTheRestHint,
  moveTheRestLocal,
  moveTheRestLocalHint,
  moveTheRestText,
  targetsCategory,
  replaceMergedMerchants,
  ruleForMerchant,
  shouldAskMoveTheRest,
  shouldOfferMoveTheRest,
} from '../merchantHints';

const group = (fingerprint: string, members: string[]): MerchantGroup => ({
  fingerprint,
  canonical: fingerprint.charAt(0) + fingerprint.slice(1).toLowerCase(),
  members,
  totalCount: members.length,
});

const groups = [group('LIDL', ['LIDL SP Z O O', 'Lidl Gdansk']), group('ZABKA', ['Zabka Z123', 'ZABKA'])];

const preview = (over: Partial<MerchantRuleReapplyPreview> = {}): MerchantRuleReapplyPreview => ({
  ruleId: 'rule-1',
  merchantNormalized: 'lidl',
  targetCategoryId: 'srv-food',
  targetCategoryName: 'Food',
  totalCount: 3,
  groups: [
    { categoryId: 'srv-shopping', categoryName: 'Shopping', count: 2 },
    { categoryId: 'srv-home', categoryName: 'Home', count: 1 },
  ],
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

const t = (key: string, opts?: Record<string, unknown>) => `${key}${opts ? JSON.stringify(opts) : ''}`;

describe('merchantVariantHint (H6)', () => {
  it('merchant variant hint only for a group containing a picked merchant', () => {
    expect(merchantVariantHint(groups, [], new Set())).toBeNull();
    expect(merchantVariantHint(groups, ['Biedronka'], new Set())).toBeNull();
    const hint = merchantVariantHint(groups, ['Biedronka', 'zabka'], new Set());
    expect(hint).toEqual({ id: 'merchantVariants', slot: 'merchantFilter', subject: 'ZABKA', write: true });
    // Picked values are compared trimmed and case-insensitively.
    expect(merchantVariantGroup(groups, ['  lidl gdansk '], new Set())?.fingerprint).toBe('LIDL');
  });

  it('respects fingerprints dismissed in Settings', () => {
    expect(merchantVariantHint(groups, ['Lidl Gdansk'], new Set(['LIDL']))).toBeNull();
    // A second picked group still shows when the first one was dismissed.
    expect(merchantVariantHint(groups, ['Lidl Gdansk', 'ZABKA'], new Set(['LIDL']))?.subject).toBe('ZABKA');
  });

  it('names the variants without any number', () => {
    expect(merchantVariantsText(groups[0], t)).toContain('LIDL SP Z O O');
    const three = group('ORLEN', ['ORLEN A', 'Orlen B', 'orlen c', 'Orlen D']);
    const text = merchantVariantsText(three, t);
    expect(text).toContain('ORLEN A, Orlen B');
    expect(text).not.toContain('Orlen D');
  });
});

describe('replaceMergedMerchants', () => {
  it('a merged-away picked merchant becomes the merge target, once', () => {
    expect(replaceMergedMerchants(['zabka z123', 'Biedronka'], ['Zabka Z123', 'ZABKA'], 'Zabka')).toEqual([
      'Zabka',
      'Biedronka',
    ]);
    expect(replaceMergedMerchants(['Zabka', 'ZABKA'], ['ZABKA'], 'Zabka')).toEqual(['Zabka']);
    expect(replaceMergedMerchants(['Lidl'], ['ZABKA'], 'Zabka')).toEqual(['Lidl']);
  });
});

describe('moveTheRestHint (H7)', () => {
  it('moveTheRest is null without a preview or with an empty one', () => {
    expect(moveTheRestHint(null)).toBeNull();
    expect(moveTheRestHint(preview({ totalCount: 0, groups: [] }))).toBeNull();
  });

  it('subject is the rule id', () => {
    expect(moveTheRestHint(preview())).toEqual({
      id: 'moveTheRest',
      slot: 'expenseDetail',
      subject: 'rule-1',
      write: true,
    });
  });

  it('asks only after a category change on an expense with a merchant that has a rule', () => {
    const rules = [{ id: 'rule-1', merchantNormalized: 'lidl' }];
    expect(ruleForMerchant(rules, '  LIDL ')?.id).toBe('rule-1');
    expect(ruleForMerchant(rules, 'Zabka')).toBeNull();
    expect(ruleForMerchant(rules, '   ')).toBeNull();
    expect(shouldAskMoveTheRest({ previousCategoryId: 'a', newCategoryId: 'b', merchant: 'Lidl' })).toBe(true);
    expect(shouldAskMoveTheRest({ previousCategoryId: 'a', newCategoryId: 'a', merchant: 'Lidl' })).toBe(false);
    expect(shouldAskMoveTheRest({ previousCategoryId: 'a', newCategoryId: '', merchant: 'Lidl' })).toBe(false);
    expect(shouldAskMoveTheRest({ previousCategoryId: 'a', newCategoryId: 'b', merchant: ' ' })).toBe(false);
  });

  it('the rule has landed only when it targets the category just picked', () => {
    const live = [cat('local-food', { clientId: 'srv-food' }), cat('srv-shopping')];
    expect(targetsCategory('srv-food', 'local-food', live)).toBe(true);
    expect(targetsCategory('local-food', 'local-food', live)).toBe(true);
    expect(targetsCategory('srv-shopping', 'local-food', live)).toBe(false);
  });
});

describe('moveTheRestLocal (H7, decided on the device)', () => {
  const live = [
    cat('food', { name: 'Food' }),
    cat('shopping', { name: 'Shopping', clientId: 'srv-shopping' }),
    cat('home', { name: 'Home' }),
  ];
  const exp = (id: string, merchant: string, categoryId: string, over: Partial<Expense> = {}): Expense =>
    ({ id, merchant, categoryId, isDeleted: false, isDebt: false, ...over }) as Expense;
  const save = { expense: { id: 'e1' }, previousCategoryId: 'shopping', newCategoryId: 'food', merchant: 'Lidl ' };

  it('shows when other expenses of the merchant sit elsewhere, whatever the rule says', () => {
    const expenses = [
      exp('e1', 'Lidl', 'food'),
      exp('e2', 'LIDL', 'srv-shopping'),
      exp('e3', 'lidl', 'home'),
      exp('e4', 'lidl', 'home'),
    ];
    const local = moveTheRestLocal(expenses, save, live);
    expect(local).toEqual({ subject: 'lidl', merchant: 'Lidl', categoryId: 'shopping' });
    expect(moveTheRestLocalHint(local)).toEqual({
      id: 'moveTheRest',
      slot: 'expenseDetail',
      subject: 'lidl',
      write: true,
    });
  });

  it('only the edited expense → no hint (matched by id, serverId or clientId)', () => {
    expect(moveTheRestLocal([exp('e1', 'Lidl', 'shopping')], save, live)).toBeNull();
    expect(moveTheRestLocal([exp('local-9', 'Lidl', 'shopping', { serverId: 'e1' })], save, live)).toBeNull();
    expect(
      moveTheRestLocal([exp('x', 'Lidl', 'shopping', { clientId: 'c1' })], { ...save, expense: { id: 'e1', clientId: 'c1' } }, live),
    ).toBeNull();
    expect(moveTheRestLocalHint(null)).toBeNull();
  });

  it('ignores rows the re-apply would never move and rows already in the new category', () => {
    const expenses = [
      exp('e1', 'Lidl', 'food'),
      exp('e2', 'Lidl', 'food'),
      exp('e3', 'Lidl', 'shopping', { isDeleted: true }),
      exp('e4', 'Lidl', 'shopping', { isPlanned: true }),
      exp('e5', 'Lidl', 'shopping', { isDebt: true }),
      exp('e6', 'Lidl', 'shopping', { isSplitReceivable: true }),
      exp('e7', 'Lidl', ''),
      exp('e8', 'Biedronka', 'shopping'),
    ];
    expect(moveTheRestLocal(expenses, save, live)).toBeNull();
  });

  it('names the previous category when the rest sits there, else the most common one', () => {
    const expenses = [exp('e2', 'Lidl', 'home'), exp('e3', 'Lidl', 'home'), exp('e4', 'Lidl', 'shopping')];
    expect(moveTheRestLocal(expenses, save, live)?.categoryId).toBe('shopping');
    expect(moveTheRestLocal(expenses, { ...save, previousCategoryId: null }, live)?.categoryId).toBe('home');
    const text = moveTheRestText({ subject: 'lidl', merchant: 'Lidl', categoryId: 'home' }, live, t, (c) => c.name);
    expect(text).toContain('"merchant":"Lidl"');
    expect(text).toContain('"category":"Home"');
  });

  it('asks nothing without a category change or a merchant', () => {
    expect(moveTheRestLocal([exp('e2', 'Lidl', 'home')], { ...save, newCategoryId: 'shopping', previousCategoryId: 'shopping' }, live)).toBeNull();
    expect(moveTheRestLocal([exp('e2', '', 'home')], { ...save, merchant: '  ' }, live)).toBeNull();
  });
});

describe('shouldOfferMoveTheRest', () => {
  const save = { previousCategoryId: 'a', newCategoryId: 'b', merchant: 'Lidl' };
  const ok = { accountId: 'acc', canEdit: true, encryptionTier: 0 as const };

  it('offers H7 on a plain editable account', () => {
    expect(shouldOfferMoveTheRest(save, ok)).toBe(true);
  });

  it('stays silent on an encrypted account (the server learns the rule from ciphertext)', () => {
    expect(shouldOfferMoveTheRest(save, { ...ok, encryptionTier: 1 })).toBe(false);
    expect(shouldOfferMoveTheRest(save, { ...ok, encryptionTier: 2 })).toBe(false);
  });

  it('stays silent for viewers, the demo account and no account', () => {
    expect(shouldOfferMoveTheRest(save, { ...ok, canEdit: false })).toBe(false);
    expect(shouldOfferMoveTheRest(save, { ...ok, accountId: 'demo-personal' })).toBe(false);
    expect(shouldOfferMoveTheRest(save, { ...ok, accountId: null })).toBe(false);
  });

  it('stays silent when the save did not ask', () => {
    expect(shouldOfferMoveTheRest({ ...save, newCategoryId: 'a' }, ok)).toBe(false);
  });
});
