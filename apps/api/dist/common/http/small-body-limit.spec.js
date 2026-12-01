"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const small_body_limit_1 = require("./small-body-limit");
describe('smallBodyLimit (ABA-809)', () => {
    it('covers sign-in and every inbound webhook', () => {
        expect(small_body_limit_1.SMALL_BODY_PATHS).toEqual(expect.arrayContaining(['/api/v1/auth', '/webhooks/stripe', '/telegram/webhook', '/support-telegram/webhook', '/whatsapp/webhook', '/slack/events', '/slack/interactivity', '/api/v1/mail/unsubscribe']));
    });
    it('refuses a declared body over the limit before reading it', () => {
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();
        (0, small_body_limit_1.smallBodyLimit)(10)({ headers: { 'content-length': '11' } }, res, next);
        expect(res.status).toHaveBeenCalledWith(413);
        expect(next).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=small-body-limit.spec.js.map