import * as fs from 'fs';
import * as path from 'path';

/**
 * `Expense.receiptImage` is a 0.1-1.5 MB `Bytes` blob and prod runs a 768 MB heap. A Prisma
 * query on `expense` with no top-level `select` loads that blob for every row it returns.
 * This guard (a plain text scan, like the other *-guard specs) fails when a non-spec
 * `prisma.expense.find* / update / upsert` call has no top-level `select`, unless the file is
 * on RECEIPT_PATH_ALLOWLIST below, or when an expense relation is pulled in whole
 * (`expense: true`).
 *
 * Fix: `select: { ...EXPENSE_NO_BLOB, <relations> }` (common/utils/expense-select.ts) or a
 * narrow select of just the columns you read.
 */

const SRC = path.resolve(__dirname, '..', '..');

/**
 * Files whose expense reads genuinely need the blob (or carry the whole row, receipt included).
 * Value = how many select-less expense calls the file may contain. Do NOT add a file to
 * dodge the guard: add a select instead.
 */
const RECEIPT_PATH_ALLOWLIST: Record<string, number> = {
  // mergeExpenses carries the discarded row's receipt onto the survivor.
  'modules/expenses/expense-cross-account.service.ts': 2,
};

const CALL = /\.expense\.(findMany|findFirst|findUnique|findFirstOrThrow|findUniqueOrThrow|update|upsert)\s*\(/g;
const WHOLE_RELATION = /\bexpense:\s*true\b/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (full.endsWith('.ts') && !full.endsWith('.spec.ts') && !full.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

/** Top-level keys of the object literal that is the first argument of a call whose `(` is at `open`. */
function topLevelKeys(src: string, open: number): string[] {
  let depth = 1;
  let i = open + 1;
  while (i < src.length && depth > 0) {
    const c = src[i];
    if ('({['.includes(c)) depth++;
    else if (')}]'.includes(c)) depth--;
    i++;
  }
  const body = src.slice(open + 1, i - 1);
  const keys: string[] = [];
  let d = 0;
  for (let k = 0; k < body.length; k++) {
    const c = body[k];
    if ('({['.includes(c)) d++;
    else if (')}]'.includes(c)) d--;
    else if (d === 1 && (k === 0 || /[\s,{]/.test(body[k - 1]))) {
      // `key:` or shorthand `key,` / `key }`
      const m = /^(\w+)\s*(?::|,|\}|$)/.exec(body.slice(k));
      if (m) {
        keys.push(m[1]);
        k += m[1].length - 1;
      }
    }
  }
  return keys;
}

describe('expense receipt blob guard', () => {
  const violations: string[] = [];
  const allowedSeen: Record<string, number> = {};

  for (const file of walk(SRC)) {
    const rel = path.relative(SRC, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8');
    const lineOf = (idx: number) => src.slice(0, idx).split('\n').length;

    let m: RegExpExecArray | null;
    CALL.lastIndex = 0;
    while ((m = CALL.exec(src))) {
      const open = m.index + m[0].length - 1;
      if (topLevelKeys(src, open).includes('select')) continue;
      if (rel in RECEIPT_PATH_ALLOWLIST) {
        allowedSeen[rel] = (allowedSeen[rel] ?? 0) + 1;
        continue;
      }
      violations.push(`${rel}:${lineOf(m.index)}  expense.${m[1]}() has no top-level select`);
    }

    WHOLE_RELATION.lastIndex = 0;
    while ((m = WHOLE_RELATION.exec(src))) {
      violations.push(`${rel}:${lineOf(m.index)}  \`expense: true\` loads the whole row including the receipt blob`);
    }
  }

  it('every expense read/update selects its columns (never the receipt blob by accident)', () => {
    expect(violations).toEqual([]);
    if (violations.length) {
      throw new Error(
        'These Prisma expense calls would load Expense.receiptImage (0.1-1.5 MB per row):\n' +
          violations.join('\n') +
          '\nAdd `select: { ...EXPENSE_NO_BLOB, <relations> }` (common/utils/expense-select.ts) or a narrow select. ' +
          'Only dedicated receipt paths may load the blob; see docs/wiki/features/receipt-image-memory.md.',
      );
    }
  });

  it('the allow-list stays honest: no stale or over-generous entries', () => {
    for (const [rel, count] of Object.entries(RECEIPT_PATH_ALLOWLIST)) {
      expect({ rel, seen: allowedSeen[rel] ?? 0 }).toEqual({ rel, seen: count });
    }
  });

  it('EXPENSE_NO_BLOB drops exactly receiptImage', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { EXPENSE_NO_BLOB } = require('./expense-select');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Prisma } = require('@prisma/client');
    const all = Object.values(Prisma.ExpenseScalarFieldEnum) as string[];
    expect(Object.keys(EXPENSE_NO_BLOB).sort()).toEqual(all.filter((k) => k !== 'receiptImage').sort());
  });
});
