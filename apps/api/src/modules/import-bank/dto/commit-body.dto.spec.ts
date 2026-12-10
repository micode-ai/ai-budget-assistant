import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BankImportCommitBodyDto } from './index';
import { PARSERS } from '../parsers/registry';

describe('BankImportCommitBodyDto.bankId', () => {
  const errorsFor = async (bankId: string) =>
    validate(plainToInstance(BankImportCommitBodyDto, { rows: [], bankId }));

  it('accepts every registered parser id, competitor-app migrations included', async () => {
    for (const { id } of PARSERS) {
      expect(await errorsFor(id)).toHaveLength(0);
    }
    expect(PARSERS.map((p) => p.id)).toEqual(expect.arrayContaining(['monefy', 'wallet', 'moneymanager']));
  });

  it('rejects an id no parser has', async () => {
    expect((await errorsFor('not-a-bank')).length).toBeGreaterThan(0);
  });
});

describe('BankImportCommitBodyDto payment fields', () => {
  const row = (extra: Record<string, unknown>) => ({
    idx: 0, kind: 'expense', date: '2026-05-22', amount: 1, currencyCode: 'PLN',
    description: 'x', externalRef: 'bank:pko:1', alreadyImported: false, ...extra,
  });
  const errorsFor = async (extra: Record<string, unknown>) =>
    validate(plainToInstance(BankImportCommitBodyDto, { rows: [row(extra)], bankId: 'pko' }));

  it('accepts the four methods, a card label, null and absence', async () => {
    for (const paymentMethod of ['cash', 'card', 'transfer', 'other']) {
      expect(await errorsFor({ paymentMethod })).toHaveLength(0);
    }
    expect(await errorsFor({ paymentMethod: 'card', paymentCard: '•8000' })).toHaveLength(0);
    expect(await errorsFor({ paymentMethod: null, paymentCard: null })).toHaveLength(0);
    expect(await errorsFor({})).toHaveLength(0);
  });

  it('rejects an unknown method and an over-long card label', async () => {
    expect((await errorsFor({ paymentMethod: 'crypto' })).length).toBeGreaterThan(0);
    expect((await errorsFor({ paymentCard: 'x'.repeat(41) })).length).toBeGreaterThan(0);
  });
});
