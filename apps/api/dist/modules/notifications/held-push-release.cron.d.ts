import { NotificationsService } from './notifications.service';
export declare class HeldPushReleaseCron {
    private readonly notifications;
    private readonly logger;
    constructor(notifications: NotificationsService);
    run(): Promise<void>;
}
