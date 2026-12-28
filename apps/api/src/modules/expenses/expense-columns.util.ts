import { CreateExpenseDto } from './dto';
import { buildLocationColumns } from './expense-location.util';

/** What `create()` has already worked out from the dto before it can write a row. */
export interface ResolvedExpenseValues {
  userId: string;
  categoryId: string | null;
  source: string;
  receiptImage: Buffer | undefined;
  receiptMimeType: string | undefined;
}

/**
 * The columns both branches of the create upsert write. A new column belongs HERE: the update:
 * branch is what an offline retry of the same `localId` lands on, so a column listed only on
 * create: is silently lost. What differs between the branches (identity, attribution,
 * `privateUntil`, `isDeleted`) stays spelled out at the call site.
 */
export function buildExpenseColumns(dto: CreateExpenseDto, resolved: ResolvedExpenseValues) {
  return {
    amount: dto.amount,
    discountAmount: dto.discountAmount,
    depositAmount: dto.depositAmount,
    tipAmount: dto.tipAmount,
    paymentMethod: dto.paymentMethod,
    paymentCard: dto.paymentCard,
    worthIt: dto.worthIt,
    isCleared: dto.isCleared,
    isPrivate: dto.isPrivate,
    currencyCode: dto.currencyCode,
    description: dto.description,
    notes: dto.notes,
    merchant: dto.merchant,
    categoryId: resolved.categoryId,
    date: new Date(dto.date),
    time: dto.time,
    ...buildLocationColumns(dto.location),
    source: resolved.source,
    receiptImage: resolved.receiptImage,
    receiptMimeType: resolved.receiptMimeType,
    ...(dto.receiptFingerprint && { receiptFingerprint: dto.receiptFingerprint }),
    isRecurring: dto.isRecurring ?? false,
    recurringId: dto.recurringId,
    recurringPeriod: dto.recurringPeriod,
    // `undefined` leaves a stored end alone on the update: branch; `null` removes it.
    recurringEndsOn: dto.recurringEndsOn ? new Date(dto.recurringEndsOn) : dto.recurringEndsOn,
    isDebt: dto.isDebt ?? false,
    isDebtRepayment: dto.isDebtRepayment ?? false,
    debtContactName: dto.debtContactName,
    debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
    relatedDebtIncomeId: dto.relatedDebtIncomeId,
    paidByUserId: dto.paidByUserId ?? resolved.userId,
    // E2EE: pass through encrypted payload if provided
    ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
    ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
  };
}
