"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const conversation_list_1 = require("./conversation-list");
const row = (id, label = id) => ({ id, label });
describe('mergeConversationLists', () => {
    it('keeps a row that is both pinned and in the recent 20 exactly once, in the pinned block', () => {
        const pinned = [row('c1')];
        const recent = [row('c1'), row('c2')];
        const merged = (0, conversation_list_1.mergeConversationLists)(pinned, recent);
        expect(merged.filter((r) => r.id === 'c1')).toHaveLength(1);
        expect(merged).toEqual([row('c1'), row('c2')]);
    });
    it('includes a pinned row that is outside the recent 20 at all', () => {
        const pinned = [row('old-pin')];
        const recent = [row('c1'), row('c2'), row('c3')];
        const merged = (0, conversation_list_1.mergeConversationLists)(pinned, recent);
        expect(merged.map((r) => r.id)).toContain('old-pin');
        expect(merged).toHaveLength(4);
    });
    it('returns exactly the recent list when nothing is pinned', () => {
        const recent = [row('c1'), row('c2')];
        expect((0, conversation_list_1.mergeConversationLists)([], recent)).toEqual(recent);
    });
    it('returns exactly the pinned list when there is no recent list', () => {
        const pinned = [row('p1'), row('p2')];
        expect((0, conversation_list_1.mergeConversationLists)(pinned, [])).toEqual(pinned);
    });
    it('returns an empty array when both inputs are empty', () => {
        expect((0, conversation_list_1.mergeConversationLists)([], [])).toEqual([]);
    });
    it('preserves the order of each input block: pinned first, then recent minus pinned', () => {
        const pinned = [row('z-pin'), row('a-pin')];
        const recent = [row('m'), row('z-pin'), row('b')];
        const merged = (0, conversation_list_1.mergeConversationLists)(pinned, recent);
        expect(merged.map((r) => r.id)).toEqual(['z-pin', 'a-pin', 'm', 'b']);
    });
    it('does not mutate its inputs', () => {
        const pinned = [row('c1')];
        const recent = [row('c1'), row('c2')];
        const pinnedCopy = [...pinned];
        const recentCopy = [...recent];
        (0, conversation_list_1.mergeConversationLists)(pinned, recent);
        expect(pinned).toEqual(pinnedCopy);
        expect(recent).toEqual(recentCopy);
    });
});
//# sourceMappingURL=conversation-list.spec.js.map