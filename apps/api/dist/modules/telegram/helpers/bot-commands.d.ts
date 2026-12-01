import type { Telegram } from 'telegraf';
export declare function commandMenu(lang: string): {
    command: string;
    description: string;
}[];
export declare function registerCommandMenu(telegram: Pick<Telegram, 'setMyCommands'>): Promise<void>;
