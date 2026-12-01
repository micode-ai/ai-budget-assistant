import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
export declare class HealthController {
    private readonly prisma;
    private readonly configService;
    private readonly startedAt;
    constructor(prisma: PrismaService, configService: ConfigService);
    check(): Promise<{
        status: string;
        db: "ok" | "fail";
        uptimeSeconds: number;
        timestamp: string;
    }>;
    checkAi(): Promise<{
        status: string;
        openai: string;
        timestamp: string;
    }>;
}
