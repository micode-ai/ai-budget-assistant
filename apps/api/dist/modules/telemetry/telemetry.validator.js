"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DISPLAYS = exports.TELEMETRY_PLATFORMS = exports.FORM_FACTORS = exports.FUNNEL_STATUSES = exports.MAX_EVENTS_PER_BATCH = void 0;
exports.isSafeScreen = isSafeScreen;
exports.sanitizeEvents = sanitizeEvents;
exports.MAX_EVENTS_PER_BATCH = 40;
const EVENT_NAMES = new Set([
    'session_start',
    'screen_view',
    'action',
]);
exports.FUNNEL_STATUSES = ['started', 'completed', 'failed', 'abandoned'];
exports.FORM_FACTORS = ['phone', 'tablet', 'desktop'];
exports.TELEMETRY_PLATFORMS = ['web', 'android', 'ios'];
exports.DISPLAYS = ['standalone', 'browser', 'app'];
const STRING_PROPS = {
    flow: new Set([
        'expense_manual',
        'expense_voice',
        'expense_receipt',
        'income_manual',
        'import_bank',
        'budget_create',
        'chat_message',
        'rate_alert_create',
        'ios_install',
        'import_report',
        'capture_suggestion',
        'gazetka',
    ]),
    status: new Set(exports.FUNNEL_STATUSES),
    formFactor: new Set(exports.FORM_FACTORS),
    display: new Set(exports.DISPLAYS),
    reason: new Set(['amount', 'categories', 'save']),
};
const NUMBER_PROPS = new Set(['ms']);
const SCREEN_MAX_LEN = 120;
const SCREEN_ALLOWED = /^[A-Za-z0-9/_\-[\]()]+$/;
const SEGMENT_STARTS_LIKE_ROUTE = /^[A-Za-z_[(]/;
const SEGMENT_HEX_RUN = /^[0-9a-f]{8,}$/i;
const SEGMENT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isSafeScreen(value) {
    if (typeof value !== 'string')
        return false;
    if (value.length === 0 || value.length > SCREEN_MAX_LEN)
        return false;
    if (!SCREEN_ALLOWED.test(value))
        return false;
    return value
        .split('/')
        .every((segment) => segment.length === 0 ||
        (SEGMENT_STARTS_LIKE_ROUTE.test(segment) &&
            !SEGMENT_HEX_RUN.test(segment) &&
            !SEGMENT_UUID.test(segment)));
}
function sanitizeProps(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return null;
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
        const allowedStrings = Object.prototype.hasOwnProperty.call(STRING_PROPS, key)
            ? STRING_PROPS[key]
            : undefined;
        if (allowedStrings) {
            if (typeof value === 'string' && allowedStrings.has(value))
                out[key] = value;
            continue;
        }
        if (NUMBER_PROPS.has(key) && typeof value === 'number' && Number.isFinite(value)) {
            out[key] = value;
        }
    }
    return Object.keys(out).length > 0 ? out : null;
}
function sanitizeEvents(raw) {
    if (!Array.isArray(raw))
        return [];
    const clean = [];
    for (const entry of raw) {
        if (clean.length >= exports.MAX_EVENTS_PER_BATCH)
            break;
        if (!entry || typeof entry !== 'object')
            continue;
        const candidate = entry;
        if (typeof candidate.name !== 'string' || !EVENT_NAMES.has(candidate.name))
            continue;
        clean.push({
            name: candidate.name,
            screen: isSafeScreen(candidate.screen) ? candidate.screen : null,
            props: sanitizeProps(candidate.props),
        });
    }
    return clean;
}
//# sourceMappingURL=telemetry.validator.js.map