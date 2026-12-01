import type { Request, Response } from 'express';
import { GroupGuestService } from './group-guest.service';
export declare const GROUP_GUEST_CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://app.ai-budget.pl budget:; frame-ancestors 'none'; base-uri 'none'";
export declare class GroupGuestController {
    private readonly svc;
    constructor(svc: GroupGuestService);
    private headers;
    private html;
    private notFound;
    private busy;
    private redirect;
    private cookieSecret;
    private isAndroid;
    private guarded;
    page(token: string, f: unknown, cta: unknown, req: Request, res: Response): Promise<void>;
    activity(token: string, before: unknown, req: Request, res: Response): Promise<void>;
    private refuseUnsafeCookieWrite;
    join(token: string, body: unknown, req: Request, res: Response): Promise<void>;
    restore(token: string, body: unknown, req: Request, res: Response): Promise<void>;
    addExpense(token: string, body: unknown, req: Request, res: Response): Promise<void>;
    deleteExpense(token: string, expenseId: string, body: unknown, req: Request, res: Response): Promise<void>;
    claimItems(token: string, expenseId: string, body: unknown, req: Request, res: Response): Promise<void>;
    settle(token: string, body: unknown, req: Request, res: Response): Promise<void>;
    voidSettlement(token: string, settlementId: string, body: unknown, req: Request, res: Response): Promise<void>;
    paymentInfo(token: string, body: unknown, req: Request, res: Response): Promise<void>;
    link(token: string, body: unknown, req: Request, res: Response): Promise<void>;
    forget(token: string, body: unknown, req: Request, res: Response): Promise<void>;
}
