type Kind = 'vaccination' | 'parasite';
export declare const PET_REMINDER_LANGS: string[];
export declare function petReminderTitle(lang: string, p: {
    name: string;
    kind: Kind;
    days: number;
}): string;
export declare function petReminderBody(lang: string, p: {
    kind: Kind;
}): string;
export {};
