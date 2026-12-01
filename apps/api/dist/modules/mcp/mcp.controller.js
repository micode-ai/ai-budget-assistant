"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var McpController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.McpController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const streamableHttp_js_1 = require("@modelcontextprotocol/sdk/server/streamableHttp.js");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const prisma_service_1 = require("../../database/prisma.service");
const budgets_service_1 = require("../budgets/budgets.service");
const mcp_enabled_guard_1 = require("../oauth/guards/mcp-enabled.guard");
const mcp_config_1 = require("../oauth/mcp.config");
const public_analytics_service_1 = require("../public-api/public-analytics.service");
const public_api_authorizer_service_1 = require("../public-api/public-api-authorizer.service");
const mcp_auth_1 = require("./mcp-auth");
const mcp_server_factory_1 = require("./mcp-server.factory");
let McpController = McpController_1 = class McpController {
    constructor(config, authorizer, prisma, budgets, analytics) {
        this.config = config;
        this.authorizer = authorizer;
        this.prisma = prisma;
        this.budgets = budgets;
        this.analytics = analytics;
        this.logger = new common_1.Logger(McpController_1.name);
    }
    async handle(req, res) {
        if (Array.isArray(req.body)) {
            res.status(400).json({ jsonrpc: '2.0', error: { code: -32600, message: 'Invalid Request: batching is not supported.' }, id: null });
            return;
        }
        const auth = await (0, mcp_auth_1.authenticateMcp)(this.authorizer, this.config, req.headers.authorization);
        if (!auth.ok) {
            res.status(auth.status).setHeader('WWW-Authenticate', auth.wwwAuthenticate);
            res.setHeader('Cache-Control', 'no-store');
            res.json(auth.body);
            return;
        }
        const server = (0, mcp_server_factory_1.createMcpServer)({
            bearer: auth.bearer,
            resource: (0, mcp_config_1.mcpResourceUrl)(this.config),
            authorizer: this.authorizer,
            prisma: this.prisma,
            budgets: this.budgets,
            analytics: this.analytics,
        });
        const transport = new streamableHttp_js_1.StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.on('close', () => {
            void transport.close().catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'McpController.closeTransport'));
            void server.close().catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'McpController.closeServer'));
        });
        try {
            await server.connect(transport);
            await transport.handleRequest(req, res, req.body);
        }
        catch (err) {
            this.logger.warn(`mcp request failed: ${err?.name ?? 'Error'}`);
            if (!res.headersSent)
                res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null });
        }
    }
    get(res) {
        methodNotAllowed(res);
    }
    remove(res) {
        methodNotAllowed(res);
    }
};
exports.McpController = McpController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], McpController.prototype, "handle", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], McpController.prototype, "get", null);
__decorate([
    (0, common_1.Delete)(),
    __param(0, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], McpController.prototype, "remove", null);
exports.McpController = McpController = McpController_1 = __decorate([
    (0, swagger_1.ApiExcludeController)(),
    (0, common_1.Controller)('mcp'),
    (0, common_1.UseGuards)(mcp_enabled_guard_1.McpEnabledGuard),
    __metadata("design:paramtypes", [config_1.ConfigService,
        public_api_authorizer_service_1.PublicApiAuthorizer,
        prisma_service_1.PrismaService,
        budgets_service_1.BudgetsService,
        public_analytics_service_1.PublicAnalyticsService])
], McpController);
function methodNotAllowed(res) {
    res.status(405).setHeader('Allow', 'POST');
    res.json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null });
}
//# sourceMappingURL=mcp.controller.js.map