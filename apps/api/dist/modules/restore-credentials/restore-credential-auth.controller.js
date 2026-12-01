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
Object.defineProperty(exports, "__esModule", { value: true });
exports.RestoreCredentialAuthController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const restore_credentials_service_1 = require("./restore-credentials.service");
const dto_1 = require("./dto");
let RestoreCredentialAuthController = class RestoreCredentialAuthController {
    constructor(service) {
        this.service = service;
    }
    getOptions() {
        return this.service.getAuthenticationOptions();
    }
    verify(dto) {
        return this.service.verifyAuthentication(dto.response);
    }
};
exports.RestoreCredentialAuthController = RestoreCredentialAuthController;
__decorate([
    (0, common_1.Get)('options'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], RestoreCredentialAuthController.prototype, "getOptions", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.VerifyRestoreAuthenticationDto]),
    __metadata("design:returntype", void 0)
], RestoreCredentialAuthController.prototype, "verify", null);
exports.RestoreCredentialAuthController = RestoreCredentialAuthController = __decorate([
    (0, common_1.Controller)('auth/restore'),
    __metadata("design:paramtypes", [restore_credentials_service_1.RestoreCredentialsService])
], RestoreCredentialAuthController);
//# sourceMappingURL=restore-credential-auth.controller.js.map