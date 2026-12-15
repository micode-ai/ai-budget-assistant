const deleted: string[] = [];

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-file-system/next', () => {
  const join = (parent: { uri: string } | string, name: string) =>
    `${(typeof parent === 'string' ? parent : parent.uri).replace(/\/$/, '')}/${name}`;
  class Directory {
    uri: string;
    constructor(parent: { uri: string } | string, name?: string) {
      this.uri = name === undefined ? String(parent) : join(parent, name);
    }
    create() {}
    delete() {
      deleted.push(this.uri);
    }
  }
  class File {
    uri: string;
    constructor(parent: { uri: string } | string, name?: string) {
      this.uri = name === undefined ? String(parent) : join(parent, name);
    }
    write() {}
    delete() {
      deleted.push(this.uri);
    }
    get parentDirectory() {
      return new Directory(this.uri.slice(0, this.uri.lastIndexOf('/')));
    }
  }
  return { Directory, File, Paths: { cache: { uri: 'file:///cache/' } } };
});

import { materializeNamedDocument, releaseReceipt, shareFileName } from '../receiptImageCache';

describe('shareFileName', () => {
  it('keeps a document name that is already safe', () => {
    expect(shareFileName('gwarancja.jpg', 'image/jpeg')).toBe('gwarancja.jpg');
    expect(shareFileName('faktura.pdf', 'application/pdf')).toBe('faktura.pdf');
  });

  it('replaces path separators and reserved characters', () => {
    expect(shareFileName('a/b\\c:d?.pdf', 'application/pdf')).toBe('a_b_c_d_.pdf');
  });

  it('adds the extension the content needs and never returns an empty or hidden name', () => {
    expect(shareFileName('Faktura VAT', 'application/pdf')).toBe('Faktura VAT.pdf');
    expect(shareFileName('   ', 'image/jpeg')).toBe('document.jpg');
    expect(shareFileName('..secret', 'image/jpeg')).toBe('secret.jpg');
  });
});

describe('materializeNamedDocument', () => {
  beforeEach(() => {
    deleted.length = 0;
  });

  it('writes the file under the document name, in its own folder', async () => {
    const a = await materializeNamedDocument('gwarancja.jpg', 'AAAA', 'image/jpeg');
    const b = await materializeNamedDocument('gwarancja.jpg', 'BBBB', 'image/jpeg');
    expect(a.isFile).toBe(true);
    expect(a.uri).toMatch(/\/share-\d+\/gwarancja\.jpg$/);
    expect(b.uri).not.toBe(a.uri);
  });

  it('release removes the file and its share folder', async () => {
    const { uri } = await materializeNamedDocument('faktura.pdf', 'AAAA', 'application/pdf');
    await releaseReceipt(uri);
    expect(deleted).toEqual([uri, uri.slice(0, uri.lastIndexOf('/'))]);
  });

  it('release of a plain receipt file leaves the cache folder alone', async () => {
    await releaseReceipt('file:///cache/receipt-abc-1.jpg');
    expect(deleted).toEqual(['file:///cache/receipt-abc-1.jpg']);
  });
});
