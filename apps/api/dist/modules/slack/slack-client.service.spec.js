"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const slack_client_service_1 = require("./slack-client.service");
const conversationsOpen = jest.fn();
const filesUploadV2 = jest.fn();
const postMessage = jest.fn();
jest.mock('@slack/web-api', () => ({
    WebClient: jest.fn().mockImplementation(() => ({
        conversations: { open: conversationsOpen },
        files: { uploadV2: filesUploadV2 },
        chat: { postMessage, update: jest.fn() },
        auth: { test: jest.fn() },
    })),
}));
function makeInstallations(token = null) {
    return {
        getToken: jest.fn().mockResolvedValue(token),
        getBotUserId: jest.fn().mockResolvedValue(null),
    };
}
function makeConfig(botToken = 'env-bot-token') {
    return { get: jest.fn().mockReturnValue(botToken) };
}
describe('SlackClientService — digest methods (ABA voice-digest Task 8)', () => {
    beforeEach(() => {
        conversationsOpen.mockReset();
        filesUploadV2.mockReset();
    });
    it('openDm returns the DM channel id', async () => {
        conversationsOpen.mockResolvedValue({ ok: true, channel: { id: 'D123' } });
        const client = new slack_client_service_1.SlackClientService(makeConfig(), makeInstallations());
        const channelId = await client.openDm('T1', 'U1');
        expect(channelId).toBe('D123');
        expect(conversationsOpen).toHaveBeenCalledWith({ users: 'U1' });
    });
    it('openDm throws when Slack returns no channel id', async () => {
        conversationsOpen.mockResolvedValue({ ok: true });
        const client = new slack_client_service_1.SlackClientService(makeConfig(), makeInstallations());
        await expect(client.openDm('T1', 'U1')).rejects.toThrow();
    });
    it('openDm throws when no bot token is available for the team', async () => {
        const client = new slack_client_service_1.SlackClientService(makeConfig(''), makeInstallations(null));
        await expect(client.openDm('T1', 'U1')).rejects.toThrow();
    });
    it('uploadAudio calls files.uploadV2 with the audio buffer and text as initial_comment', async () => {
        filesUploadV2.mockResolvedValue({ ok: true });
        const client = new slack_client_service_1.SlackClientService(makeConfig(), makeInstallations());
        const audio = Buffer.from('voice-bytes');
        await client.uploadAudio('T1', 'D123', audio, 'Weekly digest');
        expect(filesUploadV2).toHaveBeenCalledWith({
            channel_id: 'D123',
            file: audio,
            filename: 'digest.ogg',
            initial_comment: 'Weekly digest',
        });
    });
    it('uploadFile calls files.uploadV2 with the given filename and text as initial_comment', async () => {
        filesUploadV2.mockResolvedValue({ ok: true });
        const client = new slack_client_service_1.SlackClientService(makeConfig(), makeInstallations());
        const png = Buffer.from('png');
        await client.uploadFile('T1', 'D123', png, 'chart.png', 'caption');
        expect(filesUploadV2).toHaveBeenCalledWith({
            channel_id: 'D123',
            file: png,
            filename: 'chart.png',
            initial_comment: 'caption',
        });
    });
    it('sendButtons accepts rows and builds one actions block per row', async () => {
        postMessage.mockResolvedValue({ ts: '1' });
        const client = new slack_client_service_1.SlackClientService(makeConfig(), makeInstallations());
        await client.sendButtons('T1', 'D1', 'body', [[{ id: 'a', title: 'A' }], [{ id: 'b', title: 'B' }]]);
        const blocks = postMessage.mock.calls[0][0].blocks;
        expect(blocks.map((b) => b.type)).toEqual(['section', 'actions', 'actions']);
    });
});
//# sourceMappingURL=slack-client.service.spec.js.map