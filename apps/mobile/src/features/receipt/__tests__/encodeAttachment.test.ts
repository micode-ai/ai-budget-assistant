import { encodeAttachment } from '../encodeAttachment';
import { uriToBase64 } from '@/utils/fileBase64';
import { compressAndEncodeImage } from '../receiptImage';

jest.mock('@/utils/fileBase64', () => ({ uriToBase64: jest.fn() }));
jest.mock('../receiptImage', () => ({ compressAndEncodeImage: jest.fn() }));

const read = uriToBase64 as jest.Mock;
const compress = compressAndEncodeImage as jest.Mock;

beforeEach(() => jest.resetAllMocks());

describe('encodeAttachment', () => {
  it('sends a PDF as is, with its mime type', async () => {
    read.mockResolvedValue('PDF64');
    await expect(encodeAttachment({ kind: 'pdf', uris: ['file:///a.pdf'] })).resolves.toEqual({
      receiptImageBase64: 'PDF64',
      receiptMimeType: 'application/pdf',
    });
    expect(compress).not.toHaveBeenCalled();
  });

  it('compresses every part of a long receipt, in order', async () => {
    compress.mockImplementation(async (uri: string) => `B:${uri}`);
    await expect(encodeAttachment({ kind: 'image', uris: ['1', '2'] })).resolves.toEqual({
      receiptImageBase64: 'B:1',
      receiptImageParts: [{ imageBase64: 'B:2', mimeType: 'image/jpeg' }],
    });
  });

  it('fails as a whole when one part cannot be read', async () => {
    compress.mockResolvedValueOnce('A').mockRejectedValueOnce(new Error('gone'));
    await expect(encodeAttachment({ kind: 'image', uris: ['1', '2'] })).rejects.toThrow('gone');
  });

  it('fails for a file the draft could not keep', async () => {
    await expect(encodeAttachment({ kind: 'image', uris: [] })).rejects.toThrow('file_gone');
  });

  it('treats an empty PDF read as unreadable', async () => {
    read.mockResolvedValue('');
    await expect(encodeAttachment({ kind: 'pdf', uris: ['file:///a.pdf'] })).rejects.toThrow();
  });
});
