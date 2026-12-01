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
exports.RestoreCredentialRegistrationController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const restore_credentials_service_1 = require("./restore-credentials.service");
const dto_1 = require("./dto");
let RestoreCredentialRegistrationController = class RestoreCredentialRegistrationController {
    constructor(service) {
        this.service = service;
    }
    getOptions(req) {
        return this.service.getRegistrationOptions(req.user.id, req.user.email);
    }
    register(req, dto) {
        return this.service.verifyRegistration(req.user.id, dto.response);
    }
    remove(req) {
        return this.service.deleteForUser(req.user.id);
    }
};
exports.RestoreCredentialRegistrationController = RestoreCredentialRegistrationController;
__decorate([
    (0, common_1.Get)('register/options'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], RestoreCredentialRegistrationController.prototype, "getOptions", null);
__decorate([
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.VerifyRestoreRegistrationDto]),
    __metadata("design:returntype", void 0)
], RestoreCredentialRegistrationController.prototype, "register", null);
__decorate([
    (0, common_1.Delete)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], RestoreCredentialRegistrationController.prototype, "remove", null);
exports.RestoreCredentialRegistrationController = RestoreCredentialRegistrationController = __decorate([
    (0, common_1.Controller)('auth/restore'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [restore_credentials_service_1.RestoreCredentialsService])
], RestoreCredentialRegistrationController);
//# sourceMappingURL=restore-credential-registration.controller.js.map