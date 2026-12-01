"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express = require("express");
const express_1 = require("express");
const request = require("supertest");
const register_body_limit_1 = require("./register-body-limit");
function app() {
    const a = express();
    a.use(register_body_limit_1.DCR_REGISTER_PATH, (0, register_body_limit_1.registerBodyLimit)());
    a.use((0, express_1.json)({ limit: '50mb' }));
    a.post(register_body_limit_1.DCR_REGISTER_PATH, (req, res) => res.status(201).json({ got: req.body }));
    a.post('/other', (req, res) => res.status(200).json({ size: JSON.stringify(req.body).length }));
    return a;
}
describe('registerBodyLimit', () => {
    it('lets a normal registration body through, parsed', async () => {
        const r = await request(app()).post(register_body_limit_1.DCR_REGISTER_PATH).send({ client_name: 'X', redirect_uris: ['https://x.pl/cb'] });
        expect(r.status).toBe(201);
        expect(r.body.got.client_name).toBe('X');
    });
    it('refuses a body over 16 KB with an RFC 7591-shaped 413', async () => {
        expect(register_body_limit_1.DCR_BODY_LIMIT_BYTES).toBe(16 * 1024);
        const r = await request(app())
            .post(register_body_limit_1.DCR_REGISTER_PATH)
            .send({ client_name: 'X', pad: 'a'.repeat(register_body_limit_1.DCR_BODY_LIMIT_BYTES) });
        expect(r.status).toBe(413);
        expect(r.body).toEqual({ error: 'invalid_client_metadata', error_description: expect.any(String) });
    });
    it('a malformed JSON body is a 400 in the RFC shape', async () => {
        const r = await request(app()).post(register_body_limit_1.DCR_REGISTER_PATH).set('Content-Type', 'application/json').send('{"a":');
        expect(r.status).toBe(400);
        expect(r.body.error).toBe('invalid_client_metadata');
    });
    it('does not touch other routes (they keep the app-wide limit)', async () => {
        const r = await request(app()).post('/other').send({ pad: 'a'.repeat(register_body_limit_1.DCR_BODY_LIMIT_BYTES * 2) });
        expect(r.status).toBe(200);
    });
});
//# sourceMappingURL=register-body-limit.spec.js.map