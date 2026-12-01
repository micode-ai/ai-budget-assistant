export interface HelpChunk {
    heading: string;
    text: string;
}
export interface HelpIndexSection {
    id: string;
    title: string;
    chunks: HelpChunk[];
}
export type HelpIndex = Record<string, HelpIndexSection[]>;
export interface HelpMatch {
    sectionId: string;
    sectionTitle: string;
    heading: string;
    excerpt: string;
    deepLink: string;
}
export declare function tokenize(s: string): string[];
export declare function searchHelp(index: HelpIndex, query: string, lang: string | undefined, limit?: number): HelpMatch[];
