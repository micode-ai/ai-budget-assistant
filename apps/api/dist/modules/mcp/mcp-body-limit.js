"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MCP_PATH = exports.MCP_BODY_LIMIT_BYTES = void 0;
exports.mcpBodyLimit = mcpBodyLimit;
const express_1 = require("express");
exports.MCP_BODY_LIMIT_BYTES = 128 * 1024;
exports.MCP_PATH = '/mcp';
function rpcError(res, status, code, message) {
    res.status(status).json({ jsonrpc: '2.0', error: { code, message }, id: null });
}
function mcpBodyLimit(enabled = () => true) {
    const parse = (0, express_1.json)({ limit: exports.MCP_BODY_LIMIT_BYTES });
    return (req, res, next) => {
        if (!enabled())
            return next();
        const declared = Number(req.headers['content-length']);
        if (Number.isFinite(declared) && declared > exports.MCP_BODY_LIMIT_BYTES)
            return rpcError(res, 413, -32000, 'Request body too large.');
        parse(req, res, (err) => {
            if (!err)
                return next();
            if (err.status === 413)
                return rpcError(res, 413, -32000, 'Request body too large.');
            rpcError(res, 400, -32700, 'Parse error.');
        });
    };
}
//# sourceMappingURL=mcp-body-limit.js.map