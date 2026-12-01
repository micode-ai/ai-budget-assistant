"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_fuel_1 = require("./receipt-fuel");
describe('extractReceiptFuel', () => {
    const lines = [{ totalPrice: 249.87 }, { totalPrice: 12.5 }];
    it('keeps a block that reconciles with a line', () => {
        expect((0, receipt_fuel_1.extractReceiptFuel)({ litres: 38.5, pricePerLitre: 6.49, fuelType: 'diesel' }, lines)).toEqual({
            litres: 38.5,
            pricePerLitre: 6.49,
            fuelType: 'diesel',
        });
    });
    it('drops the block when litres x price misses every line', () => {
        expect((0, receipt_fuel_1.extractReceiptFuel)({ litres: 38.5, pricePerLitre: 6.49, fuelType: 'petrol' }, [{ totalPrice: 180 }])).toBeNull();
    });
    it('drops implausible or missing numbers', () => {
        expect((0, receipt_fuel_1.extractReceiptFuel)({ litres: 0, pricePerLitre: 6, fuelType: 'petrol' }, lines)).toBeNull();
        expect((0, receipt_fuel_1.extractReceiptFuel)({ litres: 4000, pricePerLitre: 0.0625, fuelType: 'petrol' }, [{ totalPrice: 250 }])).toBeNull();
        expect((0, receipt_fuel_1.extractReceiptFuel)({ litres: null, pricePerLitre: 6, fuelType: 'petrol' }, lines)).toBeNull();
        expect((0, receipt_fuel_1.extractReceiptFuel)(null, lines)).toBeNull();
        expect((0, receipt_fuel_1.extractReceiptFuel)('x', lines)).toBeNull();
    });
    it('falls back to "other" for an unknown fuel type', () => {
        expect((0, receipt_fuel_1.extractReceiptFuel)({ litres: 40, pricePerLitre: 6.25, fuelType: 'hydrogen' }, [{ totalPrice: 250 }])?.fuelType).toBe('other');
    });
});
//# sourceMappingURL=receipt-fuel.spec.js.map