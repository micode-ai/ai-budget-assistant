import { PrismaService } from '../../database/prisma.service';
import { AppPlatform } from '@prisma/client';
import type { AppVersionCheckResponse } from '@budget/shared-types';
import type { CreateAppVersionDto, UpdateAppVersionDto } from './dto';
export declare class AppVersionsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    check(platform: AppPlatform, clientVersion: string): Promise<AppVersionCheckResponse>;
    list(): Promise<{
        id: string;
        updatedAt: Date;
        platform: import(".prisma/client").$Enums.AppPlatform;
        publishedAt: Date;
        latestVersion: string;
        minSupportedVersion: string;
        releaseNotes: import("@prisma/client/runtime/library").JsonValue | null;
        storeUrl: string;
    }[]>;
    create(dto: CreateAppVersionDto): Promise<{
        id: string;
        updatedAt: Date;
        platform: import(".prisma/client").$Enums.AppPlatform;
        publishedAt: Date;
        latestVersion: string;
        minSupportedVersion: string;
        releaseNotes: import("@prisma/client/runtime/library").JsonValue | null;
        storeUrl: string;
    }>;
    update(id: string, dto: UpdateAppVersionDto): Promise<{
        id: string;
        updatedAt: Date;
        platform: import(".prisma/client").$Enums.AppPlatform;
        publishedAt: Date;
        latestVersion: string;
        minSupportedVersion: string;
        releaseNotes: import("@prisma/client/runtime/library").JsonValue | null;
        storeUrl: string;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
}
