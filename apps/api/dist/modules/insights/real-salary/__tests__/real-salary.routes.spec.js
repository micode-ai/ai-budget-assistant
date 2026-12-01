"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const real_salary_validation_1 = require("../real-salary.validation");
const real_salary_validation_2 = require("../real-salary.validation");
describe('real-salary request validation', () => {
    it('accepts a salary key and a positive manual figure', () => {
        expect((0, real_salary_validation_1.validateSalaryProfile)({ salaryKey: 'c|x|PLN', manualPreviousMonthly: 8000 }))
            .toEqual({ salaryKey: 'c|x|PLN', manualPreviousMonthly: 8000 });
    });
    it('accepts clearing both', () => {
        expect((0, real_salary_validation_1.validateSalaryProfile)({ salaryKey: null, manualPreviousMonthly: null }))
            .toEqual({ salaryKey: null, manualPreviousMonthly: null });
    });
    it('rejects a malformed key, a negative or absurd figure, or a missing body', () => {
        expect(() => (0, real_salary_validation_1.validateSalaryProfile)({ salaryKey: 'nopipes', manualPreviousMonthly: null })).toThrow(common_1.BadRequestException);
        expect(() => (0, real_salary_validation_1.validateSalaryProfile)({ salaryKey: 'a|b|PLN', manualPreviousMonthly: -1 })).toThrow(common_1.BadRequestException);
        expect(() => (0, real_salary_validation_1.validateSalaryProfile)({ salaryKey: 'a|b|PLN', manualPreviousMonthly: 1e10 })).toThrow(common_1.BadRequestException);
        expect(() => (0, real_salary_validation_1.validateSalaryProfile)(undefined)).toThrow(common_1.BadRequestException);
    });
    it('accepts a Eurostat country or null, rejects anything else', () => {
        expect((0, real_salary_validation_2.validateInflationCountry)('PL')).toBe('PL');
        expect((0, real_salary_validation_2.validateInflationCountry)(null)).toBeNull();
        expect(() => (0, real_salary_validation_2.validateInflationCountry)('GR')).toThrow(common_1.BadRequestException);
        expect(() => (0, real_salary_validation_2.validateInflationCountry)('pl')).toThrow(common_1.BadRequestException);
    });
});
//# sourceMappingURL=real-salary.routes.spec.js.map