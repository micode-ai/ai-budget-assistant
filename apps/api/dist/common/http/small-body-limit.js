"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SMALL_BODY_PATHS = exports.SMALL_BODY_LIMIT_BYTES = void 0;
exports.smallBodyLimit = smallBodyLimit;
const express_1 = require("express");
exports.SMALL_BODY_LIMIT_BYTES = 1024 * 1024;
exports.SMALL_BODY_PATHS = [
    '/api/v1/auth',
    '/webhooks/stripe',
    '/telegram/webhook',
    '/support-telegram/webhook',
    '/whatsapp/webhook',
    '/slack/events',
    '/slack/interactivity',
    '/api/v1/mail/unsubscribe',
];
function smallBodyLimit(limit = exports.SMALL_BODY_LIMIT_BYTES) {
    const keepRaw = (req, _res, buf) => {
        req.rawBody = buf;
    };
    const parsers = [(0, express_1.json)({ limit, verify: keepRaw }), (0, express_1.urlencoded)({ extended: true, limit, verify: keepRaw })];
    return (req, res, next) => {
        const declared = Number(req.headers['content-length']);
        if (Number.isFinite(declared) && declared > limit) {
            res.status(413).json({ statusCode: 413, message: 'Request body is too large' });
            return;
        }
        const run = (i) => {
            if (i === parsers.length)
                return next();
            parsers[i](req, res, (err) => {
                if (err)
                    return next(err);
                run(i + 1);
            });
        };
        run(0);
    };
}
//# sourceMappingURL=small-body-limit.js.map