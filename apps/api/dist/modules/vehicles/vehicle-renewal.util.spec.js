"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vehicle_renewal_util_1 = require("./vehicle-renewal.util");
const d = (s) => new Date(`${s}T00:00:00Z`);
const empty = { nextInsuranceDate: null, nextInspectionDate: null, nextServiceDate: null };
describe('vehicle renewal util', () => {
    it('fires at 14 and 2 days only', () => {
        const today = d('2026-06-01');
        expect((0, vehicle_renewal_util_1.dueRenewals)({ ...empty, nextInsuranceDate: d('2026-06-15') }, today)).toEqual([{ kind: 'insurance', days: 14 }]);
        expect((0, vehicle_renewal_util_1.dueRenewals)({ ...empty, nextInspectionDate: d('2026-06-03') }, today)).toEqual([{ kind: 'inspection', days: 2 }]);
        expect((0, vehicle_renewal_util_1.dueRenewals)({ ...empty, nextServiceDate: d('2026-06-10') }, today)).toEqual([]);
    });
    it('never fires for a past date and ignores the time of day', () => {
        expect((0, vehicle_renewal_util_1.dueRenewals)({ ...empty, nextServiceDate: d('2026-05-30') }, d('2026-06-01'))).toEqual([]);
        expect((0, vehicle_renewal_util_1.daysUntil)(d('2026-06-03'), new Date('2026-06-01T23:59:00Z'))).toBe(2);
    });
    it('nudges within 500 km once per target', () => {
        expect((0, vehicle_renewal_util_1.odometerNudgeDue)(60000, 59500, null)).toBe(true);
        expect((0, vehicle_renewal_util_1.odometerNudgeDue)(60000, 61000, null)).toBe(true);
        expect((0, vehicle_renewal_util_1.odometerNudgeDue)(60000, 59000, null)).toBe(false);
        expect((0, vehicle_renewal_util_1.odometerNudgeDue)(60000, 59800, 60000)).toBe(false);
        expect((0, vehicle_renewal_util_1.odometerNudgeDue)(null, 59800, null)).toBe(false);
        expect((0, vehicle_renewal_util_1.odometerNudgeDue)(60000, null, null)).toBe(false);
    });
    it('rolls a year forward, clamping Feb 29', () => {
        expect((0, vehicle_renewal_util_1.rollForwardYear)(d('2026-06-15')).toISOString().slice(0, 10)).toBe('2027-06-15');
        expect((0, vehicle_renewal_util_1.rollForwardYear)(d('2028-02-29')).toISOString().slice(0, 10)).toBe('2029-02-28');
    });
});
//# sourceMappingURL=vehicle-renewal.util.spec.js.map