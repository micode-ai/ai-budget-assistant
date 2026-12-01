export interface RecentParticipantRow {
    name: string;
    createdAt: Date;
}
export declare const RECENT_PARTICIPANTS_DEFAULT_LIMIT = 8;
export declare const RECENT_PARTICIPANTS_MAX_LIMIT = 20;
export declare const RECENT_PARTICIPANTS_OVERFETCH_MULTIPLIER = 10;
export declare function dedupeRecentParticipantNames(rows: RecentParticipantRow[], limit: number): string[];
export declare function resolveRecentParticipantsLimit(raw: unknown): number;
