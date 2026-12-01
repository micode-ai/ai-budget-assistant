import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { GroupsService, MAX_MEMBERS } from './groups.service';
import { GroupItemsService } from './group-items.service';
import type { GroupPageModel } from './helpers/group-guest-page';
export declare const GUEST_COOKIE = "abg_m";
export declare const GUEST_COOKIE_MAX_AGE_SECONDS = 34560000;
export declare const WRITE_CEILING = 200;
export declare const MEMBER_WRITE_CEILING = 60;
export declare const JOIN_CEILING = 30;
export declare const WRITE_WINDOW_MS = 3600000;
export declare const LINK_CODE_TTL_SECONDS = 600;
export declare const GUEST_PAGE_ACTIVITY = 50;
export declare function isTrustedRequestOrigin(headers: Record<string, string | string[] | undefined>): boolean;
export interface GuestGroup {
    id: string;
    guestToken: string;
    name: string;
    emoji: string | null;
    currencyCode: string;
    status: 'active' | 'archived';
    ledgerVersion: number;
}
export interface GuestActor {
    id: string;
    name: string;
    secret: string;
}
export type WriteCeiling = 'ok' | 'busy' | 'unavailable';
export declare const sha256Hex: (v: string) => string;
export declare const isValidSecret: (v: unknown) => v is string;
export declare const csrfFor: (secret: string) => string;
export declare function verifyCsrf(secret: string, supplied: unknown): boolean;
export declare function cleanText(v: unknown, max: number): string | null;
export declare function parseAmount(v: unknown): number | null;
export declare function parseDate(v: unknown, today: string): string | null;
export declare function flashFor(e: unknown): string;
export declare class GroupGuestService {
    private readonly prisma;
    private readonly cache;
    private readonly groups;
    private readonly items;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, groups: GroupsService, items: GroupItemsService);
    findGroup(token: string): Promise<GuestGroup | null>;
    identify(group: GuestGroup, secret: string | null): Promise<GuestActor | null>;
    private charge;
    checkWriteCeiling(groupId: string, memberId: string): Promise<WriteCeiling>;
    checkJoinCeiling(groupId: string): Promise<WriteCeiling>;
    buildPage(group: GuestGroup, actor: GuestActor | null, opts: {
        lang: string;
        flash: string | null;
        showAndroidAppButton: boolean;
        restoreCode: string | null;
        before?: string;
    }): Promise<GroupPageModel>;
    join(group: GuestGroup, body: Record<string, unknown>): Promise<{
        secret: string;
    } | {
        flash: string;
    }>;
    restore(group: GuestGroup, secret: string): Promise<boolean>;
    forget(group: GuestGroup, actor: GuestActor): Promise<void>;
    addExpense(group: GuestGroup, actor: GuestActor, body: Record<string, unknown>): Promise<string>;
    claimItems(group: GuestGroup, actor: GuestActor, expenseId: string, body: Record<string, unknown>): Promise<string>;
    deleteExpense(group: GuestGroup, actor: GuestActor, expenseId: string): Promise<string>;
    settle(group: GuestGroup, actor: GuestActor, body: Record<string, unknown>): Promise<string>;
    voidSettlement(group: GuestGroup, actor: GuestActor, settlementId: string): Promise<string>;
    savePaymentInfo(group: GuestGroup, actor: GuestActor, body: Record<string, unknown>): Promise<string>;
    mintLinkCode(group: GuestGroup, actor: GuestActor): Promise<string | null>;
}
export { MAX_MEMBERS };
export declare function readCookie(header: string | undefined, name: string): string | null;
export declare function buildSetCookie(token: string, secret: string | null): string;
