"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConnectionLevel = exports.ACCOUNT_HEADER = exports.CONNECTION_LEVEL_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.CONNECTION_LEVEL_KEY = 'publicApiConnectionLevel';
exports.ACCOUNT_HEADER = 'x-account-id';
const ConnectionLevel = () => (0, common_1.SetMetadata)(exports.CONNECTION_LEVEL_KEY, true);
exports.ConnectionLevel = ConnectionLevel;
//# sourceMappingURL=connection-level.decorator.js.map