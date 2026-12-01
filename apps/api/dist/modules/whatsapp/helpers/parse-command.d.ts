export interface ParsedCommand {
    command: string;
    args: string;
}
export declare function parseCommand(text: string): ParsedCommand | null;
