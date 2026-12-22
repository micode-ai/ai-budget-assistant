import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../database/prisma.service';
import { currentActorId } from '../../common/privacy/privacy-context';

/** Why an expense cannot be private: each of these shows it to other people by design. */
export interface PrivacyShape {
  isDebt?: boolean | null;
  isDebtRepayment?: boolean | null;
  isRecurring?: boolean | null;
  source?: string | null;
  encryptedPayload?: string | null;
  shares?: unknown[] | null;
}

export async function assertCanBePrivate(
  prisma: PrismaService,
  accountId: string,
  expense: PrivacyShape,
  /** The stored row, when there is one: an existing split has already shown it to others. */
  expenseId?: string,
): Promise<void> {
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { type: true, encryptionEnabled: true, encryptionTier: true },
  });
  const refused =
    !account ||
    account.type === 'personal' ||
    account.encryptionEnabled ||
    account.encryptionTier > 0 ||
    !!expense.encryptedPayload ||
    !!expense.isDebt ||
    !!expense.isDebtRepayment ||
    !!expense.isRecurring ||
    expense.source === 'group' ||
    !!expense.shares?.length;
  const shared =
    !refused && !!expenseId
      ? (await prisma.receiptSplitParticipant.count({ where: { expenseId } })) +
        (await prisma.tripExpenseShare.count({ where: { expenseId } }))
      : 0;
  if (refused || shared > 0) {
    throw new BadRequestException({
      code: 'EXPENSE_CANNOT_BE_PRIVATE',
      message: 'This expense cannot be marked private',
    });
  }
}

/** 403 when somebody else's private expense is about to be changed. */
export function assertNotOthersPrivate(expense: { isPrivate?: boolean | null; userId?: string | null }): void {
  const actor = currentActorId();
  if (expense.isPrivate && actor && expense.userId !== actor) {
    throw new ForbiddenException('This expense is private to the member who added it');
  }
}

export const privateUntilColumn = (value: string | null | undefined) =>
  value === undefined ? undefined : value === null ? null : new Date(value);
