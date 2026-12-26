import i18n from '@/i18n';
import { usePdfPasswordStore } from '@/stores/pdfPasswordStore';

const REQUIRED = 'PDF_PASSWORD_REQUIRED';
const INCORRECT = 'PDF_PASSWORD_INCORRECT';

export class PdfPasswordCancelledError extends Error {
  constructor() {
    super(i18n.t('pdfPassword.locked'));
    this.name = 'PdfPasswordCancelledError';
  }
}

/**
 * Runs a request that uploads a PDF and, while the server says the file is locked, asks for the
 * password and runs it again. Resolves with the password that worked so a follow-up request for
 * the same file (column mapping, AI consent) need not ask twice. Keep it in memory only.
 */
export async function withPdfPassword<T>(
  run: (password?: string) => Promise<T>,
  opts: { password?: string; fileName?: string } = {},
): Promise<{ value: T; password?: string }> {
  let password = opts.password;
  for (;;) {
    try {
      return { value: await run(password), password };
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      if (code !== REQUIRED && code !== INCORRECT) throw error;
      const typed = await usePdfPasswordStore
        .getState()
        .ask({ fileName: opts.fileName, incorrect: code === INCORRECT });
      if (!typed) throw new PdfPasswordCancelledError();
      password = typed;
    }
  }
}
