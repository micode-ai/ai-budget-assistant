"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const expense_location_util_1 = require("./expense-location.util");
describe('buildLocationColumns', () => {
    it('undefined input leaves all columns untouched', () => {
        expect((0, expense_location_util_1.buildLocationColumns)(undefined)).toEqual({
            locationLat: undefined, locationLng: undefined, locationName: undefined,
        });
    });
    it('null input clears all three columns', () => {
        expect((0, expense_location_util_1.buildLocationColumns)(null)).toEqual({
            locationLat: null, locationLng: null, locationName: null,
        });
    });
    it('object with name sets all three', () => {
        expect((0, expense_location_util_1.buildLocationColumns)({ lat: 52.23, lng: 21.01, name: 'Marszałkowska 10' })).toEqual({
            locationLat: 52.23, locationLng: 21.01, locationName: 'Marszałkowska 10',
        });
    });
    it('object without name sets coordinates and CLEARS the stale name', () => {
        expect((0, expense_location_util_1.buildLocationColumns)({ lat: 52.23, lng: 21.01 })).toEqual({
            locationLat: 52.23, locationLng: 21.01, locationName: null,
        });
    });
});
//# sourceMappingURL=expense-location.util.spec.js.map