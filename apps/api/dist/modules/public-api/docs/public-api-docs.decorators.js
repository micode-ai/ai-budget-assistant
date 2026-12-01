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
exports.PUBLIC_COMMON_ERROR_STATUSES = exports.PublicApiErrorResponse = exports.PublicApiErrorObject = void 0;
exports.ApiPublicErrors = ApiPublicErrors;
exports.ApiAccountHeader = ApiAccountHeader;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const public_api_error_1 = require("../public-api-error");
class PublicApiErrorObject {
}
exports.PublicApiErrorObject = PublicApiErrorObject;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: public_api_error_1.PUBLIC_API_ERROR_CODES, example: 'validation_failed' }),
    __metadata("design:type", String)
], PublicApiErrorObject.prototype, "code", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'The request is invalid.' }),
    __metadata("design:type", String)
], PublicApiErrorObject.prototype, "message", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({
        type: 'object',
        additionalProperties: true,
        example: { fields: { amount: ['amount must be a decimal string with at most 2 decimal places'] } },
    }),
    __metadata("design:type", Object)
], PublicApiErrorObject.prototype, "details", void 0);
class PublicApiErrorResponse {
}
exports.PublicApiErrorResponse = PublicApiErrorResponse;
__decorate([
    (0, swagger_1.ApiProperty)({ type: () => PublicApiErrorObject }),
    __metadata("design:type", PublicApiErrorObject)
], PublicApiErrorResponse.prototype, "error", void 0);
exports.PUBLIC_COMMON_ERROR_STATUSES = [400, 401, 403, 404, 429, 503];
function ApiPublicErrors(...extra) {
    const statuses = [...new Set([...exports.PUBLIC_COMMON_ERROR_STATUSES, ...extra])].sort((a, b) => a - b);
    return (0, common_1.applyDecorators)((0, swagger_1.ApiExtraModels)(PublicApiErrorResponse, PublicApiErrorObject), ...statuses.map((status) => (0, swagger_1.ApiResponse)({ status, description: '', schema: { $ref: (0, swagger_1.getSchemaPath)(PublicApiErrorResponse) } })));
}
function ApiAccountHeader() {
    return (0, swagger_1.ApiHeader)({ name: 'X-Account-Id', required: false, schema: { type: 'string', format: 'uuid' } });
}
//# sourceMappingURL=public-api-docs.decorators.js.map