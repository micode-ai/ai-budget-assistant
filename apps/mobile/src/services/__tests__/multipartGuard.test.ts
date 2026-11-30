/**
 * Every multipart file upload goes through `appendFileToForm` (`multipartFile.ts`
 * / `.web.ts`). Appending a React Native `{ uri, name, type }` object directly
 * works on Android and silently sends the text "[object Object]" from the web
 * build — the bank-import, Wise and request-a-bank uploads all shipped that way.
 * This scans the app source so the next upload cannot reintroduce it.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOTS = ['src', 'app'].map((d) => path.resolve(__dirname, '../../..', d));
const ALLOWED = new Set([path.resolve(__dirname, '../multipartFile.ts')]);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

// `.append('field', {` … `uri` — an inline object literal carrying a uri.
const INLINE_FILE_PART = /\.append\(\s*['"`][^'"`]+['"`]\s*,\s*\{[^}]*\buri\b/s;

describe('multipart uploads', () => {
  it('never append an inline RN { uri } file object outside multipartFile.ts', () => {
    const offenders = ROOTS.flatMap((r) => walk(r))
      .filter((f) => !ALLOWED.has(f))
      .filter((f) => INLINE_FILE_PART.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(path.resolve(__dirname, '../../..'), f));
    expect(offenders).toEqual([]);
  });

  it('the guard pattern catches the shape that broke web uploads', () => {
    expect(INLINE_FILE_PART.test("form.append('file', { uri: file.uri, name: file.name } as any);")).toBe(true);
    expect(INLINE_FILE_PART.test("form.append('file', {\n  uri: payload.file.uri,\n})")).toBe(true);
    expect(INLINE_FILE_PART.test("await appendFileToForm(form, 'file', file);")).toBe(false);
  });
});
