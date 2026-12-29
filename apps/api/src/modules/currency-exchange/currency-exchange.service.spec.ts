import { CurrencyExchangeService } from './currency-exchange.service';

describe('CurrencyExchangeService.create', () => {
  const dto = {
    localId: 'l1', fromCurrency: 'PLN', toCurrency: 'EUR', fromAmount: 0, toAmount: 0, exchangeRate: 0,
    date: '2026-07-05', encryptedPayload: 'cipher', encryptionKeyVersion: 2,
  };
  const make = (findUnique: jest.Mock, create: jest.Mock) =>
    new CurrencyExchangeService({ currencyExchange: { findUnique, create } } as any);

  it('stores the encrypted fields', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'x' });
    await make(jest.fn().mockResolvedValue(null), create).create('a', 'u', dto);
    expect(create.mock.calls[0][0].data).toMatchObject({ encryptedPayload: 'cipher', encryptionKeyVersion: 2 });
  });

  it('answers a resend of the same localId with the stored row', async () => {
    const row = { id: 'x' };
    const create = jest.fn();
    const findUnique = jest.fn().mockResolvedValue(row);
    expect(await make(findUnique, create).create('a', 'u', dto)).toBe(row);
    expect(findUnique).toHaveBeenCalledWith({ where: { accountId_clientId: { accountId: 'a', clientId: 'l1' } } });
    expect(create).not.toHaveBeenCalled();
  });

  it('returns the winner of a concurrent create', async () => {
    const row = { id: 'x' };
    const findUnique = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(row);
    expect(await make(findUnique, jest.fn().mockRejectedValue({ code: 'P2002' })).create('a', 'u', dto)).toBe(row);
  });
});
