import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
export interface UpsertInstallationInput {
    teamId: string;
    teamName?: string;
    botTokenPlain: string;
    botUserId: string;
    appId?: string;
    enterpriseId?: string;
    scope?: string;
    installedBySlackUserId?: string;
}
export declare class SlackInstallationService {
    private readonly prisma;
    private readonly logger;
    private readonly encKey;
    constructor(prisma: PrismaService, config: ConfigService);
    upsert(input: UpsertInstallationInput): Promise<void>;
    getToken(teamId: string): Promise<string | null>;
    getBotUserId(teamId: string): Promise<string | null>;
}
