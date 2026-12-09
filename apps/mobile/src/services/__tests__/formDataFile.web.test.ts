import { appendFormDataFile } from '../formDataFile.web';

// Sentry AI-BUDGET-V: a browser FormData stringified React Native's
// `{ uri, name, type }` descriptor to "[object Object]", so the API received no
// file part. On web the helper must append a real Blob carrying the file name.
describe('appendFormDataFile (web)', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  it('appends the picked bytes as a named Blob, not a stringified object', async () => {
    global.fetch = jest.fn().mockResolvedValue({ blob: async () => new Blob(['a;b\n1;2']) }) as any;
    const form = new FormData();
    await appendFormDataFile(form, 'file', { uri: 'blob:https://app/x', name: 'pko.csv', type: 'text/csv' });

    const part = form.get('file');
    expect(typeof part).not.toBe('string');
    expect((part as File).name).toBe('pko.csv');
    expect((part as File).type).toBe('text/csv');
    expect(await (part as Blob).text()).toBe('a;b\n1;2');
    expect(global.fetch).toHaveBeenCalledWith('blob:https://app/x');
  });
});
