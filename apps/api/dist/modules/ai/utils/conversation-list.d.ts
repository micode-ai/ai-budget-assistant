export interface ConversationRow {
    id: string;
}
export declare function mergeConversationLists<T extends ConversationRow>(pinned: readonly T[], recent: readonly T[]): T[];
