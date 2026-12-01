export interface WhatsAppUserState {
    userId: string;
    accountId: string;
    accountRole: 'owner' | 'editor' | 'viewer';
    conversationId: string | null;
    currencyCode: string;
    language: string;
    waPhoneNumber: string;
    accountName?: string;
    multiAccount?: boolean;
}
export interface WaTextMessage {
    from: string;
    id: string;
    timestamp: string;
    type: 'text';
    text: {
        body: string;
    };
}
export interface WaButtonReply {
    type: 'button_reply';
    button_reply: {
        id: string;
        title: string;
    };
}
export interface WaListReply {
    type: 'list_reply';
    list_reply: {
        id: string;
        title: string;
        description?: string;
    };
}
export interface WaInteractiveMessage {
    from: string;
    id: string;
    timestamp: string;
    type: 'interactive';
    interactive: WaButtonReply | WaListReply;
}
export interface WaTemplateButtonMessage {
    from: string;
    id: string;
    timestamp: string;
    type: 'button';
    button: {
        payload: string;
        text: string;
    };
    context?: {
        from?: string;
        id?: string;
    };
}
export interface WaMediaRef {
    id: string;
    mime_type: string;
    sha256?: string;
    filename?: string;
}
export interface WaMediaMessage {
    from: string;
    id: string;
    timestamp: string;
    type: 'audio' | 'voice' | 'image' | 'document';
    audio?: WaMediaRef;
    voice?: WaMediaRef;
    image?: WaMediaRef;
    document?: WaMediaRef;
    context?: {
        referred_product?: unknown;
    };
}
export type WaMessage = WaTextMessage | WaInteractiveMessage | WaTemplateButtonMessage | WaMediaMessage;
export interface WaContact {
    profile: {
        name: string;
    };
    wa_id: string;
}
export interface WaStatus {
    id: string;
    status: 'sent' | 'delivered' | 'read' | 'failed' | string;
    timestamp: string;
    recipient_id: string;
    errors?: Array<{
        code: number;
        title?: string;
        message?: string;
    }>;
}
export interface WaWebhookBody {
    object: string;
    entry: Array<{
        id: string;
        changes: Array<{
            value: {
                messaging_product: 'whatsapp';
                metadata: {
                    display_phone_number: string;
                    phone_number_id: string;
                };
                contacts?: WaContact[];
                messages?: WaMessage[];
                statuses?: WaStatus[];
            };
            field: 'messages';
        }>;
    }>;
}
export declare const WA_REDIS = "WA_REDIS";
