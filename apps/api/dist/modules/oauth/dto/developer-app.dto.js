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
exports.UpdateDeveloperAppDto = exports.CreateDeveloperAppDto = exports.REDIRECT_URI_MESSAGE = void 0;
const class_validator_1 = require("class-validator");
const app_name_util_1 = require("../app-name.util");
const redirect_uri_util_1 = require("../redirect-uri.util");
let AllowedRedirectUris = class AllowedRedirectUris {
    validate(value) {
        return Array.isArray(value) && value.every((v) => typeof v === 'string' && (0, redirect_uri_util_1.isAllowedRedirectUri)(v));
    }
    defaultMessage() {
        return exports.REDIRECT_URI_MESSAGE;
    }
};
AllowedRedirectUris = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'allowedRedirectUris', async: false })
], AllowedRedirectUris);
exports.REDIRECT_URI_MESSAGE = 'each redirect URI must be https:// (or http://localhost / http://127.0.0.1 / http://[::1]) without a fragment or whitespace';
let AllowedRedirectUriShapes = class AllowedRedirectUriShapes {
    validate(value) {
        return Array.isArray(value) && value.every((v) => typeof v === 'string' && (0, redirect_uri_util_1.isAllowedRedirectUriShape)(v));
    }
    defaultMessage() {
        return exports.REDIRECT_URI_MESSAGE;
    }
};
AllowedRedirectUriShapes = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'allowedRedirectUriShapes', async: false })
], AllowedRedirectUriShapes);
let AppNameChars = class AppNameChars {
    validate(value) {
        return typeof value !== 'string' || !(0, app_name_util_1.hasForbiddenChars)(value);
    }
    defaultMessage() {
        return 'app_name_invalid_characters: name must not contain line breaks or control characters';
    }
};
AppNameChars = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'appNameChars', async: false })
], AppNameChars);
let AppNameNotReserved = class AppNameNotReserved {
    validate(value) {
        return typeof value !== 'string' || !(0, app_name_util_1.isReservedAppName)(value);
    }
    defaultMessage() {
        return 'app_name_reserved: name must not be or start with "AI Budget", "AI Budżet" or "MiCode"';
    }
};
AppNameNotReserved = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'appNameReserved', async: false })
], AppNameNotReserved);
let AppDescriptionChars = class AppDescriptionChars {
    validate(value) {
        return typeof value !== 'string' || !(0, app_name_util_1.hasForbiddenChars)(value);
    }
    defaultMessage() {
        return 'app_description_invalid_characters: description must not contain line breaks or control characters';
    }
};
AppDescriptionChars = __decorate([
    (0, class_validator_1.ValidatorConstraint)({ name: 'appDescriptionChars', async: false })
], AppDescriptionChars);
const unlessAbsent = (0, class_validator_1.ValidateIf)((_o, v) => v !== undefined);
const HTTPS_URL = { require_protocol: true, protocols: ['https'] };
class CreateDeveloperAppDto {
}
exports.CreateDeveloperAppDto = CreateDeveloperAppDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 60),
    (0, class_validator_1.Validate)(AppNameChars),
    (0, class_validator_1.Validate)(AppNameNotReserved),
    __metadata("design:type", String)
], CreateDeveloperAppDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    (0, class_validator_1.Validate)(AppDescriptionChars),
    __metadata("design:type", String)
], CreateDeveloperAppDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL),
    __metadata("design:type", String)
], CreateDeveloperAppDto.prototype, "logoUrl", void 0);
__decorate([
    (0, class_validator_1.IsUrl)(HTTPS_URL),
    __metadata("design:type", String)
], CreateDeveloperAppDto.prototype, "homepageUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL),
    __metadata("design:type", String)
], CreateDeveloperAppDto.prototype, "privacyPolicyUrl", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(10),
    (0, class_validator_1.Validate)(AllowedRedirectUris),
    __metadata("design:type", Array)
], CreateDeveloperAppDto.prototype, "redirectUris", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateDeveloperAppDto.prototype, "isConfidential", void 0);
class UpdateDeveloperAppDto {
}
exports.UpdateDeveloperAppDto = UpdateDeveloperAppDto;
__decorate([
    unlessAbsent,
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 60),
    (0, class_validator_1.Validate)(AppNameChars),
    (0, class_validator_1.Validate)(AppNameNotReserved),
    __metadata("design:type", String)
], UpdateDeveloperAppDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    (0, class_validator_1.Validate)(AppDescriptionChars),
    __metadata("design:type", String)
], UpdateDeveloperAppDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL),
    __metadata("design:type", String)
], UpdateDeveloperAppDto.prototype, "logoUrl", void 0);
__decorate([
    unlessAbsent,
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL),
    __metadata("design:type", String)
], UpdateDeveloperAppDto.prototype, "homepageUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL),
    __metadata("design:type", String)
], UpdateDeveloperAppDto.prototype, "privacyPolicyUrl", void 0);
__decorate([
    unlessAbsent,
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(10),
    (0, class_validator_1.Validate)(AllowedRedirectUriShapes),
    __metadata("design:type", Array)
], UpdateDeveloperAppDto.prototype, "redirectUris", void 0);
//# sourceMappingURL=developer-app.dto.js.map