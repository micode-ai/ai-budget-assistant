import * as fs from 'fs';
import * as path from 'path';

/**
 * ABA-809: tag and project references on expense and income writes are looked up
 * INSIDE the account. A source check, because these lookups sit deep in
 * transactions the existing service specs mock wholesale.
 */
describe('expense and income writes never accept another account\'s tag or project', () => {
  const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  // The expense create path writes its child rows from a util (ABA-1022), so both are read.
  const files = [
    ['expenses', ['expenses/expenses.service.ts', 'expenses/expense-create-writes.util.ts']],
    ['incomes', ['incomes/incomes.service.ts']],
  ] as const;
  const readAll = (paths: readonly string[]) => paths.map(read).join('\n');

  it.each(files)('%s: every tag lookup by the client\'s ids is scoped by accountId', (_name, paths) => {
    const src = readAll(paths);
    expect(src).not.toMatch(/where: \{ id: \{ in: (dto\.)?tagIds \} \}/);
    const scoped = /where: \{ accountId, OR: \[\{ id: \{ in: (dto\.)?tagIds \} \}, \{ clientId: \{ in: (dto\.)?tagIds \} \}\] \}/g;
    expect(src.match(scoped)?.length).toBe(2);
  });

  it.each(files)('%s: no project is found by a bare id', (_name, paths) => {
    expect(readAll(paths)).not.toMatch(/project\.findUnique\(\{\s*where: \{ id: (dto\.)?projectId \}/);
  });
});
