"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RecentlyDeletedModule = void 0;
const common_1 = require("@nestjs/common");
const recently_deleted_controller_1 = require("./recently-deleted.controller");
const recently_deleted_service_1 = require("./recently-deleted.service");
let RecentlyDeletedModule = class RecentlyDeletedModule {
};
exports.RecentlyDeletedModule = RecentlyDeletedModule;
exports.RecentlyDeletedModule = RecentlyDeletedModule = __decorate([
    (0, common_1.Module)({
        controllers: [recently_deleted_controller_1.RecentlyDeletedController],
        providers: [recently_deleted_service_1.RecentlyDeletedService],
    })
], RecentlyDeletedModule);
//# sourceMappingURL=recently-deleted.module.js.map