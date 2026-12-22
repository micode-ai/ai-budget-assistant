import { archiveCascadeIds, pickableCategories } from '../categoryArchive';

const rows = [
  { id: 'food', isDeleted: false, isArchived: false, parentId: undefined },
  { id: 'old', isDeleted: false, isArchived: true, parentId: undefined },
  { id: 'gone', isDeleted: true, isArchived: false, parentId: undefined },
  { id: 'bread', isDeleted: false, isArchived: false, parentId: 'food' },
];

describe('pickableCategories', () => {
  it('drops archived and deleted rows', () => {
    expect(pickableCategories(rows).map((c) => c.id)).toEqual(['food', 'bread']);
  });

  it('keeps an archived row a record already has, never a deleted one', () => {
    expect(pickableCategories(rows, ['old', 'gone', '']).map((c) => c.id)).toEqual(['food', 'old', 'bread']);
  });
});

describe('archiveCascadeIds', () => {
  it('takes subcategories along both ways and the parent only on restore', () => {
    expect(archiveCascadeIds(rows, 'food', true)).toEqual(['food', 'bread']);
    expect(archiveCascadeIds(rows, 'bread', true)).toEqual(['bread']);
    expect(archiveCascadeIds(rows, 'bread', false)).toEqual(['bread', 'food']);
  });
});
