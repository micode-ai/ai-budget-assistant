import { detectService, normalizeBillText } from './detect-service';

describe('detectService', () => {
  it.each([
    ['WSPÓLNOTA MIESZKANIOWA', 'OPŁATA ZA LOKAL KWIATOWA 1', 'rent'],
    ['ENERGA - OBRÓT S.A.', 'Rozliczenie energii elektrycznej i świadczenia usługi dystrybucji', 'electricity'],
    ['G.EN. GAZ ENERGIA Sp. z o.o.', 'G.EN. GAZ ENERGIA Sp. z o.o. (2 items)', 'gas'],
    ['Orange Polska', 'Purchase at Orange Polska', 'phone'],
    [null, 'Mieszkanie', 'rent'],
    [null, 'Prąd', 'electricity'],
  ])('knows %s / %s outside the bills category too', (merchant, description, service) => {
    expect(detectService(merchant, description, false)).toBe(service);
    expect(detectService(merchant, description, true)).toBe(service);
  });

  it.each([
    [null, 'Расходы на телефон', 'phone'], [null, 'Mobile number', 'phone'], [null, 'Woda i ścieki', 'water'], [null, 'Factura de la luz', 'electricity'],
    [null, 'Müll 2026', 'waste'], [null, 'Комуналка: опалення', 'heating'], ['PZU', null, 'insurance'], [null, 'Газ за ноябрь', 'gas'],
  ])('reads %s / %s inside the bills category', (merchant, description, service) => {
    expect(detectService(merchant, description, true)).toBe(service);
  });

  it.each(['Woda mineralna', 'Orange juice', 'Gaz pieprzowy', 'Telefon Samsung', 'Meble do mieszkania', 'Google Play', 'Gas'])(
    'does not take "%s" for a bill outside the bills category', (d) => {
      expect(detectService(null, d, false)).toBeNull();
    });

  it.each(['Google', 'Hetzner', 'Alior karta', 'Karta obsługa', 'Посылка', 'Wydruk', 'Bills', 'Bank notification (auto-captured)'])(
    'leaves "%s" without a service', (d) => {
      expect(detectService(null, d, true)).toBeNull();
    });

  it('normalizes case, diacritics and punctuation', () => {
    expect(normalizeBillText('  Opłata—za PRĄD! ')).toBe('oplata za prad');
  });
});
