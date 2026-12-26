import { droppedKind, routeDroppedFiles } from '../fileDropRouting';

const f = (name: string, type = '') => ({ name, type });

describe('droppedKind', () => {
  it('reads statements by extension, whatever MIME the OS reports', () => {
    expect(droppedKind(f('a.CSV', 'application/vnd.ms-excel'))).toBe('statement');
    expect(droppedKind(f('a.xlsx'))).toBe('statement');
    expect(droppedKind(f('a.ofx'))).toBe('statement');
    expect(droppedKind(f('a.qfx'))).toBe('statement');
  });

  it('tells a PDF from an image, with or without a MIME type', () => {
    expect(droppedKind(f('a', 'application/pdf'))).toBe('pdf');
    expect(droppedKind(f('a.PDF'))).toBe('pdf');
    expect(droppedKind(f('a', 'image/png'))).toBe('image');
    expect(droppedKind(f('a.jpeg'))).toBe('image');
  });

  it('knows nothing about the rest', () => {
    expect(droppedKind(f('a.docx'))).toBeNull();
    expect(droppedKind(f('a.heic', 'image/heic'))).toBeNull();
    expect(droppedKind(f('a.svg', 'image/svg+xml'))).toBeNull();
  });
});

describe('routeDroppedFiles', () => {
  it('takes the first known file and counts the others', () => {
    const files = [f('notes.docx'), f('b.csv'), f('c.pdf')];
    expect(routeDroppedFiles(files)).toEqual({ file: files[1], kind: 'statement', skipped: 2 });
  });

  it('reports nothing usable', () => {
    expect(routeDroppedFiles([f('a.zip')])).toEqual({ file: null, kind: null, skipped: 1 });
  });
});
