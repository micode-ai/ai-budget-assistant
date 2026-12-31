import { shouldOfferCapture } from '../shouldOfferCapture';

const due = { isAndroid: true, canEdit: true, currencyCode: 'PLN', alreadyOffered: false, inUse: false };

it('offers capture once, to someone who can use it and does not yet', () => {
  expect(shouldOfferCapture(due)).toBe(true);
  expect(shouldOfferCapture({ ...due, isAndroid: false })).toBe(false);
  expect(shouldOfferCapture({ ...due, canEdit: false })).toBe(false);
  expect(shouldOfferCapture({ ...due, alreadyOffered: true })).toBe(false);
  expect(shouldOfferCapture({ ...due, inUse: true })).toBe(false);
});

it('offers nothing where no bank is covered', () => {
  expect(shouldOfferCapture({ ...due, currencyCode: 'BRL' })).toBe(false);
  expect(shouldOfferCapture({ ...due, currencyCode: undefined })).toBe(false);
});
