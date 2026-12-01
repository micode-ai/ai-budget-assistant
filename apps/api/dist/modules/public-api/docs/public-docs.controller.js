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
exports.PublicDocsController = void 0;
exports.createRedirectHtmlResolver = createRedirectHtmlResolver;
const path_1 = require("path");
const common_1 = require("@nestjs/common");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const openapi_1 = require("./openapi");
function createRedirectHtmlResolver(resolve = () => require.resolve('swagger-ui-dist/oauth2-redirect.html', { paths: [(0, path_1.dirname)(require.resolve('@nestjs/swagger'))] })) {
    let cached;
    return () => {
        if (cached === undefined) {
            try {
                cached = resolve();
            }
            catch (e) {
                new common_1.Logger(PublicDocsController.name).warn(`swagger-ui oauth2-redirect.html not resolvable: ${e.message}`);
                cached = null;
            }
        }
        return cached;
    };
}
const defaultRedirectHtml = createRedirectHtmlResolver();
let PublicDocsController = class PublicDocsController {
    constructor(redirectHtml = defaultRedirectHtml) {
        this.redirectHtml = redirectHtml;
    }
    redirect(acceptLanguage, res) {
        res.setHeader('Vary', 'Accept-Language');
        res.setHeader('Cache-Control', 'no-store');
        res.redirect(302, `/${(0, openapi_1.docsPath)((0, openapi_1.pickDocsLang)(acceptLanguage))}`);
    }
    oauth2Redirect(res) {
        const file = this.redirectHtml();
        if (!file) {
            res.status(404).end();
            return;
        }
        res.sendFile(file);
    }
};
exports.PublicDocsController = PublicDocsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Headers)('accept-language')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PublicDocsController.prototype, "redirect", null);
__decorate([
    (0, common_1.Get)('oauth2-redirect.html'),
    __param(0, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PublicDocsController.prototype, "oauth2Redirect", null);
exports.PublicDocsController = PublicDocsController = __decorate([
    (0, common_1.Controller)('public/docs'),
    (0, common_1.UseGuards)(public_api_enabled_guard_1.PublicApiEnabledGuard),
    __param(0, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [Function])
], PublicDocsController);
//# sourceMappingURL=public-docs.controller.js.map