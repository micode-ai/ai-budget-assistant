import type { Response } from 'express';
import { PrismaService } from '../../../database/prisma.service';
import { ListPublicIncomeChangesQueryDto, ListPublicIncomesQueryDto, PublicIncome, PublicIncomeChanges, PublicIncomeCreateDto, PublicIncomeList, PublicIncomeUpdateDto } from '../dto/public-income.dto';
import { PublicIncomeWriteAdapter } from '../public-income-write.adapter';
import type { PublicApiRequest } from '../public-api.types';
export declare class PublicIncomesController {
    private readonly prisma;
    private readonly writer;
    constructor(prisma: PrismaService, writer: PublicIncomeWriteAdapter);
    list(req: PublicApiRequest, q: ListPublicIncomesQueryDto): Promise<PublicIncomeList>;
    changes(req: PublicApiRequest, q: ListPublicIncomeChangesQueryDto): Promise<PublicIncomeChanges>;
    get(req: PublicApiRequest, id: string): Promise<PublicIncome>;
    create(req: PublicApiRequest, idempotencyKey: string | undefined, body: PublicIncomeCreateDto, res: Response): Promise<void>;
    update(req: PublicApiRequest, id: string, body: PublicIncomeUpdateDto): Promise<PublicIncome>;
    remove(req: PublicApiRequest, id: string): Promise<void>;
    private detail;
}
