import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ShoppingListService } from './shopping-list.service';
import { ShoppingNotificationLedger } from './shopping-notification-ledger.service';
export declare class ShoppingReminderCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly shoppingListService;
    private readonly ledger;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService, shoppingListService: ShoppingListService, ledger: ShoppingNotificationLedger);
    private minGapDays;
    handleShoppingReminders(): Promise<void>;
    cleanupOldLogs(): Promise<void>;
}
