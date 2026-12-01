"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicWriteGuard = void 0;
const common_1 = require("@nestjs/common");
const public_api_error_1 = require("../public-api-error");
let PublicWriteGuard = class PublicWriteGuard {
    canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const tier = req.oauth?.encryptionTier;
        if (tier === undefined) {
            throw new public_api_error_1.PublicApiError(401, 'invalid_token', 'The access token is missing or invalid.');
        }
        if (tier >= 1) {
            throw new public_api_error_1.PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted and is read-only through the API.');
        }
        return true;
    }
};
exports.PublicWriteGuard = PublicWriteGuard;
exports.PublicWriteGuard = PublicWriteGuard = __decorate([
    (0, common_1.Injectable)()
], PublicWriteGuard);
//# sourceMappingURL=public-write.guard.js.map