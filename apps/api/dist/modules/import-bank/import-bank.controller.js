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
exports.ImportBankController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const platform_express_1 = require("@nestjs/platform-express");
const import_bank_service_1 = require("./import-bank.service");
const ai_preview_service_1 = require("./ai-preview.service");
const mapping_service_1 = require("./mapping/mapping.service");
const dto_1 = require("./dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
let ImportBankController = class ImportBankController {
    constructor(service, mapping, aiPreview) {
        this.service = service;
        this.mapping = mapping;
        this.aiPreview = aiPreview;
    }
    preview(req, file, body = {}, bankId, mappingId, encoding) {
        let inlineMapping;
        if (body.mapping) {
            try {
                inlineMapping = JSON.parse(body.mapping);
            }
            catch { }
        }
        return this.service.parsePreview(req.accountId, req.user.id, file.buffer, {
            bankId, mappingId, encoding,
            inlineMapping,
            delimiter: body.delimiter,
            amountFormat: body.amountFormat,
            dateFormat: body.dateFormat,
        });
    }
    aiConsent(req) {
        return this.aiPreview.grantAiConsent(req.accountId);
    }
    commit(req, dto) {
        return this.service.commit(req.accountId, req.user.id, dto);
    }
    listMappings(req) {
        return this.mapping.list(req.accountId);
    }
    createMapping(req, dto) {
        return this.mapping.create(req.accountId, dto);
    }
    deleteMapping(req, id) {
        return this.mapping.delete(req.accountId, id);
    }
    requestBank(req, file, dto) {
        return this.service.requestBank({ name: req.user.name, email: req.user.email }, dto, file);
    }
};
exports.ImportBankController = ImportBankController;
__decorate([
    (0, common_1.Post)('preview'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { limits: { fileSize: 5 * 1024 * 1024 } })),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Query)('bankId')),
    __param(4, (0, common_1.Query)('mappingId')),
    __param(5, (0, common_1.Query)('encoding')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object, String, String]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "preview", null);
__decorate([
    (0, common_1.Post)('ai-consent'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "aiConsent", null);
__decorate([
    (0, common_1.Post)('commit'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.BankImportCommitBodyDto]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "commit", null);
__decorate([
    (0, common_1.Get)('mappings'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "listMappings", null);
__decorate([
    (0, common_1.Post)('mappings'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateMappingBodyDto]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "createMapping", null);
__decorate([
    (0, common_1.Delete)('mappings/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "deleteMapping", null);
__decorate([
    (0, common_1.Post)('request-bank'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { limits: { fileSize: 5 * 1024 * 1024 } })),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, dto_1.RequestBankBodyDto]),
    __metadata("design:returntype", void 0)
], ImportBankController.prototype, "requestBank", null);
exports.ImportBankController = ImportBankController = __decorate([
    (0, common_1.Controller)('import/bank'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [import_bank_service_1.ImportBankService,
        mapping_service_1.MappingService,
        ai_preview_service_1.ImportBankAiPreviewService])
], ImportBankController);
//# sourceMappingURL=import-bank.controller.js.map