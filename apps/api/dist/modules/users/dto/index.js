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
exports.UpdateVoiceDigestDto = exports.ReplaceUserPaymentMethodsDto = exports.UserPaymentMethodItemDto = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const PAYMENT_METHOD_VALUES = ['blik', 'revolut', 'paypal', 'cash', 'other'];
const PAYMENT_HANDLE_REGEX = /^[A-Za-z0-9+ ._-]{1,50}$/;
class UserPaymentMethodItemDto {
}
exports.UserPaymentMethodItemDto = UserPaymentMethodItemDto;
__decorate([
    (0, class_validator_1.IsIn)(PAYMENT_METHOD_VALUES),
    __metadata("design:type", String)
], UserPaymentMethodItemDto.prototype, "method", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    (0, class_validator_1.Matches)(PAYMENT_HANDLE_REGEX),
    __metadata("design:type", String)
], UserPaymentMethodItemDto.prototype, "handle", void 0);
class ReplaceUserPaymentMethodsDto {
}
exports.ReplaceUserPaymentMethodsDto = ReplaceUserPaymentMethodsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(5),
    (0, class_validator_1.ArrayUnique)((item) => item.method, { message: 'Duplicate payment method' }),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => UserPaymentMethodItemDto),
    __metadata("design:type", Array)
], ReplaceUserPaymentMethodsDto.prototype, "paymentMethods", void 0);
const VOICE_DIGEST_CHANNEL_VALUES = ['telegram', 'whatsapp', 'slack'];
const presentIncludingNull = (_, value) => value !== undefined;
class UpdateVoiceDigestDto {
}
exports.UpdateVoiceDigestDto = UpdateVoiceDigestDto;
__decorate([
    (0, class_validator_1.ValidateIf)(presentIncludingNull),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateVoiceDigestDto.prototype, "enabled", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)(presentIncludingNull),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(6),
    __metadata("design:type", Number)
], UpdateVoiceDigestDto.prototype, "day", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)(presentIncludingNull),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(23),
    __metadata("design:type", Number)
], UpdateVoiceDigestDto.prototype, "hour", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)(presentIncludingNull),
    (0, class_validator_1.IsIn)(VOICE_DIGEST_CHANNEL_VALUES),
    __metadata("design:type", String)
], UpdateVoiceDigestDto.prototype, "channel", void 0);
//# sourceMappingURL=index.js.map