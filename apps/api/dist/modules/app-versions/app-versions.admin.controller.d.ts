import { AppVersionsService } from './app-versions.service';
import { CreateAppVersionDto, UpdateAppVersionDto } from './dto';
export declare class AppVersionsAdminController {
    private readonly service;
    constructor(service: AppVersionsService);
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
