import { normalizeForSearch, createNormalizer } from '../catalogText';

describe('normalizeForSearch', () => {
  it('folds case and diacritics, ł and ё', () => {
    expect(normalizeForSearch('Łódź Ёлка')).toBe('lodz елка');
    expect(normalizeForSearch('Café Ñandú Über')).toBe('cafe nandu uber');
  });
  it('keeps Ukrainian/Belarusian letters and й', () => {
    expect(normalizeForSearch('Їжак')).toBe('їжак');
    expect(normalizeForSearch('Ґанок Єдність Ўзлёт')).toBe('ґанок єдність ўзлет');
    expect(normalizeForSearch('Йогурт')).toBe('йогурт');
  });
  it('keeps the length so indexes map back to the original', () => {
    const t = 'Wpłać kaucję Їжак';
    expect(normalizeForSearch(t).length).toBe(t.length);
  });
});

describe('createNormalizer without String.prototype.normalize (Hermes fallback)', () => {
  const fallback = createNormalizer(null);
  it('never throws and still folds case, ł, ё and common Latin diacritics', () => {
    expect(fallback('Łódź Ёлка')).toBe('lodz елка');
    expect(fallback('Café Ñandú Über zakupów')).toBe('cafe nandu uber zakupow');
  });
  it('keeps Ukrainian/Belarusian letters and й, and the length', () => {
    const t = 'Їжак Ўзлёт Йогурт ąęś';
    expect(fallback(t)).toBe('їжак ўзлет йогурт aes');
    expect(fallback(t).length).toBe(t.length);
  });
  it('is used when the NFD function throws', () => {
    const throwing = createNormalizer(() => {
      throw new RangeError('no ICU');
    });
    expect(throwing('Café')).toBe('cafe');
  });
});
