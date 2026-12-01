import { AuthenticatedRequest } from '../../common/types';
import { OAuthClientsService } from './oauth-clients.service';
import { CreateDeveloperAppDto, UpdateDeveloperAppDto } from './dto/developer-app.dto';
export declare class DeveloperAppsController {
    private readonly clients;
    constructor(clients: OAuthClientsService);
    list(req: AuthenticatedRequest): Promise<{
        apps: import("./oauth-clients.service").DeveloperAppView[];
    }>;
    create(req: AuthenticatedRequest, dto: CreateDeveloperAppDto): Promise<{
        clientSecret?: string | undefined;
        app: import("./oauth-clients.service").DeveloperAppView;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateDeveloperAppDto): Promise<{
        app: import("./oauth-clients.service").DeveloperAppView;
    }>;
    rotateSecret(req: AuthenticatedRequest, id: string): Promise<{
        clientSecret: string;
    }>;
    remove(req: AuthenticatedRequest, id: string): Promise<void>;
}
