import { PrismaService } from '../../database/prisma.service';
export declare class LeafletPruneCron {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    prune(): Promise<void>;
}
