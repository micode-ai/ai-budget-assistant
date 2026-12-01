"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_1 = require("@nestjs/common/constants");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const import_bank_controller_1 = require("../import-bank/import-bank.controller");
const import_wise_controller_1 = require("../import-wise/import-wise.controller");
const import_batches_controller_1 = require("./import-batches.controller");
describe('import write routes block viewers (ABA-807)', () => {
    const blocksViewers = (proto, method) => (Reflect.getMetadata(constants_1.GUARDS_METADATA, proto[method]) ?? []).some((g) => g instanceof account_role_guard_1.ViewerBlockGuard || g === account_role_guard_1.ViewerBlockGuard);
    it.each([
        [import_bank_controller_1.ImportBankController.prototype, 'commit'],
        [import_bank_controller_1.ImportBankController.prototype, 'createMapping'],
        [import_bank_controller_1.ImportBankController.prototype, 'deleteMapping'],
        [import_wise_controller_1.ImportWiseController.prototype, 'commit'],
        [import_batches_controller_1.ImportBatchesController.prototype, 'rollback'],
    ])('%#: guarded', (proto, method) => {
        expect(blocksViewers(proto, method)).toBe(true);
    });
});
//# sourceMappingURL=import-viewer-guards.spec.js.map