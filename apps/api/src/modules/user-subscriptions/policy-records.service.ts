import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ExpenseDocumentMeta, InsuranceClaim, InsuranceClaimStatus, PolicyRecord } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { decodeExpenseDocument } from '../expenses/expense-documents.util';
import { CreateInsuranceClaimDto, UpdateInsuranceClaimDto } from './dto';

export const POLICY_DOCUMENTS_MAX = 5;

const DOC_SELECT = { id: true, name: true, mimeType: true, sizeBytes: true, createdAt: true } as const;
const CLAIM_INCLUDE = {
  income: {
    select: {
      id: true,
      amount: true,
      currencyCode: true,
      date: true,
      description: true,
      isDeleted: true,
      encryptedPayload: true,
    },
  },
} satisfies Prisma.InsuranceClaimInclude;

type ClaimRow = Prisma.InsuranceClaimGetPayload<{ include: typeof CLAIM_INCLUDE }>;

const day = (d: Date) => d.toISOString().slice(0, 10);

function toMeta(r: { id: string; name: string; mimeType: string; sizeBytes: number; createdAt: Date }): ExpenseDocumentMeta {
  return { id: r.id, name: r.name, mimeType: r.mimeType, sizeBytes: r.sizeBytes, createdAt: r.createdAt.toISOString() };
}

function toClaim(r: ClaimRow): InsuranceClaim {
  const income = r.income && !r.income.isDeleted ? r.income : null;
  return {
    id: r.id,
    date: day(r.date),
    amount: Number(r.amount),
    currencyCode: r.currencyCode,
    status: r.status as InsuranceClaimStatus,
    note: r.note,
    income: income && {
      id: income.id,
      amount: Number(income.amount),
      currencyCode: income.currencyCode,
      date: day(income.date),
      description: income.description,
    },
  };
}

/** Files and claims on an insurance policy (a subscription with a `policyType`). */
@Injectable()
export class PolicyRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRates: ExchangeRateService,
  ) {}

  private async resolve(accountId: string, id: string) {
    const sub = await this.prisma.userSubscription.findFirst({
      where: { id, accountId },
      select: { id: true, policyType: true, currencyCode: true },
    });
    if (!sub) throw new NotFoundException('Subscription not found');
    return sub;
  }

  private async resolvePolicy(accountId: string, id: string) {
    const sub = await this.resolve(accountId, id);
    if (!sub.policyType) throw new BadRequestException('not_a_policy');
    return sub;
  }

  private async encryptionTier(accountId: string): Promise<number> {
    const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { encryptionTier: true } });
    return account?.encryptionTier ?? 0;
  }

  async record(accountId: string, id: string, currencyCode: string): Promise<PolicyRecord> {
    const sub = await this.resolve(accountId, id);
    const [documents, claimRows, premiums, tier, rates] = await Promise.all([
      this.prisma.policyDocument.findMany({
        where: { subscriptionId: sub.id },
        select: DOC_SELECT,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.insuranceClaim.findMany({
        where: { subscriptionId: sub.id },
        include: CLAIM_INCLUDE,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.expense.findMany({
        where: {
          accountId,
          userSubscriptionId: sub.id,
          isDeleted: false,
          isPlanned: false,
          isSplitReceivable: false,
        },
        select: { amount: true, currencyCode: true },
      }),
      this.encryptionTier(accountId),
      getRatesSafe(this.exchangeRates, currencyCode),
    ]);

    let fxApproximate = false;
    const total = (rows: { amount: unknown; currencyCode: string }[]) => {
      let sum = 0;
      for (const r of rows) {
        const converted = convertAmount(Number(r.amount), r.currencyCode, currencyCode, rates);
        if (converted === null) fxApproximate = true;
        else sum += converted;
      }
      return Math.round(sum * 100) / 100;
    };
    // The linked income says what really arrived; an encrypted one (amount stored as 0) does not.
    const received = claimRows
      .filter((c) => c.status === 'paid')
      .map((c) =>
        c.income && !c.income.isDeleted && !(c.income.encryptedPayload && Number(c.income.amount) === 0) ? c.income : c,
      );

    return {
      documents: documents.map(toMeta),
      claims: claimRows.map(toClaim),
      totals: {
        currencyCode,
        premiumsPaid: tier >= 2 ? null : total(premiums),
        claimsReceived: total(received),
        claimsPending: total(claimRows.filter((c) => c.status === 'sent')),
        fxApproximate,
      },
      encrypted: tier >= 1,
    };
  }

  async addDocument(accountId: string, id: string, body: { name?: unknown; mimeType?: unknown; dataBase64?: unknown }) {
    const doc = decodeExpenseDocument(body);
    const sub = await this.resolvePolicy(accountId, id);
    if ((await this.encryptionTier(accountId)) >= 1) throw new ConflictException('documents_encrypted');
    const count = await this.prisma.policyDocument.count({ where: { subscriptionId: sub.id } });
    if (count >= POLICY_DOCUMENTS_MAX) throw new ConflictException('documents_limit');
    const row = await this.prisma.policyDocument.create({
      data: { subscriptionId: sub.id, name: doc.name, mimeType: doc.mimeType, sizeBytes: doc.data.length, data: doc.data },
      select: DOC_SELECT,
    });
    return toMeta(row);
  }

  async getDocument(accountId: string, id: string, docId: string) {
    const sub = await this.resolve(accountId, id);
    const row = await this.prisma.policyDocument.findFirst({
      where: { id: docId, subscriptionId: sub.id },
      select: { ...DOC_SELECT, data: true },
    });
    if (!row) throw new NotFoundException('Document not found');
    return { ...toMeta(row), dataBase64: Buffer.from(row.data).toString('base64') };
  }

  async removeDocument(accountId: string, id: string, docId: string) {
    const sub = await this.resolve(accountId, id);
    const res = await this.prisma.policyDocument.deleteMany({ where: { id: docId, subscriptionId: sub.id } });
    if (res.count === 0) throw new NotFoundException('Document not found');
    return { success: true };
  }

  async addClaim(accountId: string, id: string, dto: CreateInsuranceClaimDto) {
    const sub = await this.resolvePolicy(accountId, id);
    const status = dto.status ?? 'sent';
    const note = await this.resolveNote(accountId, dto.note);
    const incomeId = status === 'paid' ? await this.resolveIncome(accountId, dto.incomeId) : null;
    const row = await this.saveClaim(
      this.prisma.insuranceClaim.create({
        data: {
          subscriptionId: sub.id,
          date: new Date(dto.date),
          amount: dto.amount,
          currencyCode: sub.currencyCode,
          status,
          note,
          incomeId,
        },
        include: CLAIM_INCLUDE,
      }),
    );
    return toClaim(row);
  }

  async updateClaim(accountId: string, id: string, claimId: string, dto: UpdateInsuranceClaimDto) {
    const sub = await this.resolve(accountId, id);
    const existing = await this.prisma.insuranceClaim.findFirst({
      where: { id: claimId, subscriptionId: sub.id },
      select: { id: true, status: true },
    });
    if (!existing) throw new NotFoundException('Claim not found');

    const data: Prisma.InsuranceClaimUncheckedUpdateInput = {};
    if (dto.date !== undefined) data.date = new Date(dto.date);
    if (dto.amount !== undefined) data.amount = dto.amount;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.note !== undefined) data.note = await this.resolveNote(accountId, dto.note);
    if ((dto.status ?? existing.status) !== 'paid') data.incomeId = null;
    else if (dto.incomeId !== undefined) data.incomeId = await this.resolveIncome(accountId, dto.incomeId);

    const row = await this.saveClaim(
      this.prisma.insuranceClaim.update({ where: { id: existing.id }, data, include: CLAIM_INCLUDE }),
    );
    return toClaim(row);
  }

  async removeClaim(accountId: string, id: string, claimId: string) {
    const sub = await this.resolve(accountId, id);
    const res = await this.prisma.insuranceClaim.deleteMany({ where: { id: claimId, subscriptionId: sub.id } });
    if (res.count === 0) throw new NotFoundException('Claim not found');
    return { success: true };
  }

  private async resolveNote(accountId: string, note: string | null | undefined): Promise<string | null> {
    const text = note?.trim();
    if (!text) return null;
    if ((await this.encryptionTier(accountId)) >= 1) throw new ConflictException('claim_note_encrypted');
    return text;
  }

  /** The server id of a live, non-debt income of THIS account; the app may send its local id. */
  private async resolveIncome(accountId: string, incomeId: string | null | undefined): Promise<string | null> {
    if (!incomeId) return null;
    const income = await this.prisma.income.findFirst({
      where: {
        accountId,
        isDeleted: false,
        isDebt: false,
        isDebtRepayment: false,
        OR: [{ id: incomeId }, { clientId: incomeId }],
      },
      select: { id: true },
    });
    if (!income) throw new BadRequestException('unknown_income');
    return income.id;
  }

  /** `incomeId` is unique: one payout is never counted against two claims. */
  private async saveClaim<T>(write: PromiseLike<T>): Promise<T> {
    try {
      return await write;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('claim_income_used');
      }
      throw e;
    }
  }
}
