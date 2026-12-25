import { offerAttachment, peekAttachment, persistableAttachment } from '../manualAttachment';

const pdf = { kind: 'pdf' as const, uris: ['file:///cache/a.pdf'] };

describe('manual attachment hand-off', () => {
  it('returns the offered file for its id, repeatedly', () => {
    const id = offerAttachment(pdf);
    expect(peekAttachment(id)).toEqual(pdf);
    expect(peekAttachment(id)).toEqual(pdf);
  });

  it('gives nothing for a missing, unknown or replaced id', () => {
    const first = offerAttachment(pdf);
    offerAttachment({ kind: 'image', uris: ['file:///cache/b.jpg'] });
    expect(peekAttachment(first)).toBeNull();
    expect(peekAttachment(undefined)).toBeNull();
    expect(peekAttachment('nope')).toBeNull();
  });

  it('persists only on-disk files, but remembers that there was one', () => {
    const lost = { kind: 'image', uris: [] };
    expect(persistableAttachment(pdf)).toEqual(pdf);
    expect(persistableAttachment({ kind: 'image', uris: ['data:image/jpeg;base64,AAAA'] })).toEqual(lost);
    expect(persistableAttachment({ kind: 'image', uris: ['file:///a.jpg', 'blob:x'] })).toEqual(lost);
    expect(persistableAttachment(null)).toBeNull();
  });
});
