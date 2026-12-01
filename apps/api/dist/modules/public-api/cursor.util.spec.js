"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cursor_util_1 = require("./cursor.util");
const public_api_error_1 = require("./public-api-error");
function expectInvalidCursor(fn) {
    try {
        fn();
    }
    catch (e) {
        expect(e).toBeInstanceOf(public_api_error_1.PublicApiError);
        expect(e.getStatus()).toBe(400);
        expect(e.code).toBe('invalid_cursor');
        return;
    }
    throw new Error('expected invalid_cursor');
}
describe('cursor.util', () => {
    it('round-trips the parts', () => {
        const parts = ['2026-10-31', '6f1c2d3e-0000-4000-8000-000000000001'];
        const c = (0, cursor_util_1.encodeCursor)(parts);
        expect(c).toMatch(/^[A-Za-z0-9_-]+$/);
        expect((0, cursor_util_1.decodeCursor)(c, 2)).toEqual(parts);
    });
    it('is opaque base64url (no padding, URL-safe)', () => {
        const c = (0, cursor_util_1.encodeCursor)(['a?b/c+d', 'ü']);
        expect(c).not.toMatch(/[=+/]/);
        expect((0, cursor_util_1.decodeCursor)(c, 2)).toEqual(['a?b/c+d', 'ü']);
    });
    it.each([
        ['garbage', 'not a cursor!!'],
        ['empty', ''],
        ['not JSON', Buffer.from('hello').toString('base64url')],
        ['not an array', Buffer.from('{"a":1}').toString('base64url')],
        ['non-string parts', Buffer.from('[1,2]').toString('base64url')],
    ])('rejects %s with invalid_cursor', (_label, c) => {
        expectInvalidCursor(() => (0, cursor_util_1.decodeCursor)(c, 2));
    });
    it('rejects a cursor of the wrong arity', () => {
        expectInvalidCursor(() => (0, cursor_util_1.decodeCursor)((0, cursor_util_1.encodeCursor)(['only-one']), 2));
    });
});
//# sourceMappingURL=cursor.util.spec.js.map