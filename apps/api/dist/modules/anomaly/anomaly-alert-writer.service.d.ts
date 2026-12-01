import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { CreateAlertInput } from './anomaly.types';
export declare class AnomalyAlertWriterService {
    private readonly prisma;
    private readonly notifications;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    createAlert(input: CreateAlertInput): Promise<void>;
    private isSuppressed;
}
