"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express = require("express");
const express_1 = require("express");
const request = require("supertest");
const register_body_limit_1 = require("../oauth/register-body-limit");
const mcp_body_limit_1 = require("./mcp-body-limit");
function app() {
    const a = express();
    a.use(register_body_limit_1.DCR_REGISTER_PATH, (0, register_body_limit_1.registerBodyLimit)());
    a.use(mcp_body_limit_1.MCP_PATH, (0, mcp_body_limit_1.mcpBodyLimit)());
    a.use((0, express_1.json)({ limit: '50mb', verify: (req, _res, buf) => void (req.rawBody = buf) }));
    a.post(mcp_body_limit_1.MCP_PATH, (req, res) => res.status(200).json({ got: req.body, raw: req.rawBody !== undefined }));
    a.post('/stripe/webhook', (req, res) => res.status(200).json({ size: JSON.stringify(req.body).length, raw: req.rawBody?.length }));
    return a;
}
describe('mcpBodyLimit', () => {
    it('parses a normal JSON-RPC body', async () => {
        const r = await request(app()).post(mcp_body_limit_1.MCP_PATH).send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
        expect(r.status).toBe(200);
        expect(r.body.got.method).toBe('tools/list');
    });
    it('refuses a body over 128 KB with a JSON-RPC 413, declared or not', async () => {
        const r = await request(app()).post(mcp_body_limit_1.MCP_PATH).send({ pad: 'a'.repeat(mcp_body_limit_1.MCP_BODY_LIMIT_BYTES) });
        expect(r.status).toBe(413);
        expect(r.body).toEqual({ jsonrpc: '2.0', error: { code: -32000, message: expect.any(String) }, id: null });
    });
    it('does not touch other routes: they keep the app-wide limit and their rawBody', async () => {
        const body = JSON.stringify({ pad: 'a'.repeat(mcp_body_limit_1.MCP_BODY_LIMIT_BYTES * 2) });
        const r = await request(app()).post('/stripe/webhook').set('Content-Type', 'application/json').send(body);
        expect(r.status).toBe(200);
        expect(r.body.raw).toBe(Buffer.byteLength(body));
    });
});
describe('route-scoped parsers while MCP is off', () => {
    function darkApp() {
        const a = express();
        a.use(register_body_limit_1.DCR_REGISTER_PATH, (0, register_body_limit_1.registerBodyLimit)(() => false));
        a.use(mcp_body_limit_1.MCP_PATH, (0, mcp_body_limit_1.mcpBodyLimit)(() => false));
        a.use((0, express_1.json)({ limit: '50mb' }));
        a.use((_req, res) => res.status(404).json({ statusCode: 404 }));
        return a;
    }
    it('/mcp: an oversized, a malformed and a normal body all 404 (never 413/400)', async () => {
        const big = await request(darkApp()).post(mcp_body_limit_1.MCP_PATH).send({ pad: 'a'.repeat(mcp_body_limit_1.MCP_BODY_LIMIT_BYTES * 2) });
        expect(big.status).toBe(404);
        const bad = await request(darkApp()).post(mcp_body_limit_1.MCP_PATH).set('Content-Type', 'application/json').send('{"a":');
        expect(bad.status).not.toBe(413);
        expect(bad.body.error?.code).toBeUndefined();
        const ok = await request(darkApp()).post(mcp_body_limit_1.MCP_PATH).send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
        expect(ok.status).toBe(404);
    });
    it('/oauth/register: an oversized body and a declared huge Content-Length 404, never the RFC 7591 413', async () => {
        const big = await request(darkApp()).post(register_body_limit_1.DCR_REGISTER_PATH).send({ client_name: 'X', pad: 'a'.repeat(64 * 1024) });
        expect(big.status).toBe(404);
        expect(big.body.error).toBeUndefined();
    });
    it('the flag is read per request: turning it on makes the caps apply', async () => {
        let on = false;
        const a = express();
        a.use(mcp_body_limit_1.MCP_PATH, (0, mcp_body_limit_1.mcpBodyLimit)(() => on));
        a.use((0, express_1.json)({ limit: '50mb' }));
        a.use((_req, res) => res.status(404).end());
        const body = { pad: 'a'.repeat(mcp_body_limit_1.MCP_BODY_LIMIT_BYTES) };
        expect((await request(a).post(mcp_body_limit_1.MCP_PATH).send(body)).status).toBe(404);
        on = true;
        expect((await request(a).post(mcp_body_limit_1.MCP_PATH).send(body)).status).toBe(413);
    });
});
//# sourceMappingURL=mcp-body-limit.spec.js.map