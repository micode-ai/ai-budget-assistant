import { Request, Response } from 'express';
import { StripeBillingService } from './stripe-billing.service';
export declare class StripeWebhookController {
    private readonly billing;
    private readonly logger;
    constructor(billing: StripeBillingService);
    handleWebhook(req: Request, res: Response): Promise<void>;
}
