import { chatPrefillHref, readChatPrefill, searchWithoutParam } from '../chatPrefill';

describe('readChatPrefill', () => {
  it('returns the trimmed text of a string param', () => {
    expect(readChatPrefill('  how do I split a bill ')).toBe('how do I split a bill');
  });
  it('takes the first value of an array param', () => {
    expect(readChatPrefill(['a', 'b'])).toBe('a');
  });
  it('returns null for missing or blank values', () => {
    expect(readChatPrefill(undefined)).toBeNull();
    expect(readChatPrefill('   ')).toBeNull();
    expect(readChatPrefill([])).toBeNull();
  });
  it('caps a very long value', () => {
    expect(readChatPrefill('x'.repeat(2000))?.length).toBe(500);
  });
});

describe('chatPrefillHref', () => {
  it('targets the chat tab and encodes the trimmed query', () => {
    expect(chatPrefillHref('  raty & kredyt? 50% ')).toBe('/(tabs)/chat?prefill=raty%20%26%20kredyt%3F%2050%25');
  });
  it('round-trips through readChatPrefill', () => {
    const q = 'Как разделить счёт #2';
    const encoded = chatPrefillHref(q).split('?prefill=')[1];
    expect(readChatPrefill(decodeURIComponent(encoded))).toBe(q);
  });
});

describe('searchWithoutParam', () => {
  it('drops the only param', () => {
    expect(searchWithoutParam('?prefill=hello%20there', 'prefill')).toBe('');
  });
  it('keeps the other params in order', () => {
    expect(searchWithoutParam('?a=1&prefill=x&b=2', 'prefill')).toBe('?a=1&b=2');
  });
  it('drops an empty value too', () => {
    expect(searchWithoutParam('?prefill=', 'prefill')).toBe('');
  });
  it('leaves a search without the param unchanged', () => {
    expect(searchWithoutParam('?a=1', 'prefill')).toBe('?a=1');
    expect(searchWithoutParam('', 'prefill')).toBe('');
  });
});
