/** @jest-environment node */
// Node's own FormData/Blob follow the WHATWG spec a browser implements: a
// non-Blob value appended to FormData is coerced to a string. That is the
// defect this module exists to prevent, so the test runs against them, not mocks.
import { appendFileToForm } from '../multipartFile.web';
import { appendFileToForm as appendNative } from '../multipartFile';

const CSV = 'Type,Started Date,Amount\nCARD_PAYMENT,2026-01-15,-50\n';

describe('appendFileToForm (web)', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('appends the picked blob: URL as a real file part, under its name and type', async () => {
    global.fetch = jest.fn().mockResolvedValue(new Response(new Blob([CSV])));
    const form = new FormData();

    await appendFileToForm(form, 'file', { uri: 'blob:http://localhost/abc', name: 'bank.csv', type: 'text/csv' });

    expect(global.fetch).toHaveBeenCalledWith('blob:http://localhost/abc');
    const part = form.get('file');
    expect(part).toBeInstanceOf(Blob);
    expect((part as File).name).toBe('bank.csv');
    expect((part as File).type).toBe('text/csv');
    expect(await (part as File).text()).toBe(CSV);
  });

  it('throws instead of sending a request with no file when the URL cannot be read', async () => {
    global.fetch = jest.fn().mockResolvedValue(new Response(null, { status: 404 }));
    await expect(
      appendFileToForm(new FormData(), 'file', { uri: 'blob:gone', name: 'a.csv', type: 'text/csv' }),
    ).rejects.toThrow(/Could not read the selected file/);
  });

  // The regression itself: the native part in a browser FormData is not a file.
  it('documents why the native part cannot be used on web', async () => {
    const form = new FormData();
    await appendNative(form, 'file', { uri: 'blob:x', name: 'bank.csv', type: 'text/csv' });
    expect(form.get('file')).toBe('[object Object]');
  });
});
