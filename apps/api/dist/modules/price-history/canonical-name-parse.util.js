"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseCanonicalNameMap = parseCanonicalNameMap;
function parseCanonicalNameMap(raw, count) {
    const out = new Map();
    if (!raw || count <= 0)
        return out;
    let parsed;
    try {
        parsed = JSON.parse(raw);
    }
    catch {
        const start = raw.indexOf('{');
        const end = raw.lastIndexOf('}');
        if (start === -1 || end <= start)
            return out;
        try {
            parsed = JSON.parse(raw.slice(start, end + 1));
        }
        catch {
            return out;
        }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        return out;
    const record = parsed;
    const inner = record.names && typeof record.names === 'object' && !Array.isArray(record.names)
        ? record.names
        : record;
    for (const [key, value] of Object.entries(inner)) {
        const idx = Number.parseInt(key, 10);
        if (!Number.isInteger(idx) || idx < 1 || idx > count)
            continue;
        if (typeof value !== 'string')
            continue;
        const name = value.trim();
        if (!name)
            continue;
        out.set(idx, name);
    }
    return out;
}
//# sourceMappingURL=canonical-name-parse.util.js.map