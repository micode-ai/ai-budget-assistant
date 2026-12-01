import type { OAuthClient } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateDeveloperAppDto, UpdateDeveloperAppDto } from './dto/developer-app.dto';
export declare const MAX_APPS_PER_DEVELOPER = 10;
export interface DeveloperAppView {
    id: string;
    clientId: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    homepageUrl: string | null;
    privacyPolicyUrl: string | null;
    redirectUris: string[];
    isConfidential: boolean;
    status: string;
    blockedReason: string | null;
    isVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
    connectedUsers?: number;
    lastUsedAt?: Date | null;
}
export declare function toDeveloperAppView(c: OAuthClient): DeveloperAppView;
export declare class OAuthClientsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findActiveByClientId(clientId: string): Promise<OAuthClient | null>;
    verifySecret(client: OAuthClient, secret: string): boolean;
    create(userId: string, dto: CreateDeveloperAppDto): Promise<{
        clientSecret?: string | undefined;
        app: DeveloperAppView;
    }>;
    listForOwner(userId: string): Promise<DeveloperAppView[]>;
    update(userId: string, id: string, dto: UpdateDeveloperAppDto): Promise<{
        app: DeveloperAppView;
    }>;
    rotateSecret(userId: string, id: string): Promise<{
        clientSecret: string;
    }>;
    remove(userId: string, id: string): Promise<void>;
    private getOwned;
}
