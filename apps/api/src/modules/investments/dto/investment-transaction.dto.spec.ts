import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateInvestmentTransactionDto } from './index';

describe('CreateInvestmentTransactionDto.notes', () => {
  const notesErrors = (notes: unknown) =>
    validateSync(plainToInstance(CreateInvestmentTransactionDto, { notes })).filter((e) => e.property === 'notes');

  it('accepts text and limits its length', () => {
    expect(notesErrors('first buy')).toEqual([]);
    expect(notesErrors('x'.repeat(5001))).toHaveLength(1);
  });
});
