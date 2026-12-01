import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { GroupsService } from './groups.service';
export declare class GroupReminderCron {
    private readonly prisma;
    private readonly groups;
    private readonly notificationsService;
    private readonly logger;
    constructor(prisma: PrismaService, groups: GroupsService, notificationsService: NotificationsService);
    handleGroupReminders(): Promise<number>;
    run(now: Date): Promise<number>;
    private scanGroup;
    private sendReminders;
}
