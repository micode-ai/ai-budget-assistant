import { appendFileToForm } from '../multipartFile';

describe('appendFileToForm (native)', () => {
  it('appends the React Native { uri, name, type } part that RN streams from disk', async () => {
    const append = jest.fn();
    const form = { append } as unknown as FormData;

    await appendFileToForm(form, 'file', { uri: 'file:///cache/bank.csv', name: 'bank.csv', type: 'text/csv' });

    expect(append).toHaveBeenCalledWith('file', {
      uri: 'file:///cache/bank.csv',
      name: 'bank.csv',
      type: 'text/csv',
    });
  });
});
