import { execFileSync } from 'node:child_process';
import { BadRequestException } from '@nestjs/common';
import { isPdfPasswordError, toPdfPasswordError } from './pdf-password';
import { LOCKED_AES256_PDF, LOCKED_RC4_PDF, OWNER_ONLY_PDF } from './pdf-password.fixtures';

/**
 * Real pdf-parse on really encrypted files, in a plain Node process: pdf.js loads its worker
 * with a dynamic import that Jest cannot run. The error NAME is what the feature hangs on.
 */
const SCRIPT = `
  const { PDFParse } = require('pdf-parse');
  let input = '';
  process.stdin.on('data', (d) => (input += d)).on('end', async () => {
    const out = [];
    for (const { pdf, password } of JSON.parse(input)) {
      const parser = new PDFParse({ data: Buffer.from(pdf, 'base64'), ...(password ? { password } : {}) });
      try { out.push({ text: (await parser.getText()).text }); }
      catch (e) { out.push({ name: e.name }); }
      finally { await parser.destroy(); }
    }
    process.stdout.write(JSON.stringify(out));
  });
`;

function open(cases: { pdf: Buffer; password?: string }[]): { text?: string; name?: string }[] {
  const input = JSON.stringify(cases.map((c) => ({ pdf: c.pdf.toString('base64'), password: c.password })));
  return JSON.parse(execFileSync(process.execPath, ['-e', SCRIPT], { cwd: __dirname, input }).toString());
}

describe('password-protected PDFs: pdf-parse behaviour', () => {
  it.each([
    ['RC4-128', LOCKED_RC4_PDF],
    ['AES-256', LOCKED_AES256_PDF],
  ])('%s: refuses without or with a wrong password, opens with the right one', (_name, pdf) => {
    const [none, wrong, right] = open([{ pdf }, { pdf, password: 'nope' }, { pdf, password: 'secret123' }]);
    expect(none.name).toBe('PasswordException');
    expect(wrong.name).toBe('PasswordException');
    expect(right.text).toContain('1234.56');
  }, 30_000);

  it('opens a file restricted only by an owner password without one', () => {
    expect(open([{ pdf: OWNER_ONLY_PDF }])[0].text).toContain('1234.56');
  }, 30_000);
});

describe('toPdfPasswordError', () => {
  const locked = Object.assign(new Error('No password given'), { name: 'PasswordException' });

  it('asks for a password when none was sent', () => {
    expect(toPdfPasswordError(locked)?.getResponse()).toMatchObject({ code: 'PDF_PASSWORD_REQUIRED' });
  });

  it('says a sent one was wrong, without echoing it', () => {
    const body = toPdfPasswordError(locked, 'hunter2')?.getResponse();
    expect(body).toMatchObject({ code: 'PDF_PASSWORD_INCORRECT' });
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });

  it('leaves other failures alone', () => {
    expect(toPdfPasswordError(new Error('Invalid PDF structure'))).toBeNull();
    expect(isPdfPasswordError(toPdfPasswordError(locked))).toBe(true);
    expect(isPdfPasswordError(new BadRequestException({ code: 'PARSE_FAILED' }))).toBe(false);
    expect(isPdfPasswordError(new BadRequestException('parts_count'))).toBe(false);
  });
});
