"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const bot_link_code_1 = require("./bot-link-code");
function fakeCache() {
    const counts = new Map();
    return {
        incrementWindow: jest.fn(async (key) => {
            const n = (counts.get(key) ?? 0) + 1;
            counts.set(key, n);
            return n;
        }),
    };
}
describe('bot link codes (ABA-808)', () => {
    it('generates 8 characters from the unambiguous alphabet', () => {
        for (let i = 0; i < 200; i++) {
            const code = (0, bot_link_code_1.generateLinkCode)();
            expect(code).toHaveLength(bot_link_code_1.LINK_CODE_LENGTH);
            for (const ch of code)
                expect(bot_link_code_1.LINK_CODE_ALPHABET).toContain(ch);
        }
        expect(bot_link_code_1.LINK_CODE_ALPHABET).not.toMatch(/[01IOL]/);
    });
    it('normalises what the user typed', () => {
        expect((0, bot_link_code_1.normalizeLinkCode)(' abcd-ef 23 ')).toBe('ABCDEF23');
    });
    it('caps attempts per chat identity', async () => {
        const cache = fakeCache();
        for (let i = 0; i < bot_link_code_1.LINK_ATTEMPTS_PER_IDENTITY; i++) {
            expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'telegram', '42')).toBe(true);
        }
        expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'telegram', '42')).toBe(false);
        expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'telegram', '43')).toBe(true);
    });
    it('caps attempts across a platform, whatever the identity', async () => {
        const cache = fakeCache();
        for (let i = 0; i < bot_link_code_1.LINK_ATTEMPTS_PER_PLATFORM; i++) {
            expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'whatsapp', `+48${i}`)).toBe(true);
        }
        expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'whatsapp', '+48new')).toBe(false);
        expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'slack', 'U1')).toBe(true);
    });
    it('fails closed when Redis is unavailable', async () => {
        const cache = { incrementWindow: jest.fn().mockRejectedValue(new Error('down')) };
        expect(await (0, bot_link_code_1.linkAttemptAllowed)(cache, 'slack', 'U1')).toBe(false);
    });
});
//# sourceMappingURL=bot-link-code.spec.js.map