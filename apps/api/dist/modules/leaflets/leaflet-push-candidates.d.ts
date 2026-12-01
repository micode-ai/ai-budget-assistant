import { PrismaService } from '../../database/prisma.service';
export declare const PUSH_MERCHANT_WINDOW_DAYS = 90;
export type PushCandidate = {
    id: string;
    defaultAccountId: string | null;
};
export declare function pushCandidatePages(prisma: PrismaService): AsyncGenerator<PushCandidate[]>;
export declare function pushableChains(prisma: PrismaService, accountId: string, now: Date): Promise<Set<string> | null>;
