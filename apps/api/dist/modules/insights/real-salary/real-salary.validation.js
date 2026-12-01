"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateSalaryProfile = validateSalaryProfile;
exports.validateInflationCountry = validateInflationCountry;
const common_1 = require("@nestjs/common");
const coicop_1 = require("./coicop");
const KEY = /^[^|]*\|[^|]*\|[A-Z]{3}$/;
const MAX_MONTHLY = 10_000_000;
function validateSalaryProfile(body) {
    const b = body;
    if (!b || typeof b !== 'object')
        throw new common_1.BadRequestException('Body required');
    const salaryKey = b.salaryKey ?? null;
    const manual = b.manualPreviousMonthly ?? null;
    if (salaryKey !== null && (typeof salaryKey !== 'string' || salaryKey.length > 300 || !KEY.test(salaryKey))) {
        throw new common_1.BadRequestException('Invalid salaryKey');
    }
    if (manual !== null && (typeof manual !== 'number' || !Number.isFinite(manual) || manual <= 0 || manual > MAX_MONTHLY)) {
        throw new common_1.BadRequestException('Invalid manualPreviousMonthly');
    }
    return { salaryKey, manualPreviousMonthly: manual };
}
function validateInflationCountry(value) {
    if (value === null)
        return null;
    if (!(0, coicop_1.isEurostatCountry)(value))
        throw new common_1.BadRequestException('Invalid inflationCountry');
    return value;
}
//# sourceMappingURL=real-salary.validation.js.map