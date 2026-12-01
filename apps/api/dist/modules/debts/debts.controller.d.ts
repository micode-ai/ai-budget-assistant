import { DebtsService } from './debts.service';
import { AuthenticatedRequest } from '../../common/types';
export declare class DebtsController {
    private readonly debtsService;
    constructor(debtsService: DebtsService);
    getSummary(req: AuthenticatedRequest): Promise<{
        lent: {
            id: string;
            type: "lent";
            contactName: string;
            originalAmount: number;
            currencyCode: string;
            totalRepaid: number;
            remainingAmount: number;
            status: "active" | "paid" | "overdue";
            dueDate: Date | null;
            date: Date;
            description: string | null;
            repayments: {
                id: string;
                amount: number;
                date: Date;
                description: string | null;
            }[];
        }[];
        borrowed: {
            id: string;
            type: "borrowed";
            contactName: string;
            originalAmount: number;
            currencyCode: string;
            totalRepaid: number;
            remainingAmount: number;
            status: "active" | "paid" | "overdue";
            dueDate: Date | null;
            date: Date;
            description: string | null;
            repayments: {
                id: string;
                amount: number;
                date: Date;
                description: string | null;
            }[];
        }[];
        totals: {
            totalLent: number;
            totalBorrowed: number;
            totalLentRemaining: number;
            totalBorrowedRemaining: number;
            currencyCode: string;
        };
    }>;
}
