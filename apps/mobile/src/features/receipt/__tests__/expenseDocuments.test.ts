import { base64ByteLength, documentErrorKey, formatDocumentSize } from '../expenseDocuments';

describe('expenseDocuments', () => {
  it('computes decoded length from base64', () => {
    expect(base64ByteLength(Buffer.alloc(10).toString('base64'))).toBe(10);
    expect(base64ByteLength(Buffer.alloc(11).toString('base64'))).toBe(11);
  });
  it('formats sizes', () => {
    expect(formatDocumentSize(100)).toBe('1 KB');
    expect(formatDocumentSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });
  it('maps server error codes', () => {
    expect(documentErrorKey(new Error('documents_limit'))).toBe('limit');
    expect(documentErrorKey(new Error('document_mime'))).toBe('type');
    expect(documentErrorKey(new Error('boom'))).toBe('generic');
  });
});
