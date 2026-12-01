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
exports.ApiOAuthRevokeDocs = exports.ApiOAuthTokenDocs = exports.OAUTH_ERROR_STATUSES = exports.OAuthErrorResponse = exports.OAuthTokenResponse = exports.OAuthRevokeRequest = exports.OAuthTokenRequest = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const oauth_scopes_1 = require("../oauth-scopes");
const oauth_token_service_1 = require("../oauth-token.service");
class OAuthTokenRequest {
}
exports.OAuthTokenRequest = OAuthTokenRequest;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['authorization_code', 'refresh_token'], example: 'authorization_code' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "grant_type", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'aba_ac_Xv3kP9qLm2Rt7Yw1Zb5Nc8Hd4Fg6Js0Ke2Ua9Wi3Oo' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "code", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'https://example.com/oauth/callback' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "redirect_uri", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, minLength: 43, maxLength: 128, example: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "code_verifier", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'aba_rt_8fJ2kL5mN9pQ3rS7tU1vW4xY6zA0bC2dE5fG8hI1jK' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "refresh_token", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: oauth_scopes_1.PUBLIC_SCOPES.join(' ') }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "scope", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'aba_ci_q7Lx2Vb9TmR4kWc8Zp1sYg' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "client_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'aba_cs_W3nR8tY2uI6oP0aS4dF7gH1jK5lZ9xC3vB6nM2qE8rT' }),
    __metadata("design:type", String)
], OAuthTokenRequest.prototype, "client_secret", void 0);
class OAuthRevokeRequest {
}
exports.OAuthRevokeRequest = OAuthRevokeRequest;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'aba_rt_8fJ2kL5mN9pQ3rS7tU1vW4xY6zA0bC2dE5fG8hI1jK' }),
    __metadata("design:type", String)
], OAuthRevokeRequest.prototype, "token", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, enum: ['access_token', 'refresh_token'], example: 'refresh_token' }),
    __metadata("design:type", String)
], OAuthRevokeRequest.prototype, "token_type_hint", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'aba_ci_q7Lx2Vb9TmR4kWc8Zp1sYg' }),
    __metadata("design:type", String)
], OAuthRevokeRequest.prototype, "client_id", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, example: 'aba_cs_W3nR8tY2uI6oP0aS4dF7gH1jK5lZ9xC3vB6nM2qE8rT' }),
    __metadata("design:type", String)
], OAuthRevokeRequest.prototype, "client_secret", void 0);
class OAuthTokenResponse {
}
exports.OAuthTokenResponse = OAuthTokenResponse;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'aba_at_Hq7Wm2Ks9Lp4Nx1Vb6Cz3Rt8Yu5Ie0Oa2Sd7Fg4Jk9L' }),
    __metadata("design:type", String)
], OAuthTokenResponse.prototype, "access_token", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: ['Bearer'], example: 'Bearer' }),
    __metadata("design:type", String)
], OAuthTokenResponse.prototype, "token_type", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: Number, example: 3600 }),
    __metadata("design:type", Number)
], OAuthTokenResponse.prototype, "expires_in", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'aba_rt_Pz4Xc8Vb2Nm6Lk0Jh3Gf7Ds1Aq5We9Rt2Yu6Io0Pa' }),
    __metadata("design:type", String)
], OAuthTokenResponse.prototype, "refresh_token", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'expenses:read expenses:write categories:read' }),
    __metadata("design:type", String)
], OAuthTokenResponse.prototype, "scope", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        type: String,
        format: 'uuid',
        isArray: true,
        example: ['7c9e1a3b-5d7f-4b2c-8e4a-6f8b0d2c4e6a', '2f4a6c8e-0b1d-4f3a-9c5e-7a9b1d3f5e7c'],
    }),
    __metadata("design:type", Array)
], OAuthTokenResponse.prototype, "account_ids", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: String, format: 'uuid', example: '7c9e1a3b-5d7f-4b2c-8e4a-6f8b0d2c4e6a' }),
    __metadata("design:type", String)
], OAuthTokenResponse.prototype, "account_id", void 0);
class OAuthErrorResponse {
}
exports.OAuthErrorResponse = OAuthErrorResponse;
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, enum: oauth_token_service_1.OAUTH_TOKEN_ERROR_CODES, example: 'invalid_grant' }),
    __metadata("design:type", String)
], OAuthErrorResponse.prototype, "error", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: String, example: 'authorization code is invalid, expired or already used' }),
    __metadata("design:type", String)
], OAuthErrorResponse.prototype, "error_description", void 0);
exports.OAUTH_ERROR_STATUSES = [400, 401, 404, 429, 503];
function oauthErrors() {
    return [
        (0, swagger_1.ApiExtraModels)(OAuthErrorResponse),
        ...exports.OAUTH_ERROR_STATUSES.map((status) => (0, swagger_1.ApiResponse)({ status, description: '', schema: { $ref: (0, swagger_1.getSchemaPath)(OAuthErrorResponse) } })),
    ];
}
function oauthBody(type) {
    return [(0, swagger_1.ApiConsumes)('application/x-www-form-urlencoded', 'application/json'), (0, swagger_1.ApiBody)({ type, required: true })];
}
const ApiOAuthTokenDocs = () => (0, common_1.applyDecorators)(...oauthBody(OAuthTokenRequest), (0, swagger_1.ApiResponse)({ status: 200, description: '', type: OAuthTokenResponse }), ...oauthErrors());
exports.ApiOAuthTokenDocs = ApiOAuthTokenDocs;
const ApiOAuthRevokeDocs = () => (0, common_1.applyDecorators)(...oauthBody(OAuthRevokeRequest), (0, swagger_1.ApiResponse)({ status: 200, description: '', schema: { type: 'object', properties: {}, example: {} } }), ...oauthErrors());
exports.ApiOAuthRevokeDocs = ApiOAuthRevokeDocs;
//# sourceMappingURL=oauth-token.doc.js.map