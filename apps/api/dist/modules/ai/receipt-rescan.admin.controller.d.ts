import { ReceiptRescanService } from './services/receipt-rescan.service';
export declare class ReceiptRescanAdminController {
    private readonly rescan;
    constructor(rescan: ReceiptRescanService);
    start(body: {
        emails?: unknown;
        dryRun?: unknown;
    }): Promise<{
        started: boolean;
        alreadyRunning?: boolean;
        candidates: number;
    }>;
    last(): Promise<import("./services/receipt-rescan.service").ReceiptRescanReport | null>;
}
