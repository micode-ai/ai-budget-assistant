import type { Request, Response } from 'express';
import { PrismaService } from '../../database/prisma.service';
export declare class ShoppingListGuestController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private findUsableList;
    private buildModel;
    guestPage(token: string, req: Request): Promise<string>;
    toggleItem(token: string, itemId: string, req: Request, res: Response): Promise<void>;
}
