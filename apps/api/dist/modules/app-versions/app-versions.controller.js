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
exports.AppVersionsController = void 0;
const common_1 = require("@nestjs/common");
const app_versions_service_1 = require("./app-versions.service");
const dto_1 = require("./dto");
let AppVersionsController = class AppVersionsController {
    constructor(service) {
        this.service = service;
    }
    async check(q) {
        return this.service.check(q.platform, q.version);
    }
};
exports.AppVersionsController = AppVersionsController;
__decorate([
    (0, common_1.Get)('check'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.CheckAppVersionQueryDto]),
    __metadata("design:returntype", Promise)
], AppVersionsController.prototype, "check", null);
exports.AppVersionsController = AppVersionsController = __decorate([
    (0, common_1.Controller)('app-versions'),
    __metadata("design:paramtypes", [app_versions_service_1.AppVersionsService])
], AppVersionsController);
//# sourceMappingURL=app-versions.controller.js.map