import { PrismaService } from '../../../database/prisma.service';
export interface RecordExternalWriteResultData {
    id: string;
    amount: number;
    currencyCode: string;
    description?: string | null;
    category?: string | null;
    date?: string | Date | null;
}
export interface RecordExternalWriteParams {
    userId: string;
    accountId: string;
    conversationId?: string | null;
    actionType: 'create_expense' | 'create_income';
    resultData: RecordExternalWriteResultData;
}
export declare class ChatActionRecorderService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private resolveConversationId;
    private buildDisplaySummary;
    recordExternalWrite(params: RecordExternalWriteParams): Promise<string>;
}
