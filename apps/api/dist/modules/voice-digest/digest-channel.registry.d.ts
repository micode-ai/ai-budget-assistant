import type { VoiceDigestChannel } from '@budget/shared-types';
export declare class DigestBlockedError extends Error {
}
export declare class DigestUnavailableError extends Error {
}
export interface DigestPayload {
    userId: string;
    lang: string;
    text: string;
    audio: Buffer | null;
}
export interface DigestSender {
    readonly channel: VoiceDigestChannel;
    send(payload: DigestPayload): Promise<'sent' | 'template'>;
    isLinked(userId: string): Promise<boolean>;
    accountIdFor(userId: string): Promise<string | null>;
}
export declare class DigestChannelRegistry {
    private readonly senders;
    register(sender: DigestSender): void;
    get(channel: VoiceDigestChannel): DigestSender | undefined;
    channels(): VoiceDigestChannel[];
}
