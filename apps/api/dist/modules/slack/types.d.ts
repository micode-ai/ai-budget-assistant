export interface SlackUserState {
    userId: string;
    accountId: string;
    accountRole: 'owner' | 'editor' | 'viewer';
    conversationId: string | null;
    currencyCode: string;
    language: string;
    slackUserId: string;
    slackTeamId: string;
    channel: string;
    accountName?: string;
    multiAccount?: boolean;
}
export interface SlackFile {
    id: string;
    mimetype: string;
    filetype?: string;
    name?: string;
    url_private_download?: string;
    thumb_1024?: string;
    thumb_720?: string;
}
export interface SlackMessageEvent {
    type: 'message';
    subtype?: string;
    channel: string;
    channel_type?: string;
    user?: string;
    bot_id?: string;
    text?: string;
    ts: string;
    files?: SlackFile[];
}
export interface SlackEventCallback {
    type: 'event_callback';
    team_id: string;
    event_id: string;
    event: SlackMessageEvent;
    authorizations?: Array<{
        user_id: string;
        is_bot: boolean;
    }>;
}
export interface SlackUrlVerification {
    type: 'url_verification';
    challenge: string;
}
export type SlackWebhookBody = SlackEventCallback | SlackUrlVerification;
export interface SlackBlockActionsPayload {
    type: 'block_actions';
    user: {
        id: string;
        team_id: string;
    };
    channel?: {
        id: string;
    };
    actions: Array<{
        action_id: string;
        value?: string;
        selected_option?: {
            value: string;
        };
    }>;
}
export declare const SLACK_REDIS = "SLACK_REDIS";
