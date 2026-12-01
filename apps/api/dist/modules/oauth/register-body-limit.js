"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DCR_REGISTER_PATH = exports.DCR_BODY_LIMIT_BYTES = void 0;
exports.registerBodyLimit = registerBodyLimit;
const express_1 = require("express");
exports.DCR_BODY_LIMIT_BYTES = 16 * 1024;
exports.DCR_REGISTER_PATH = '/oauth/register';
function tooLarge(res) {
    res.status(413).json({ error: 'invalid_client_metadata', error_description: 'request body is too large' });
}
function registerBodyLimit(enabled = () => true) {
    const keepRaw = (req, _res, buf) => {
        req.rawBody = buf;
    };
    const parsers = [
        (0, express_1.json)({ limit: exports.DCR_BODY_LIMIT_BYTES, verify: keepRaw }),
        (0, express_1.urlencoded)({ extended: false, limit: exports.DCR_BODY_LIMIT_BYTES, verify: keepRaw }),
    ];
    return (req, res, next) => {
        if (!enabled())
            return next();
        const declared = Number(req.headers['content-length']);
        if (Number.isFinite(declared) && declared > exports.DCR_BODY_LIMIT_BYTES)
            return tooLarge(res);
        const run = (i) => {
            if (i === parsers.length)
                return next();
            parsers[i](req, res, (err) => {
                if (err) {
                    const status = err.status;
                    if (status === 413)
                        return tooLarge(res);
                    res.status(400).json({ error: 'invalid_client_metadata', error_description: 'the request body could not be parsed' });
                    return;
                }
                run(i + 1);
            });
        };
        run(0);
    };
}
//# sourceMappingURL=register-body-limit.js.map