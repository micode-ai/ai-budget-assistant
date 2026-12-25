import { keepAttachment } from '../keepAttachment';

const mockCopy = jest.fn();
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@/services/shareIntake', () => ({ deleteSharedFile: jest.fn() }));
jest.mock('expo-file-system/next', () => ({
  Paths: { cache: 'file:///cache' },
  Directory: class {
    exists = true;
    create() {}
  },
  File: class {
    uri: string;
    constructor(a: unknown, name?: string) {
      this.uri = name ? `file:///cache/manual-attachments/${name}` : String(a);
    }
    copy() {
      mockCopy();
    }
  },
}));

beforeEach(() => mockCopy.mockReset());

describe('keepAttachment', () => {
  const shared = { kind: 'pdf' as const, uris: ['file:///cache/shared-intake/a.pdf'] };

  it('copies a shared file out of the purged folder', () => {
    expect(keepAttachment(shared).uris[0]).toMatch(/manual-attachments\/.+\.pdf$/);
    expect(mockCopy).toHaveBeenCalledTimes(1);
  });

  it('leaves a file from elsewhere alone', () => {
    const picked = { kind: 'image' as const, uris: ['file:///cache/ImageManipulator/b.jpg'] };
    expect(keepAttachment(picked)).toEqual(picked);
    expect(mockCopy).not.toHaveBeenCalled();
  });

  it('keeps the original uri when the copy fails, so it is not deleted', () => {
    mockCopy.mockImplementation(() => {
      throw new Error('full');
    });
    expect(keepAttachment(shared)).toEqual(shared);
  });
});
