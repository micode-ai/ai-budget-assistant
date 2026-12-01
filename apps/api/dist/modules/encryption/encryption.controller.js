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
exports.EncryptionController = void 0;
const common_1 = require("@nestjs/common");
const encryption_service_1 = require("./encryption.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const dto_1 = require("./dto");
let EncryptionController = class EncryptionController {
    constructor(encryptionService) {
        this.encryptionService = encryptionService;
    }
    async setupEncryption(req, dto) {
        return this.encryptionService.setupEncryption(req.user.id, dto);
    }
    async getProfile(req) {
        return this.encryptionService.getProfile(req.user.id);
    }
    async resetProfile(req) {
        return this.encryptionService.resetProfile(req.user.id);
    }
    async enableAccountEncryption(req, accountId, dto) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id, 'owner');
        return this.encryptionService.enableAccountEncryption(accountId, req.user.id, dto);
    }
    async getAccountKey(req, accountId) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id);
        return this.encryptionService.getAccountKey(accountId, req.user.id);
    }
    async getAccountEncryptionStatus(req, accountId) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id);
        return this.encryptionService.getAccountEncryptionStatus(accountId);
    }
    async grantKey(req, accountId, dto) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id, 'owner');
        return this.encryptionService.grantKey(accountId, req.user.id, dto);
    }
    async getPendingGrants(req, accountId) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id, 'owner');
        return this.encryptionService.getPendingGrants(accountId);
    }
    async rotateAccountKey(req, accountId, dto) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id, 'owner');
        return this.encryptionService.rotateAccountKey(accountId, req.user.id, dto);
    }
    async getMemberPublicKeys(req, accountId) {
        await this.encryptionService.assertAccountAccess(accountId, req.user.id);
        return this.encryptionService.getMemberPublicKeys(accountId);
    }
    async setupRecovery(req, dto) {
        return this.encryptionService.setupRecovery(req.user.id, dto);
    }
    async recover(dto) {
        return this.encryptionService.recover(dto);
    }
};
exports.EncryptionController = EncryptionController;
__decorate([
    (0, common_1.Post)('setup'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SetupEncryptionDto]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "setupEncryption", null);
__decorate([
    (0, common_1.Get)('profile'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getProfile", null);
__decorate([
    (0, common_1.Delete)('profile'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "resetProfile", null);
__decorate([
    (0, common_1.Post)('account/:accountId/enable'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.EnableAccountEncryptionDto]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "enableAccountEncryption", null);
__decorate([
    (0, common_1.Get)('account/:accountId/key'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getAccountKey", null);
__decorate([
    (0, common_1.Get)('account/:accountId/status'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getAccountEncryptionStatus", null);
__decorate([
    (0, common_1.Post)('account/:accountId/grant-key'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.GrantKeyDto]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "grantKey", null);
__decorate([
    (0, common_1.Get)('account/:accountId/pending-grants'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getPendingGrants", null);
__decorate([
    (0, common_1.Post)('account/:accountId/rotate-key'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.RotateAccountKeyDto]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "rotateAccountKey", null);
__decorate([
    (0, common_1.Get)('members/:accountId/public-keys'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('accountId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getMemberPublicKeys", null);
__decorate([
    (0, common_1.Post)('recovery/setup'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SetupRecoveryDto]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "setupRecovery", null);
__decorate([
    (0, common_1.Post)('recovery/recover'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.RecoverEncryptionDto]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "recover", null);
exports.EncryptionController = EncryptionController = __decorate([
    (0, common_1.Controller)('encryption'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [encryption_service_1.EncryptionService])
], EncryptionController);
//# sourceMappingURL=encryption.controller.js.map