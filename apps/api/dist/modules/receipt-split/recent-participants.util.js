"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECENT_PARTICIPANTS_OVERFETCH_MULTIPLIER = exports.RECENT_PARTICIPANTS_MAX_LIMIT = exports.RECENT_PARTICIPANTS_DEFAULT_LIMIT = void 0;
exports.dedupeRecentParticipantNames = dedupeRecentParticipantNames;
exports.resolveRecentParticipantsLimit = resolveRecentParticipantsLimit;
exports.RECENT_PARTICIPANTS_DEFAULT_LIMIT = 8;
exports.RECENT_PARTICIPANTS_MAX_LIMIT = 20;
exports.RECENT_PARTICIPANTS_OVERFETCH_MULTIPLIER = 10;
function dedupeRecentParticipantNames(rows, limit) {
    const seen = new Set();
    const names = [];
    for (const row of rows) {
        const trimmed = row.name.trim();
        if (!trimmed)
            continue;
        const key = trimmed.toLowerCase();
        if (seen.has(key))
            continue;
        seen.add(key);
        names.push(trimmed);
        if (names.length >= limit)
            break;
    }
    return names;
}
function resolveRecentParticipantsLimit(raw) {
    const parsed = typeof raw === 'string' ? Number(raw) : NaN;
    if (!Number.isFinite(parsed) || parsed <= 0)
        return exports.RECENT_PARTICIPANTS_DEFAULT_LIMIT;
    return Math.min(Math.trunc(parsed), exports.RECENT_PARTICIPANTS_MAX_LIMIT);
}
//# sourceMappingURL=recent-participants.util.js.map