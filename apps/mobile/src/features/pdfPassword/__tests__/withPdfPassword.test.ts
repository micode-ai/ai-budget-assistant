import { PdfPasswordCancelledError, withPdfPassword } from '../withPdfPassword';
import { usePdfPasswordStore } from '@/stores/pdfPasswordStore';

jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }));

const locked = (code: string) => Object.assign(new Error('locked'), { code });

/** Answers each prompt in turn and records whether it said "wrong password". */
function answerWith(...answers: (string | null)[]) {
  const incorrect: boolean[] = [];
  const unsubscribe = usePdfPasswordStore.subscribe((s) => {
    if (!s.prompt) return;
    incorrect.push(s.prompt.incorrect);
    const next = answers.shift() ?? null;
    queueMicrotask(() => usePdfPasswordStore.getState().answer(next));
  });
  return { incorrect, unsubscribe };
}

describe('withPdfPassword', () => {
  it('does not ask for an unlocked file', async () => {
    const run = jest.fn().mockResolvedValue('ok');
    await expect(withPdfPassword(run)).resolves.toEqual({ value: 'ok', password: undefined });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('asks, says a wrong password is wrong, and returns the one that worked', async () => {
    const { incorrect, unsubscribe } = answerWith('nope', 'secret');
    const run = jest
      .fn()
      .mockRejectedValueOnce(locked('PDF_PASSWORD_REQUIRED'))
      .mockRejectedValueOnce(locked('PDF_PASSWORD_INCORRECT'))
      .mockResolvedValue('ok');
    await expect(withPdfPassword(run)).resolves.toEqual({ value: 'ok', password: 'secret' });
    expect(run.mock.calls.map((c) => c[0])).toEqual([undefined, 'nope', 'secret']);
    expect(incorrect).toEqual([false, true]);
    unsubscribe();
  });

  it('throws a cancel error when the user gives up', async () => {
    const { unsubscribe } = answerWith(null);
    const run = jest.fn().mockRejectedValue(locked('PDF_PASSWORD_REQUIRED'));
    await expect(withPdfPassword(run)).rejects.toBeInstanceOf(PdfPasswordCancelledError);
    expect(run).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('passes other errors through', async () => {
    await expect(withPdfPassword(() => Promise.reject(locked('PARSE_FAILED')))).rejects.toThrow('locked');
    expect(usePdfPasswordStore.getState().prompt).toBeNull();
  });
});
