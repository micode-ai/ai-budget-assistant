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
exports.GoogleTokenVerifier = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const google_auth_library_1 = require("google-auth-library");
let GoogleTokenVerifier = class GoogleTokenVerifier {
    constructor(configService) {
        this.configService = configService;
        this.client = new google_auth_library_1.OAuth2Client();
        this.audiences = (this.configService.get('GOOGLE_OAUTH_CLIENT_IDS') || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }
    async verify(idToken) {
        if (this.audiences.length === 0) {
            throw new common_1.ServiceUnavailableException('Google sign-in is not configured');
        }
        let ticket;
        try {
            ticket = await this.client.verifyIdToken({ idToken, audience: this.audiences });
        }
        catch {
            throw new common_1.UnauthorizedException('Invalid Google token');
        }
        const payload = ticket.getPayload();
        if (!payload) {
            throw new common_1.UnauthorizedException('Invalid Google token');
        }
        return payload;
    }
};
exports.GoogleTokenVerifier = GoogleTokenVerifier;
exports.GoogleTokenVerifier = GoogleTokenVerifier = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], GoogleTokenVerifier);
//# sourceMappingURL=google-token-verifier.js.map