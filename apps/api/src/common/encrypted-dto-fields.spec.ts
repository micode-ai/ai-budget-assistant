import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { VALIDATION_PIPE_OPTIONS } from './validation-pipe-options';
import { CreateBudgetDto, UpdateBudgetDto } from '../modules/budgets/dto';
import { CreateCategoryDto, UpdateCategoryDto } from '../modules/categories/dto';
import { CreateTagDto, UpdateTagDto } from '../modules/tags/dto';
import { CreateProjectDto, UpdateProjectDto } from '../modules/projects/dto';
import { SetWalletBalanceDto } from '../modules/wallet/dto';

// The mobile stores add these two to every create while E2EE is on. An undeclared one is a 400.
const ENCRYPTED = { encryptedPayload: '{"v":1,"kv":1,"fields":{}}', encryptionKeyVersion: 1 };
const ID = '3f2b8c1e-9a4d-4e6f-b1c2-7d8e9f0a1b2c';

const CASES: Array<[string, new () => object, Record<string, unknown>]> = [
  [
    'POST /budgets',
    CreateBudgetDto,
    { localId: ID, name: 'Food', amount: 0, currencyCode: 'PLN', period: 'monthly', startDate: '2026-12-01' },
  ],
  ['PATCH /budgets/:id', UpdateBudgetDto, { name: 'Food' }],
  ['POST /categories', CreateCategoryDto, { name: 'Food', type: 'expense', clientId: ID }],
  ['PATCH /categories/:id', UpdateCategoryDto, { name: 'Food' }],
  ['POST /tags', CreateTagDto, { name: 'trip', clientId: ID }],
  ['PATCH /tags/:id', UpdateTagDto, { name: 'trip' }],
  ['POST /projects', CreateProjectDto, { localId: ID, name: 'Renovation' }],
  ['PATCH /projects/:id', UpdateProjectDto, { name: 'Renovation' }],
  ['POST /wallet', SetWalletBalanceDto, { currencyCode: 'PLN', initialAmount: 0 }],
];

describe('encrypted fields pass the global ValidationPipe', () => {
  const pipe = new ValidationPipe(VALIDATION_PIPE_OPTIONS);

  it.each(CASES)('%s accepts encryptedPayload and encryptionKeyVersion', async (_route, metatype, body) => {
    const metadata: ArgumentMetadata = { type: 'body', metatype };
    await expect(pipe.transform({ ...body, ...ENCRYPTED }, metadata)).resolves.toMatchObject(ENCRYPTED);
  });
});
