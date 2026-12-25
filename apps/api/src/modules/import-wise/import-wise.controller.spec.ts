import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BankImportCommitBodyDto } from '../import-bank/dto';
import { WiseImportCommitDto } from './dto';
import { ImportWiseController } from './import-wise.controller';

const row = {
  idx: 0, kind: 'expense', date: '2026-12-20', amount: 5, currencyCode: 'PLN', description: 'x', externalRef: 'wise:1',
  alreadyImported: false, suggestedAccountId: 'house', categorySuggestions: { house: 'c' }, duplicateAccountIds: ['family'],
};
const pipe = { whitelist: true, forbidNonWhitelisted: true };

describe('Wise import on the shared preview (ABA-1040)', () => {
  it('attaches account suggestions to a parsed Wise preview', async () => {
    const service = { parsePreview: jest.fn().mockResolvedValue({ rows: [row], totalRows: 1, importable: 1, skipped: 0 }) };
    const suggestions = { attach: jest.fn((_account, _user, preview) => Promise.resolve(preview)) };
    const controller = new ImportWiseController(service as never, suggestions as never);
    const res = await controller.preview({ accountId: 'acc', user: { id: 'u' } } as never, { buffer: Buffer.from('x') } as never);
    expect(res).toMatchObject({ status: 'parsed', detectedBankId: 'wise', rows: [row] });
    expect(suggestions.attach).toHaveBeenCalledWith('acc', 'u', res);
  });

  it('accepts the new row fields from an older app, and a Wise commit on the bank route', async () => {
    expect(await validate(plainToInstance(WiseImportCommitDto, { rows: [row] }), pipe)).toEqual([]);
    expect(await validate(plainToInstance(BankImportCommitBodyDto, { rows: [row], bankId: 'wise' }), pipe)).toEqual([]);
  });
});
