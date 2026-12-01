"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const mcp_enabled_guard_1 = require("./mcp-enabled.guard");
const guard = (env) => new mcp_enabled_guard_1.McpEnabledGuard({ get: (k) => env[k] });
describe('McpEnabledGuard', () => {
    it('404s unless BOTH PUBLIC_API_ENABLED and MCP_ENABLED are true', () => {
        expect(() => guard({}).canActivate()).toThrow(common_1.NotFoundException);
        expect(() => guard({ PUBLIC_API_ENABLED: 'true' }).canActivate()).toThrow(common_1.NotFoundException);
        expect(() => guard({ MCP_ENABLED: 'true' }).canActivate()).toThrow(common_1.NotFoundException);
        expect(() => guard({ PUBLIC_API_ENABLED: 'false', MCP_ENABLED: 'true' }).canActivate()).toThrow(common_1.NotFoundException);
    });
    it('passes when both are on (trimmed, any case)', () => {
        expect(guard({ PUBLIC_API_ENABLED: 'TRUE ', MCP_ENABLED: ' true' }).canActivate()).toBe(true);
    });
});
//# sourceMappingURL=mcp-enabled.guard.spec.js.map