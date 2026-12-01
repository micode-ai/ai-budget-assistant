import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../../../database/prisma.service';
import { ListPublicExpenseChangesQueryDto, ListPublicExpensesQueryDto, PublicExpenseCreateDto, PublicExpenseUpdateDto, PublicExpense, PublicExpenseChanges, PublicExpenseList } from '../dto/public-expense.dto';
import { PublicExpenseWriteAdapter } from '../public-expense-write.adapter';
import type { PublicApiRequest } from '../public-api.types';
export declare class PublicExpensesController {
    private readonly prisma;
    private readonly writer;
    constructor(prisma: PrismaService, writer: PublicExpenseWriteAdapter);
    list(req: PublicApiRequest, q: ListPublicExpensesQueryDto): Promise<PublicExpenseList>;
    changes(req: PublicApiRequest, q: ListPublicExpenseChangesQueryDto): Promise<PublicExpenseChanges>;
    receipt(req: PublicApiRequest, id: string, res: Response): Promise<StreamableFile>;
    get(req: PublicApiRequest, id: string): Promise<PublicExpense>;
    create(req: PublicApiRequest, idempotencyKey: string | undefined, body: PublicExpenseCreateDto, res: Response): Promise<void>;
    update(req: PublicApiRequest, id: string, body: PublicExpenseUpdateDto): Promise<PublicExpense>;
    remove(req: PublicApiRequest, id: string): Promise<void>;
    private detail;
}
