"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TokenOnly = exports.TOKEN_ONLY_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.TOKEN_ONLY_KEY = 'publicApiTokenOnly';
const TokenOnly = () => (0, common_1.SetMetadata)(exports.TOKEN_ONLY_KEY, true);
exports.TokenOnly = TokenOnly;
//# sourceMappingURL=token-only.decorator.js.map