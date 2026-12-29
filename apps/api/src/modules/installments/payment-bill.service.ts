import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ExpenseDocumentsService } from '../expenses/expense-documents.service';
import type { UpsertUtilityReadingDto } from '../utilities/dto';
import { UtilitiesService } from '../utilities/utilities.service';

export interface PaymentBillFile {
  imageBase64: string;
  mimeType: string;
}

/**
 * The bill behind a payment that is still to be made: its consumption and its file wait here, because both
 * live on an expense and there is none until the payment is marked paid. Kept after that, so paying again
 * after an undo carries them over once more.
 */
@Injectable()
export class PaymentBillService {
  private readonly logger = new Logger(PaymentBillService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly utilities: UtilitiesService,
    private readonly documents: ExpenseDocumentsService,
  ) {}

  async keep(accountId: string, paymentId: string, reading: UpsertUtilityReadingDto | null, file?: PaymentBillFile): Promise<void> {
    const data = {
      ...(reading ? { reading: reading as unknown as Prisma.InputJsonValue } : {}),
      ...(file ? { mimeType: file.mimeType, data: Buffer.from(file.imageBase64, 'base64') } : {}),
    };
    await this.prisma.installmentPaymentBill.upsert({
      where: { paymentId },
      create: { paymentId, accountId, ...data },
      update: data,
    });
  }

  /** Never throws: the payment is already booked. An expense that has its own reading or files keeps them. */
  async moveToExpense(accountId: string, paymentId: string, expenseId: string): Promise<void> {
    try {
      const bill = await this.prisma.installmentPaymentBill.findFirst({ where: { paymentId, accountId } });
      if (!bill) return;
      const expense = await this.prisma.expense.findFirst({
        where: { id: expenseId, accountId },
        select: { amount: true, utilityReading: { select: { id: true } }, _count: { select: { documents: true } } },
      });
      if (!expense) return;
      const reading = bill.reading as unknown as UpsertUtilityReadingDto | null;
      if (reading && !expense.utilityReading) {
        // The payment may have been edited below the fixed part since the bill was read.
        const fixedCost = reading.fixedCost != null && reading.fixedCost < Number(expense.amount) ? reading.fixedCost : null;
        await this.utilities.upsert(accountId, expenseId, { ...reading, fixedCost });
      }
      if (bill.data && bill.mimeType && expense._count.documents === 0) {
        await this.documents.add(accountId, expenseId, {
          name: bill.mimeType === 'application/pdf' ? 'bill.pdf' : 'bill.jpg',
          mimeType: bill.mimeType,
          dataBase64: Buffer.from(bill.data).toString('base64'),
        });
      }
    } catch (e) {
      this.logger.warn(`bill of a paid payment was not carried over: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
