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
exports.CheckAppVersionQueryDto = exports.UpdateAppVersionDto = exports.CreateAppVersionDto = exports.APP_PLATFORMS = void 0;
const class_validator_1 = require("class-validator");
exports.APP_PLATFORMS = ['ios', 'android'];
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
class CreateAppVersionDto {
}
exports.CreateAppVersionDto = CreateAppVersionDto;
__decorate([
    (0, class_validator_1.IsEnum)(exports.APP_PLATFORMS),
    __metadata("design:type", String)
], CreateAppVersionDto.prototype, "platform", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(SEMVER_REGEX, { message: 'latestVersion must be x.y.z' }),
    __metadata("design:type", String)
], CreateAppVersionDto.prototype, "latestVersion", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(SEMVER_REGEX, { message: 'minSupportedVersion must be x.y.z' }),
    __metadata("design:type", String)
], CreateAppVersionDto.prototype, "minSupportedVersion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], CreateAppVersionDto.prototype, "releaseNotes", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsUrl)({ require_tld: false }),
    __metadata("design:type", String)
], CreateAppVersionDto.prototype, "storeUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateAppVersionDto.prototype, "publishedAt", void 0);
class UpdateAppVersionDto {
}
exports.UpdateAppVersionDto = UpdateAppVersionDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(exports.APP_PLATFORMS),
    __metadata("design:type", String)
], UpdateAppVersionDto.prototype, "platform", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(SEMVER_REGEX, { message: 'latestVersion must be x.y.z' }),
    __metadata("design:type", String)
], UpdateAppVersionDto.prototype, "latestVersion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(SEMVER_REGEX, { message: 'minSupportedVersion must be x.y.z' }),
    __metadata("design:type", String)
], UpdateAppVersionDto.prototype, "minSupportedVersion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], UpdateAppVersionDto.prototype, "releaseNotes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsUrl)({ require_tld: false }),
    __metadata("design:type", String)
], UpdateAppVersionDto.prototype, "storeUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], UpdateAppVersionDto.prototype, "publishedAt", void 0);
class CheckAppVersionQueryDto {
}
exports.CheckAppVersionQueryDto = CheckAppVersionQueryDto;
__decorate([
    (0, class_validator_1.IsEnum)(exports.APP_PLATFORMS),
    __metadata("design:type", String)
], CheckAppVersionQueryDto.prototype, "platform", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(SEMVER_REGEX, { message: 'version must be x.y.z' }),
    __metadata("design:type", String)
], CheckAppVersionQueryDto.prototype, "version", void 0);
//# sourceMappingURL=index.js.map