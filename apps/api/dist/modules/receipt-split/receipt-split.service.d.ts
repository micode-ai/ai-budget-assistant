import { PrismaService } from '../../database/prisma.service';
import { DebtsService } from '../debts/debts.service';
import { CreateSplitDto } from './dto';
import type { RecentSplitParticipantsResponse, SplitParticipantState, SplitStateResponse } from '@budget/shared-types';
export declare class ReceiptSplitService {
    private readonly prisma;
    private readonly debtsService;
    constructor(prisma: PrismaService, debtsService: DebtsService);
    private resolveExpense;
    private assertNotEncrypted;
    private statusFor;
    private resolvePayerLanguage;
    private buildGuestUrl;
    private buildGuestGroupUrl;
    private getActiveFlagsByParticipant;
    private toStateResponse;
    createSplit(accountId: string, userId: string, expenseId: string, dto: CreateSplitDto): Promise<SplitStateResponse>;
    getSplit(accountId: string, expenseId: string): Promise<SplitStateResponse>;
    confirmParticipant(accountId: string, userId: string, expenseId: string, participantId: string): Promise<SplitParticipantState>;
    resolveFlag(accountId: string, expenseId: string, flagId: string): Promise<{
        success: true;
    }>;
    reassignItem(accountId: string, expenseId: string, itemId: string, participantIds: string[]): Promise<SplitStateResponse>;
    getRecentParticipantNames(accountId: string, limitParam?: string): Promise<RecentSplitParticipantsResponse>;
    cancelSplit(accountId: string, expenseId: string): Promise<{
        success: true;
    }>;
    expireForExpense(expenseId: string): Promise<void>;
}
