"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const telemetry_validator_1 = require("./telemetry.validator");
describe('isSafeScreen', () => {
    it('accepts a route pattern, including a dynamic segment and a group', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('expense/new')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/[id]')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('(tabs)/index')).toBe(true);
    });
    it('accepts the other shapes real routes in this app actually take', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('_layout')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('/expense/new')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('settings/import/preview')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('wallet/rate-alerts')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/components/ExpenseDetailsCard')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('(auth)/forgot-password')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('price-history/community')).toBe(true);
    });
    it('rejects a resolved id, which is the leak this rule exists for', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('/expense/8f3c1d2e-4a5b-6c7d-8e9f-0a1b2c3d4e5f')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/8f3c1d2e4a5b6')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/12345')).toBe(false);
    });
    it('rejects a UUID whichever nibble it starts with — both cases are here on purpose', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('expense/8f3c1d2e-4a5b-6c7d-8e9f-0a1b2c3d4e5f')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/a1b2c3d4-e5f6-7890-abcd-ef1234567890')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/f0000000-0000-0000-0000-000000000000')).toBe(false);
    });
    it('rejects an uppercase-hex UUID, since the shape check is case-insensitive', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('expense/A1B2C3D4-E5F6-7890-ABCD-EF1234567890')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')).toBe(false);
    });
    it('still accepts the hyphenated route names this app really has', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('wallet/rate-alerts')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('wallet/set-balance')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('settings/auto-capture')).toBe(true);
        expect((0, telemetry_validator_1.isSafeScreen)('(auth)/forgot-password')).toBe(true);
    });
    it('rejects a hex id shorter than the old 13-character floor', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('expense/8f3c1d2e4a5')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/deadbeefcafe')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('ab12cd34ef56')).toBe(false);
    });
    it('rejects an amount-shaped value — no call site sends one, but the rule must not accept one', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('1234.56')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('42.50')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('-99.99')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('0.01')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('12345.')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('.12345')).toBe(false);
    });
    it('rejects a dotted merchant string, since no real route name contains a dot', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('Lidl.Warszawa')).toBe(false);
    });
    it('DOES accept a bare word-shaped value — the documented limit of shape validation', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('Biedronka')).toBe(true);
    });
    it('rejects a query string and anything over-long or oddly punctuated', () => {
        expect((0, telemetry_validator_1.isSafeScreen)('expense/new?amount=42.50')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('expense/new;drop')).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)('a'.repeat(121))).toBe(false);
    });
    it('rejects a non-string', () => {
        expect((0, telemetry_validator_1.isSafeScreen)(42)).toBe(false);
        expect((0, telemetry_validator_1.isSafeScreen)(null)).toBe(false);
    });
});
describe('sanitizeEvents', () => {
    it('keeps a well-formed event of each allowed name', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'session_start' },
            { name: 'screen_view', screen: 'expense/new' },
            { name: 'action', props: { flow: 'expense_manual', status: 'completed', ms: 1200 } },
        ]);
        expect(out).toEqual([
            { name: 'session_start', screen: null, props: null },
            { name: 'screen_view', screen: 'expense/new', props: null },
            { name: 'action', screen: null, props: { flow: 'expense_manual', status: 'completed', ms: 1200 } },
        ]);
    });
    it('drops an event name nobody allow-listed', () => {
        expect((0, telemetry_validator_1.sanitizeEvents)([{ name: 'expense_amount' }])).toEqual([]);
    });
    it('drops an unknown prop key rather than the whole event', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'action', props: { flow: 'expense_manual', status: 'completed', amount: 42.5 } },
        ]);
        expect(out[0].props).toEqual({ flow: 'expense_manual', status: 'completed' });
    });
    it('drops an allow-listed key whose value is not one of its enumerated values', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'action', props: { flow: 'buying_a_boat', status: 'completed' } },
        ]);
        expect(out[0].props).toEqual({ status: 'completed' });
    });
    it('keeps a failure reason from the closed list and drops anything else (ABA-732)', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'action', props: { flow: 'budget_create', status: 'failed', reason: 'amount' } },
            { name: 'action', props: { flow: 'budget_create', status: 'failed', reason: 'Network error: 42.50 PLN' } },
        ]);
        expect(out[0].props).toEqual({ flow: 'budget_create', status: 'failed', reason: 'amount' });
        expect(out[1].props).toEqual({ flow: 'budget_create', status: 'failed' });
    });
    it('drops a non-finite duration', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'action', props: { flow: 'expense_manual', status: 'failed', ms: Number.NaN } },
        ]);
        expect(out[0].props).toEqual({ flow: 'expense_manual', status: 'failed' });
    });
    it('drops a screen that fails the shape rule but keeps the event', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([{ name: 'screen_view', screen: '/expense/12345' }]);
        expect(out).toEqual([{ name: 'screen_view', screen: null, props: null }]);
    });
    it('one bad event does not cost the good ones in the same batch', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'screen_view', screen: 'expense/new' },
            { name: 'nonsense' },
            { name: 'session_start' },
        ]);
        expect(out.map((e) => e.name)).toEqual(['screen_view', 'session_start']);
    });
    it('ignores a payload-supplied userId completely', () => {
        const out = (0, telemetry_validator_1.sanitizeEvents)([{ name: 'session_start', userId: 'someone-else' }]);
        expect(out[0]).not.toHaveProperty('userId');
    });
    it('caps the batch', () => {
        const many = Array.from({ length: telemetry_validator_1.MAX_EVENTS_PER_BATCH + 5 }, () => ({ name: 'session_start' }));
        expect((0, telemetry_validator_1.sanitizeEvents)(many)).toHaveLength(telemetry_validator_1.MAX_EVENTS_PER_BATCH);
    });
    it('returns an empty list for anything that is not an array', () => {
        expect((0, telemetry_validator_1.sanitizeEvents)(null)).toEqual([]);
        expect((0, telemetry_validator_1.sanitizeEvents)({ name: 'session_start' })).toEqual([]);
    });
});
describe('sanitizeEvents — device props', () => {
    it('keeps a known form factor and display mode beside the flow props', () => {
        const [event] = (0, telemetry_validator_1.sanitizeEvents)([
            {
                name: 'action',
                props: { flow: 'expense_manual', status: 'started', formFactor: 'phone', display: 'standalone' },
            },
        ]);
        expect(event?.props).toEqual({
            flow: 'expense_manual',
            status: 'started',
            formFactor: 'phone',
            display: 'standalone',
        });
    });
    it('drops a raw size or an unknown class rather than storing it', () => {
        const [event] = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'screen_view', screen: 'expenses', props: { formFactor: '1280x720', display: 'kiosk', width: 1280 } },
        ]);
        expect(event?.props).toBeNull();
    });
});
describe('sanitizeEvents — native app display', () => {
    it('keeps the native display value', () => {
        const [event] = (0, telemetry_validator_1.sanitizeEvents)([
            { name: 'session_start', props: { formFactor: 'tablet', display: 'app' } },
        ]);
        expect(event?.props).toEqual({ formFactor: 'tablet', display: 'app' });
    });
    it('still drops device details a native client could be tempted to send', () => {
        const [event] = (0, telemetry_validator_1.sanitizeEvents)([
            {
                name: 'screen_view',
                screen: '(tabs)/index',
                props: { display: 'app', model: 'Pixel 8', os: '14', screenWidth: 412 },
            },
        ]);
        expect(event?.props).toEqual({ display: 'app' });
    });
});
//# sourceMappingURL=telemetry.validator.spec.js.map