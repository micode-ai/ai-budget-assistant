import { PrismaService } from '../../database/prisma.service';
export declare const UNUSED_DCR_CLIENT_DAYS = 30;
export declare class OAuthTokenCleanupCron {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    handleCleanup(): Promise<void>;
    private purge;
    private revokeAccountlessGrants;
    private softDeleteUnusedDcrClients;
}
