import { OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import type { SupportMessageAuthor } from '@budget/shared-types';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AdminService } from './admin.service';
import { AdminAnalyticsService } from './admin-analytics.service';
import { PrismaService } from '../../database/prisma.service';
export declare class AdminGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly adminService;
    private readonly adminAnalyticsService;
    private readonly jwtService;
    private readonly configService;
    private readonly prisma;
    server: Server;
    private readonly logger;
    constructor(adminService: AdminService, adminAnalyticsService: AdminAnalyticsService, jwtService: JwtService, configService: ConfigService, prisma: PrismaService);
    handleConnection(client: Socket): Promise<void>;
    handleDisconnect(client: Socket): void;
    handleSubscribe(client: Socket, _data: unknown): {
        event: string;
        data: {
            ok: boolean;
        };
    };
    broadcastLiveStats(): Promise<void>;
    emitNewUser(data: {
        userId: string;
        name: string;
        email: string;
        createdAt: string;
    }): void;
    emitAiRequest(data: {
        userId: string;
        featureType: string;
        costUnits: number;
        timestamp: string;
    }): void;
    emitSubscriptionChange(data: {
        userId: string;
        fromTier: string;
        toTier: string;
        timestamp: string;
    }): void;
    emitError(data: {
        message: string;
        stack?: string;
        timestamp: string;
    }): void;
    emitSupportMessage(data: {
        threadId: string;
        messageId: string;
        author: SupportMessageAuthor;
    }): void;
    emitSupportUnread(data: {
        total: number;
    }): void;
}
