"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const split_calculator_1 = require("./split-calculator");
const item = (id, totalPrice) => ({ id, totalPrice });
describe('resolveItemSplit', () => {
    it('assigns a whole item to its single claimant', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 30)], [{ participantId: 'p1', itemIds: ['i1'] }], 30);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 30 }]);
        expect(out.ownShare).toBe(0);
    });
    it('splits a shared item equally between its claimants', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 60)], [
            { participantId: 'p1', itemIds: ['wine'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ], 60);
        expect(out.shares).toEqual([
            { participantId: 'p1', amount: 30 },
            { participantId: 'p2', amount: 30 },
        ]);
    });
    it('leaves unclaimed items with the payer', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 30), item('i2', 20)], [{ participantId: 'p1', itemIds: ['i1'] }], 50);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 30 }]);
        expect(out.ownShare).toBe(20);
    });
    it('gives the rounding remainder to the payer, not a participant', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 10)], [
            { participantId: 'p1', itemIds: ['i1'] },
            { participantId: 'p2', itemIds: ['i1'] },
            { participantId: 'p3', itemIds: ['i1'] },
        ], 10);
        expect(out.shares.map((s) => s.amount)).toEqual([3.33, 3.33, 3.33]);
        expect(out.ownShare).toBe(0.01);
    });
    it('always closes against the bill total', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 33.33), item('i2', 33.33), item('i3', 33.34)], [
            { participantId: 'p1', itemIds: ['i1'] },
            { participantId: 'p2', itemIds: ['i2'] },
        ], 100);
        const sum = out.shares.reduce((a, s) => a + s.amount, 0) + out.ownShare;
        expect(Math.round(sum * 100) / 100).toBe(100);
    });
    it('ignores an assignment referring to an unknown item id', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 30)], [{ participantId: 'p1', itemIds: ['ghost'] }], 30);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 0 }]);
        expect(out.ownShare).toBe(30);
    });
    it('floors the per-head amount rather than rounding it (7-way split)', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 10)], [
            { participantId: 'p1', itemIds: ['i1'] },
            { participantId: 'p2', itemIds: ['i1'] },
            { participantId: 'p3', itemIds: ['i1'] },
            { participantId: 'p4', itemIds: ['i1'] },
            { participantId: 'p5', itemIds: ['i1'] },
            { participantId: 'p6', itemIds: ['i1'] },
            { participantId: 'p7', itemIds: ['i1'] },
        ], 10);
        expect(out.shares.map((s) => s.amount)).toEqual([1.42, 1.42, 1.42, 1.42, 1.42, 1.42, 1.42]);
        expect(out.ownShare).toBe(0.06);
    });
    it('charges exactly 19.99 for a sole claimant of a 19.99 item (no floating-point drift)', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 19.99)], [{ participantId: 'p1', itemIds: ['i1'] }], 19.99);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 19.99 }]);
        expect(out.ownShare).toBe(0);
    });
    it('charges exactly 0.29 for a sole claimant of a 0.29 item (drifts the other way)', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 0.29)], [{ participantId: 'p1', itemIds: ['i1'] }], 0.29);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 0.29 }]);
        expect(out.ownShare).toBe(0);
    });
    it('produces one row per participant even when they appear in multiple assignment entries', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('i1', 10), item('i2', 20)], [
            { participantId: 'p1', itemIds: ['i1'] },
            { participantId: 'p1', itemIds: ['i2'] },
        ], 30);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 30 }]);
        expect(out.ownShare).toBe(0);
    });
});
describe('resolveItemSplit — receipt-wide discount (ABA-549)', () => {
    const lidl = [
        item('beer-heineken', 28.74),
        item('beer-gosciniec', 13.98),
        item('chicken-legs', 13.25),
        item('chicken-halves', 15.99),
        item('bags', 2.92),
    ];
    it('charges a proportional share of what was PAID, not the gross line prices', () => {
        const out = (0, split_calculator_1.resolveItemSplit)(lidl, [{ participantId: 'edik', itemIds: ['chicken-legs', 'chicken-halves'] }], 54.92, 19.96);
        expect(out.shares).toEqual([{ participantId: 'edik', amount: 21.44 }]);
        expect(out.ownShare).toBe(33.48);
    });
    it('leaves the shares untouched when there is no discount', () => {
        const undiscounted = (0, split_calculator_1.resolveItemSplit)(lidl, [{ participantId: 'edik', itemIds: ['chicken-legs', 'chicken-halves'] }], 74.88);
        expect(undiscounted.shares).toEqual([{ participantId: 'edik', amount: 29.24 }]);
    });
    it('still divides a shared line equally after discounting it', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 60), item('bread', 40)], [
            { participantId: 'p1', itemIds: ['wine'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ], 80, 20);
        expect(out.shares).toEqual([
            { participantId: 'p1', amount: 24 },
            { participantId: 'p2', amount: 24 },
        ]);
    });
    it('never lets the shares exceed what was paid', () => {
        const out = (0, split_calculator_1.resolveItemSplit)(lidl, [{ participantId: 'p1', itemIds: lidl.map((i) => i.id) }], 54.92, 19.96);
        const sum = out.shares.reduce((acc, sh) => acc + sh.amount, 0);
        expect(sum).toBeLessThanOrEqual(54.92);
        expect(out.ownShare).toBeGreaterThanOrEqual(0);
    });
    it('ignores nonsense discount data rather than zeroing everyone out', () => {
        const swallowed = (0, split_calculator_1.resolveItemSplit)([item('i1', 30)], [{ participantId: 'p1', itemIds: ['i1'] }], 30, 30);
        expect(swallowed.shares).toEqual([{ participantId: 'p1', amount: 30 }]);
        const negative = (0, split_calculator_1.resolveItemSplit)([item('i1', 30)], [{ participantId: 'p1', itemIds: ['i1'] }], 30, -5);
        expect(negative.shares).toEqual([{ participantId: 'p1', amount: 30 }]);
    });
    it('carries the discount through an in-place reassignment (ABA-546 path)', () => {
        const { result } = (0, split_calculator_1.reassignSplitItem)(lidl, [{ participantId: 'edik', itemIds: ['chicken-legs'] }], 'chicken-halves', ['edik'], 54.92, 19.96);
        expect(result.shares).toEqual([{ participantId: 'edik', amount: 21.44 }]);
    });
});
describe('resolveItemSplit — explicit per-line shares (ABA-550)', () => {
    it('honours a hand-set share and leaves the rest of the line to the payer', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('chicken', 15.99)], [{ participantId: 'edik', itemIds: ['chicken'], itemShareBp: { chicken: 6000 } }], 15.99);
        expect(out.shares).toEqual([{ participantId: 'edik', amount: 9.59 }]);
        expect(out.ownShare).toBe(6.4);
    });
    it('accepts a share entered as money by converting it to basis points upstream', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('chicken', 15.99)], [{ participantId: 'edik', itemIds: ['chicken'], itemShareBp: { chicken: 4003 } }], 15.99);
        expect(out.shares).toEqual([{ participantId: 'edik', amount: 6.4 }]);
    });
    it('splits three ways by hand, leaving the remainder to the payer', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 100)], [
            { participantId: 'edik', itemIds: ['wine'], itemShareBp: { wine: 4000 } },
            { participantId: 'olya', itemIds: ['wine'], itemShareBp: { wine: 3000 } },
        ], 100);
        expect(out.shares).toEqual([
            { participantId: 'edik', amount: 40 },
            { participantId: 'olya', amount: 30 },
        ]);
        expect(out.ownShare).toBe(30);
    });
    it('mixes a hand-split line and an equally-divided one on the same receipt', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 100), item('bread', 20)], [
            { participantId: 'p1', itemIds: ['wine', 'bread'], itemShareBp: { wine: 6000 } },
            { participantId: 'p2', itemIds: ['wine', 'bread'] },
        ], 120);
        expect(out.shares).toEqual([
            { participantId: 'p1', amount: 70 },
            { participantId: 'p2', amount: 10 },
        ]);
        expect(out.ownShare).toBe(40);
    });
    it('leaves every pre-existing split untouched when no share is set', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 60)], [
            { participantId: 'p1', itemIds: ['wine'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ], 60);
        expect(out.shares).toEqual([
            { participantId: 'p1', amount: 30 },
            { participantId: 'p2', amount: 30 },
        ]);
    });
    it('composes with the receipt-wide discount', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 100)], [{ participantId: 'p1', itemIds: ['wine'], itemShareBp: { wine: 6000 } }], 80, 20);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 48 }]);
    });
    it('cannot invent money from a nonsense share', () => {
        const over = (0, split_calculator_1.resolveItemSplit)([item('i1', 10)], [{ participantId: 'p1', itemIds: ['i1'], itemShareBp: { i1: 99999 } }], 10);
        expect(over.shares).toEqual([{ participantId: 'p1', amount: 10 }]);
        expect(over.ownShare).toBe(0);
        const negative = (0, split_calculator_1.resolveItemSplit)([item('i1', 10)], [{ participantId: 'p1', itemIds: ['i1'], itemShareBp: { i1: -500 } }], 10);
        expect(negative.shares).toEqual([{ participantId: 'p1', amount: 0 }]);
    });
    it('gives nothing to a claimant left without a share on a hand-split line', () => {
        const out = (0, split_calculator_1.resolveItemSplit)([item('wine', 100)], [
            { participantId: 'p1', itemIds: ['wine'], itemShareBp: { wine: 7000 } },
            { participantId: 'p2', itemIds: ['wine'] },
        ], 100);
        expect(out.shares).toEqual([
            { participantId: 'p1', amount: 70 },
            { participantId: 'p2', amount: 0 },
        ]);
    });
});
describe('resolveEqualSplit', () => {
    it('divides the bill among the participants and the payer', () => {
        const out = (0, split_calculator_1.resolveEqualSplit)(['p1', 'p2', 'p3'], 100);
        expect(out.shares.map((s) => s.amount)).toEqual([25, 25, 25]);
        expect(out.ownShare).toBe(25);
    });
    it('gives the rounding remainder to the payer', () => {
        const out = (0, split_calculator_1.resolveEqualSplit)(['p1', 'p2'], 10);
        expect(out.shares.map((s) => s.amount)).toEqual([3.33, 3.33]);
        expect(out.ownShare).toBe(3.34);
    });
    it('handles a single participant', () => {
        const out = (0, split_calculator_1.resolveEqualSplit)(['p1'], 7);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 3.5 }]);
        expect(out.ownShare).toBe(3.5);
    });
    it('floors the per-head amount rather than rounding it', () => {
        const out = (0, split_calculator_1.resolveEqualSplit)(['p1'], 3.55);
        expect(out.shares).toEqual([{ participantId: 'p1', amount: 1.77 }]);
        expect(out.ownShare).toBe(1.78);
    });
});
describe('allocateItemShares', () => {
    const line = (id, totalPrice, claimantCount = 1) => ({ id, totalPrice, claimantCount });
    const totalOf = (shares) => Math.round(shares.reduce((sum, s) => sum + s.amount, 0) * 100);
    const storedTotal = (lines) => {
        const out = (0, split_calculator_1.resolveItemSplit)(lines.map((l) => ({ id: l.id, totalPrice: l.totalPrice })), [
            { participantId: 'p1', itemIds: lines.map((l) => l.id) },
            ...lines.flatMap((l) => Array.from({ length: Math.max(0, l.claimantCount - 1) }, (_, i) => ({
                participantId: `other-${l.id}-${i}`,
                itemIds: [l.id],
            }))),
        ], 1_000_000);
        return out.shares.find((s) => s.participantId === 'p1')?.amount ?? 0;
    };
    it('gives an unshared line its whole price', () => {
        expect((0, split_calculator_1.allocateItemShares)([line('i1', 30)], 30)).toEqual([{ id: 'i1', amount: 30, sharedWith: 1 }]);
    });
    it('halves a line shared with one other person', () => {
        expect((0, split_calculator_1.allocateItemShares)([line('wine', 60, 2)], 30)).toEqual([
            { id: 'wine', amount: 30, sharedWith: 2 },
        ]);
    });
    it('never renders lines that contradict the stored total', () => {
        const lines = [line('a', 0.05, 2), line('b', 0.05, 2)];
        const total = storedTotal(lines);
        expect(total).toBe(0.05);
        expect(totalOf((0, split_calculator_1.allocateItemShares)(lines, total))).toBe(5);
    });
    it('keeps lines summing to the stored total across a spread of thirds', () => {
        const lines = [line('a', 10, 3), line('b', 20, 3), line('c', 0.01, 3), line('d', 7.77, 3)];
        const total = storedTotal(lines);
        expect(totalOf((0, split_calculator_1.allocateItemShares)(lines, total))).toBe(Math.round(total * 100));
    });
    it('hands each leftover cent to the line with the largest remainder', () => {
        expect((0, split_calculator_1.allocateItemShares)([line('a', 1, 3), line('b', 2, 3)], 1)).toEqual([
            { id: 'a', amount: 0.33, sharedWith: 3 },
            { id: 'b', amount: 0.67, sharedWith: 3 },
        ]);
    });
    it('breaks a remainder tie by line order, so the output is deterministic', () => {
        const shares = (0, split_calculator_1.allocateItemShares)([line('a', 1, 3), line('b', 1, 3), line('c', 1, 3)], 1);
        expect(shares.map((s) => s.amount)).toEqual([0.34, 0.33, 0.33]);
        expect(totalOf(shares)).toBe(100);
    });
    it('leaves the lines alone when the shortfall is too big to be rounding', () => {
        const shares = (0, split_calculator_1.allocateItemShares)([line('a', 10), line('b', 10)], 50);
        expect(shares.map((s) => s.amount)).toEqual([10, 10]);
    });
    it('returns nothing for no lines', () => {
        expect((0, split_calculator_1.allocateItemShares)([], 12.34)).toEqual([]);
    });
    it('treats a non-positive claimant count as a single claimant', () => {
        expect((0, split_calculator_1.allocateItemShares)([line('i1', 10, 0)], 10)).toEqual([{ id: 'i1', amount: 10, sharedWith: 1 }]);
    });
});
describe('allocateItemShares — explicit shares and the discount (ABA-549/550)', () => {
    it('prices a line from its hand-set share, not from an equal division', () => {
        const [line] = (0, split_calculator_1.allocateItemShares)([{ id: 'chicken', totalPrice: 15.99, claimantCount: 2, shareBp: 6000 }], 9.59);
        expect(line.amount).toBe(9.59);
        expect(line.shareBp).toBe(6000);
    });
    it('keeps the lines summing to the stored total once a discount has shrunk it', () => {
        const lines = [
            { id: 'chicken-legs', totalPrice: 13.25, claimantCount: 1 },
            { id: 'chicken-halves', totalPrice: 15.99, claimantCount: 1 },
        ];
        const out = (0, split_calculator_1.allocateItemShares)(lines, 21.44);
        const sum = out.reduce((acc, l) => acc + l.amount, 0);
        expect(Math.round(sum * 100) / 100).toBe(21.44);
        expect(out[0].amount).toBeLessThan(out[1].amount);
    });
    it('still lets the lines fall short when a claimed line was deleted', () => {
        const out = (0, split_calculator_1.allocateItemShares)([{ id: 'i1', totalPrice: 10, claimantCount: 1 }], 30);
        expect(out[0].amount).toBe(10);
    });
    it('treats a zero share as no money for that line', () => {
        const out = (0, split_calculator_1.allocateItemShares)([
            { id: 'i1', totalPrice: 10, claimantCount: 2, shareBp: 0 },
            { id: 'i2', totalPrice: 10, claimantCount: 1, shareBp: 10000 },
        ], 10);
        expect(out[0].amount).toBe(0);
        expect(out[1].amount).toBe(10);
    });
});
describe('reassignSplitItem', () => {
    it('replaces one item’s claimants and leaves every other item untouched', () => {
        const items = [item('bread', 10), item('wine', 60)];
        const current = [
            { participantId: 'p1', itemIds: ['bread'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ];
        const { assignments, result } = (0, split_calculator_1.reassignSplitItem)(items, current, 'wine', ['p1', 'p2'], 70);
        expect(assignments).toEqual([
            { participantId: 'p1', itemIds: ['bread', 'wine'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ]);
        expect(result.shares).toEqual([
            { participantId: 'p1', amount: 40 },
            { participantId: 'p2', amount: 30 },
        ]);
        expect(result.ownShare).toBe(0);
    });
    it('reverts an item fully to the payer when the new claimant list is empty', () => {
        const items = [item('wine', 60)];
        const current = [{ participantId: 'p1', itemIds: ['wine'] }];
        const { assignments, result } = (0, split_calculator_1.reassignSplitItem)(items, current, 'wine', [], 60);
        expect(assignments).toEqual([{ participantId: 'p1', itemIds: [] }]);
        expect(result.shares).toEqual([{ participantId: 'p1', amount: 0 }]);
        expect(result.ownShare).toBe(60);
    });
    it('drops the target item from a participant not in the new claimant list, keeping their other claims', () => {
        const items = [item('bread', 10), item('wine', 60)];
        const current = [
            { participantId: 'p1', itemIds: ['bread', 'wine'] },
            { participantId: 'p2', itemIds: [] },
        ];
        const { assignments } = (0, split_calculator_1.reassignSplitItem)(items, current, 'wine', ['p2'], 70);
        expect(assignments).toEqual([
            { participantId: 'p1', itemIds: ['bread'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ]);
    });
    it('is idempotent: reassigning to the same claimant list changes nothing', () => {
        const items = [item('wine', 60)];
        const current = [
            { participantId: 'p1', itemIds: ['wine'] },
            { participantId: 'p2', itemIds: ['wine'] },
        ];
        const { assignments } = (0, split_calculator_1.reassignSplitItem)(items, current, 'wine', ['p1', 'p2'], 60);
        expect(assignments).toEqual(current);
    });
});
//# sourceMappingURL=split-calculator.spec.js.map