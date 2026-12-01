"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mergeConversationLists = mergeConversationLists;
function mergeConversationLists(pinned, recent) {
    const pinnedIds = new Set(pinned.map((row) => row.id));
    const recentOnly = recent.filter((row) => !pinnedIds.has(row.id));
    return [...pinned, ...recentOnly];
}
//# sourceMappingURL=conversation-list.js.map