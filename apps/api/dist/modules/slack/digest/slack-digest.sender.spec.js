"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const slack_digest_sender_1 = require("./slack-digest.sender");
const digest_channel_registry_1 = require("../../voice-digest/digest-channel.registry");
function makeClient() {
    return {
        openDm: jest.fn().mockResolvedValue('D12345'),
        uploadAudio: jest.fn().mockResolvedValue(undefined),
        sendText: jest.fn().mockResolvedValue(undefined),
    };
}
function makeLinkService(link) {
    return { getLinkByUserId: jest.fn().mockResolvedValue(link) };
}
function slackPlatformError(code) {
    return { code: 'slack_webapi_platform_error', data: { ok: false, error: code } };
}
describe('SlackDigestSender', () => {
    it('registers itself on the channel registry on module init', () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const sender = new slack_digest_sender_1.SlackDigestSender(registry, makeClient(), makeLinkService(null));
        sender.onModuleInit();
        expect(registry.get('slack')).toBe(sender);
    });
    it('with audio: opens the DM and uploads the audio with the text as the comment', async () => {
        const client = makeClient();
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService);
        const audio = Buffer.from('voice-bytes');
        const result = await sender.send({ userId: 'user-1', lang: 'en', text: 'Weekly digest', audio });
        expect(result).toBe('sent');
        expect(client.openDm).toHaveBeenCalledWith('T1', 'U1');
        expect(client.uploadAudio).toHaveBeenCalledWith('T1', 'D12345', audio, 'Weekly digest');
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('without audio: sends plain text', async () => {
        const client = makeClient();
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService);
        const result = await sender.send({ userId: 'user-1', lang: 'en', text: 'Weekly digest', audio: null });
        expect(result).toBe('sent');
        expect(client.uploadAudio).not.toHaveBeenCalled();
        expect(client.sendText).toHaveBeenCalledWith('T1', 'D12345', 'Weekly digest');
    });
    it('audio upload failing with missing_scope falls back to text and logs one warn without the text', async () => {
        const client = makeClient();
        client.uploadAudio.mockRejectedValueOnce(slackPlatformError('missing_scope'));
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService);
        const warn = jest.spyOn(sender.logger, 'warn').mockImplementation(() => undefined);
        const result = await sender.send({
            userId: 'user-1',
            lang: 'en',
            text: 'You spent 120 on groceries',
            audio: Buffer.from('voice'),
        });
        expect(result).toBe('sent');
        expect(client.sendText).toHaveBeenCalledWith('T1', 'D12345', 'You spent 120 on groceries');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0][0])).not.toContain('groceries');
        expect(String(warn.mock.calls[0][0])).toContain('missing_scope');
    });
    it('audio upload failing with a blocked code still maps to DigestBlockedError (no text fallback)', async () => {
        const client = makeClient();
        client.uploadAudio.mockRejectedValueOnce(slackPlatformError('channel_not_found'));
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: Buffer.from('v') })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestBlockedError);
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('channel_not_found maps to DigestBlockedError', async () => {
        const client = makeClient();
        client.openDm.mockRejectedValueOnce(slackPlatformError('channel_not_found'));
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestBlockedError);
    });
    it('an unrelated error is propagated unchanged', async () => {
        const client = makeClient();
        const boom = new Error('network blip');
        client.sendText.mockRejectedValueOnce(boom);
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBe(boom);
    });
    it('throws DigestUnavailableError when the user has no Slack link', async () => {
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), makeLinkService(null));
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
    });
    it('isLinked/accountIdFor reflect the link service', async () => {
        const linkService = makeLinkService({ slackUserId: 'U1', slackTeamId: 'T1', defaultAccountId: 'acc-1' });
        const sender = new slack_digest_sender_1.SlackDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), linkService);
        await expect(sender.isLinked('user-1')).resolves.toBe(true);
        await expect(sender.accountIdFor('user-1')).resolves.toBe('acc-1');
    });
});
//# sourceMappingURL=slack-digest.sender.spec.js.map