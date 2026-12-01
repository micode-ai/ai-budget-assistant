import { PrismaService } from '../../database/prisma.service';
export declare class VehicleCostRulesCron {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    run(): Promise<void>;
}
