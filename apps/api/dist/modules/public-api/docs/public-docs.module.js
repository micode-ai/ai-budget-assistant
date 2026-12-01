"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicDocsModule = void 0;
const common_1 = require("@nestjs/common");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const public_docs_controller_1 = require("./public-docs.controller");
let PublicDocsModule = class PublicDocsModule {
};
exports.PublicDocsModule = PublicDocsModule;
exports.PublicDocsModule = PublicDocsModule = __decorate([
    (0, common_1.Module)({
        controllers: [public_docs_controller_1.PublicDocsController],
        providers: [public_api_enabled_guard_1.PublicApiEnabledGuard],
    })
], PublicDocsModule);
//# sourceMappingURL=public-docs.module.js.map