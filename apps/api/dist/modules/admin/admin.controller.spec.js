"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const admin_controller_1 = require("./admin.controller");
describe('AdminController investor metrics', () => {
    it('parses and clamps query params, delegates to the service', async () => {
        const investor = { getInvestorMetrics: jest.fn().mockResolvedValue({ ok: true }) };
        const ctrl = new admin_controller_1.AdminController({}, {}, {}, {}, investor, {}, {});
        const res = await ctrl.getInvestorMetrics('99', '99', '99');
        expect(investor.getInvestorMetrics).toHaveBeenCalledWith({ months: 24, weeks: 26, activationDays: 30 });
        expect(res).toEqual({ ok: true });
    });
    it('applies defaults when params are missing', async () => {
        const investor = { getInvestorMetrics: jest.fn().mockResolvedValue({}) };
        const ctrl = new admin_controller_1.AdminController({}, {}, {}, {}, investor, {}, {});
        await ctrl.getInvestorMetrics(undefined, undefined, undefined);
        expect(investor.getInvestorMetrics).toHaveBeenCalledWith({ months: 6, weeks: 12, activationDays: 3 });
    });
});
describe('AdminController activation report (ABA-731)', () => {
    const make = () => {
        const activation = { getReport: jest.fn().mockResolvedValue({ ok: true }) };
        const ctrl = new admin_controller_1.AdminController({}, {}, {}, {}, {}, {}, activation);
        return { ctrl, activation };
    };
    it('defaults to 26 weeks with internal accounts excluded', async () => {
        const { ctrl, activation } = make();
        await ctrl.getActivationReport(undefined, undefined);
        expect(activation.getReport).toHaveBeenCalledWith({ weeks: 26, includeInternal: false });
    });
    it('clamps weeks and only includes internal accounts on an explicit true', async () => {
        const { ctrl, activation } = make();
        await ctrl.getActivationReport('999', 'true');
        expect(activation.getReport).toHaveBeenLastCalledWith({ weeks: 104, includeInternal: true });
        await ctrl.getActivationReport('1', 'yes');
        expect(activation.getReport).toHaveBeenLastCalledWith({ weeks: 4, includeInternal: false });
    });
});
//# sourceMappingURL=admin.controller.spec.js.map