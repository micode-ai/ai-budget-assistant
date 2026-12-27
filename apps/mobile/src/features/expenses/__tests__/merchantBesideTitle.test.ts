import { merchantBesideTitle } from '../merchantBesideTitle';

describe('merchantBesideTitle', () => {
  it('drops a merchant the title already opens with', () => {
    expect(merchantBesideTitle('Biedronka (11 items)', 'Biedronka')).toBeNull();
    expect(merchantBesideTitle('AUCHAN (15 items)', ' Auchan ')).toBeNull();
  });
  it('keeps a merchant the title does not name', () => {
    expect(merchantBesideTitle('Benzyna 95', 'ELPETROL Sp. z o.o.')).toBe('ELPETROL Sp. z o.o.');
    expect(merchantBesideTitle(undefined, 'Lidl')).toBe('Lidl');
  });
  it('has nothing to print without a merchant', () => {
    expect(merchantBesideTitle('Rent', null)).toBeNull();
    expect(merchantBesideTitle('Rent', '  ')).toBeNull();
  });
});
