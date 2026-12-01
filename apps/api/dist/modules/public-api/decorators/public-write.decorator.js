"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicWrite = void 0;
const common_1 = require("@nestjs/common");
const account_role_guard_1 = require("../../accounts/guards/account-role.guard");
const trip_archived_guard_1 = require("../../accounts/guards/trip-archived.guard");
const public_write_guard_1 = require("../guards/public-write.guard");
const PublicWrite = () => (0, common_1.applyDecorators)((0, common_1.UseGuards)(public_write_guard_1.PublicWriteGuard, new account_role_guard_1.ViewerBlockGuard(), trip_archived_guard_1.TripArchivedGuard));
exports.PublicWrite = PublicWrite;
//# sourceMappingURL=public-write.decorator.js.map