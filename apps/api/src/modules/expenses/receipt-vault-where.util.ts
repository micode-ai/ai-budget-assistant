import type { ReceiptVaultFiltersDto } from './dto';

/** `YYYY-MM-DD` → the last millisecond of that day in UTC; anything else is parsed as given. */
export function endOfDayUtc(day: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T23:59:59.999Z`) : new Date(day);
}

/**
 * The vault's row filter, shared by the list and the ZIP export so "export what I see" can
 * never drift from what the screen shows. E2EE rows carry no readable merchant/amount, so any
 * text, merchant or amount filter excludes them.
 */
export function buildReceiptVaultWhere(accountId: string, filters: ReceiptVaultFiltersDto): any {
  const where: any = { accountId, isDeleted: false, receiptImage: { not: null } };

  if (filters.startDate || filters.endDate) {
    const range: { gte?: Date; lte?: Date } = {};
    if (filters.startDate) range.gte = new Date(filters.startDate);
    // `endDate` is a calendar day and INCLUSIVE: `lte` midnight would drop
    // every receipt dated that day after 00:00.
    if (filters.endDate) range.lte = endOfDayUtc(filters.endDate);
    where.date = range;
  }
  // A device holds either the server PK or its own id (the category's `clientId`), and a
  // seeded `default-*` category only by name — see category-id-resolution.
  if (filters.categoryId) {
    where.category = { is: { OR: [{ id: filters.categoryId }, { clientId: filters.categoryId }] } };
  } else if (filters.categoryName?.trim()) {
    where.category = { is: { name: { equals: filters.categoryName.trim(), mode: 'insensitive' }, isDeleted: false } };
  }
  const merchant = filters.merchant?.trim();
  if (merchant) where.merchant = { equals: merchant, mode: 'insensitive' };
  const search = filters.search?.trim();
  const amountFilter: { gte?: number; lte?: number } = {};
  if (filters.minAmount !== undefined) amountFilter.gte = filters.minAmount;
  if (filters.maxAmount !== undefined) amountFilter.lte = filters.maxAmount;
  const hasAmount = Object.keys(amountFilter).length > 0;
  if (hasAmount) where.amount = amountFilter;
  if (search) {
    where.OR = [
      { merchant: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (search || hasAmount || merchant) where.encryptedPayload = null;
  return where;
}
