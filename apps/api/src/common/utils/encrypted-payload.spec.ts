import { changedFields, cipherColumns } from './encrypted-payload';

const payload = (...names: string[]) =>
  JSON.stringify({ v: 1, kv: 2, fields: Object.fromEntries(names.map((n) => [n, { iv: 'i', ct: n, tag: 't' }])) });

const stored = (...names: string[]) => ({ encryptedPayload: payload(...names), encryptionKeyVersion: 2 });
const CLEARED = { encryptedPayload: null, encryptionKeyVersion: null };

describe('changedFields', () => {
  it('ignores a re-sent value, an absent one and the placeholder of an encrypted number', () => {
    const row = { name: 'Food', amount: { valueOf: () => '0' }, description: null };
    expect(changedFields(row, { name: 'Food', amount: 0, description: '' }, ['name', 'amount', 'description'])).toEqual([]);
    expect(changedFields(row, {}, ['name', 'amount'])).toEqual([]);
  });

  it('reports a new value', () => {
    expect(changedFields({ name: 'Food', amount: 0 }, { name: 'Fuel', amount: 50 }, ['name', 'amount'])).toEqual([
      'name',
      'amount',
    ]);
  });
});

describe('cipherColumns', () => {
  it('replaces the stored ciphertext with the one the client sent', () => {
    const incoming = { encryptedPayload: payload('name'), encryptionKeyVersion: 3 };
    expect(cipherColumns(stored('name', 'amount'), incoming, ['name'])).toEqual(incoming);
  });

  it('removes only the changed fields', () => {
    expect(cipherColumns(stored('name', 'amount'), {}, ['name'])).toEqual({
      encryptedPayload: payload('amount'),
      encryptionKeyVersion: 2,
    });
  });

  it('clears both columns when no encrypted field is left', () => {
    expect(cipherColumns(stored('name'), {}, ['name'])).toEqual(CLEARED);
  });

  it('writes nothing when nothing encrypted changed or nothing is stored', () => {
    expect(cipherColumns(stored('name'), {}, [])).toEqual({});
    expect(cipherColumns(stored('name'), {}, ['description'])).toEqual({});
    expect(cipherColumns({}, {}, ['name'])).toEqual({});
  });

  it('clears a payload it cannot read', () => {
    expect(cipherColumns({ encryptedPayload: 'not json' }, {}, ['name'])).toEqual(CLEARED);
  });
});
