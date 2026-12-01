import { PrismaService } from '../../database/prisma.service';
import type { NotificationType } from '@budget/shared-types';
export declare class NotificationsService {
    private readonly prisma;
    private readonly logger;
    private readonly EXPO_PUSH_URL;
    private readonly BATCH_SIZE;
    constructor(prisma: PrismaService);
    sendToUser(userId: string, title: string | ((lang: string) => string), body: string | ((lang: string) => string), data?: Record<string, unknown>, notificationType?: NotificationType): Promise<boolean>;
    sendToUsers(userIds: string[], title: string | ((lang: string) => string), body: string | ((lang: string) => string), data?: Record<string, unknown>, notificationType?: NotificationType): Promise<void>;
    private holdIfQuiet;
    private isTypeDisabled;
    releaseHeldPushes(now?: Date): Promise<number>;
    private sendPushNotifications;
    private handleTicketErrors;
    private isValidExpoPushToken;
    private clearPushToken;
}
