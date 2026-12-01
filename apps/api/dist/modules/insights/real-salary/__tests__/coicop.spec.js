"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const coicop_1 = require("../coicop");
describe('coicop', () => {
    it('lists TOTAL and the 13 COICOP 2018 divisions', () => {
        expect(coicop_1.DIVISIONS).toEqual([
            'TOTAL', 'CP01', 'CP02', 'CP03', 'CP04', 'CP05', 'CP06', 'CP07',
            'CP08', 'CP09', 'CP10', 'CP11', 'CP12', 'CP13',
        ]);
        expect((0, coicop_1.isDivision)('CP13')).toBe(true);
        expect((0, coicop_1.isDivision)('CP00')).toBe(false);
        expect((0, coicop_1.isDivision)('cp01')).toBe(false);
    });
    it('maps every seed-category icon to a division', () => {
        expect((0, coicop_1.divisionForSeedIcon)('🛒')).toBe('CP01');
        expect((0, coicop_1.divisionForSeedIcon)('🍔')).toBe('CP11');
        expect((0, coicop_1.divisionForSeedIcon)('🍺')).toBe('CP02');
        expect((0, coicop_1.divisionForSeedIcon)('💡')).toBe('CP04');
        expect((0, coicop_1.divisionForSeedIcon)('🚗')).toBe('CP07');
        expect((0, coicop_1.divisionForSeedIcon)('📱')).toBe('CP08');
        expect((0, coicop_1.divisionForSeedIcon)('👕')).toBe('CP03');
        expect((0, coicop_1.divisionForSeedIcon)('📦')).toBe('TOTAL');
        expect((0, coicop_1.divisionForSeedIcon)('🎁')).toBe('CP09');
        expect((0, coicop_1.divisionForSeedIcon)('🦄')).toBeNull();
        expect((0, coicop_1.divisionForSeedIcon)(null)).toBeNull();
    });
    it('guesses the country from a European timezone', () => {
        expect((0, coicop_1.countryFromTimezone)('Europe/Warsaw')).toBe('PL');
        expect((0, coicop_1.countryFromTimezone)('Europe/Athens')).toBe('EL');
        expect((0, coicop_1.countryFromTimezone)('Europe/Kyiv')).toBeNull();
        expect((0, coicop_1.countryFromTimezone)('UTC')).toBeNull();
        expect((0, coicop_1.countryFromTimezone)(undefined)).toBeNull();
    });
    it('knows which countries Eurostat publishes', () => {
        expect(coicop_1.EUROSTAT_COUNTRIES).toContain('PL');
        expect(coicop_1.EUROSTAT_COUNTRIES).toContain('EL');
        expect((0, coicop_1.isEurostatCountry)('PL')).toBe(true);
        expect((0, coicop_1.isEurostatCountry)('GR')).toBe(false);
        expect((0, coicop_1.isEurostatCountry)('UA')).toBe(false);
    });
    it('labels divisions in every app language, falling back to English', () => {
        for (const lang of ['en', 'pl', 'de', 'es', 'fr', 'ru', 'ua', 'be', 'nl', 'pt', 'br']) {
            for (const d of coicop_1.DIVISIONS)
                expect((0, coicop_1.divisionLabel)(d, lang).length).toBeGreaterThan(2);
            if (lang !== 'en')
                expect((0, coicop_1.divisionLabel)('CP01', lang)).not.toBe((0, coicop_1.divisionLabel)('CP01', 'en'));
        }
        expect((0, coicop_1.divisionLabel)('CP01', 'xx')).toBe((0, coicop_1.divisionLabel)('CP01', 'en'));
        expect((0, coicop_1.divisionLabel)('CP01', 'constructor')).toBe((0, coicop_1.divisionLabel)('CP01', 'en'));
        expect((0, coicop_1.divisionLabel)('CP01', '__proto__')).toBe((0, coicop_1.divisionLabel)('CP01', 'en'));
    });
});
//# sourceMappingURL=coicop.spec.js.map