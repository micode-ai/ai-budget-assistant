import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CardCyclesService } from './card-cycles.service';
export declare class CardCycleReminderCron {
    private readonly prisma;
    private readonly notifications;
    private readonly cycles;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService, cycles: CardCyclesService);
    handleReminders(): Promise<void>;
    remindOne(s: {
        id: string;
        accountId: string;
        currencyCode: string;
        statementDay: number;
        dueDay: number;
        lastRemindedDueDate: Date | null;
        account: {
            name: string;
            ownerId: string;
            isActive: boolean;
        };
    }, today: Date): Promise<boolean>;
}
