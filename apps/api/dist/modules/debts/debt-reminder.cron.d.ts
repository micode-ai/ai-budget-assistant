import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare class DebtReminderCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService);
    handleDebtReminders(): Promise<void>;
    private notifyLentDebts;
    private notifyBorrowedDebts;
}
