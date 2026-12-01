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
Object.defineProperty(exports, "__esModule", { value: true });
exports.RecoverEncryptionDto = exports.SetupRecoveryDto = exports.RotateAccountKeyDto = exports.GrantKeyDto = exports.EnableAccountEncryptionDto = exports.SetupEncryptionDto = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
class SetupEncryptionDto {
}
exports.SetupEncryptionDto = SetupEncryptionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupEncryptionDto.prototype, "pbkdf2Salt", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupEncryptionDto.prototype, "publicKeyX25519", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupEncryptionDto.prototype, "publicKeyEd25519", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupEncryptionDto.prototype, "wrappedPrivateKeyX25519", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupEncryptionDto.prototype, "wrappedPrivateKeyEd25519", void 0);
class EnableAccountEncryptionDto {
}
exports.EnableAccountEncryptionDto = EnableAccountEncryptionDto;
__decorate([
    (0, class_validator_1.IsIn)([1, 2]),
    __metadata("design:type", Number)
], EnableAccountEncryptionDto.prototype, "tier", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], EnableAccountEncryptionDto.prototype, "wrappedAccountKey", void 0);
class GrantKeyDto {
}
exports.GrantKeyDto = GrantKeyDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], GrantKeyDto.prototype, "targetUserId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], GrantKeyDto.prototype, "wrappedAccountKey", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], GrantKeyDto.prototype, "wrappingMethod", void 0);
class RotatedKeyEntry {
}
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], RotatedKeyEntry.prototype, "userId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], RotatedKeyEntry.prototype, "wrappedAccountKey", void 0);
class RotateAccountKeyDto {
}
exports.RotateAccountKeyDto = RotateAccountKeyDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => RotatedKeyEntry),
    __metadata("design:type", Array)
], RotateAccountKeyDto.prototype, "wrappedKeys", void 0);
class SetupRecoveryDto {
}
exports.SetupRecoveryDto = SetupRecoveryDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupRecoveryDto.prototype, "recoveryKeyPlaintext", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], SetupRecoveryDto.prototype, "wrappedMasterKeyByRecovery", void 0);
class RecoverEncryptionDto {
}
exports.RecoverEncryptionDto = RecoverEncryptionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], RecoverEncryptionDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], RecoverEncryptionDto.prototype, "recoveryKey", void 0);
//# sourceMappingURL=index.js.map