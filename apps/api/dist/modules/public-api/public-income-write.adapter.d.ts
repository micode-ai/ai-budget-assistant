import { PrismaService } from '../../database/prisma.service';
import type { CreateIncomeDto, UpdateIncomeDto } from '../incomes/dto';
import { IncomesService } from '../incomes/incomes.service';
import type { PublicIncomeCreateDto, PublicIncomeUpdateDto } from './dto/public-income.dto';
import { type PublicWriteContext } from './public-write.shared';
export declare function toInternalIncomeCreateDto(body: PublicIncomeCreateDto, opts: {
    idempotencyKey: string;
    baseCurrency: string;
}): CreateIncomeDto;
export declare function toInternalIncomeUpdateDto(body: PublicIncomeUpdateDto): UpdateIncomeDto;
export declare class PublicIncomeWriteAdapter {
    private readonly prisma;
    private readonly incomes;
    constructor(prisma: PrismaService, incomes: IncomesService);
    create(ctx: PublicWriteContext, rawKey: string | string[] | undefined, body: PublicIncomeCreateDto): Promise<{
        id: string;
        isNew: boolean;
    }>;
    update(ctx: PublicWriteContext, id: string, body: PublicIncomeUpdateDto): Promise<{
        id: string;
    }>;
    remove(ctx: PublicWriteContext, id: string): Promise<void>;
}
