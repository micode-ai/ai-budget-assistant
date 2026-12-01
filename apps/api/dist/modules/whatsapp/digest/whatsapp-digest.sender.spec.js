"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const whatsapp_digest_sender_1 = require("./whatsapp-digest.sender");
const whatsapp_client_service_1 = require("../whatsapp-client.service");
const digest_channel_registry_1 = require("../../voice-digest/digest-channel.registry");
function makeClient() {
    return {
        isConfigured: jest.fn().mockReturnValue(true),
        uploadMedia: jest.fn().mockResolvedValue('media-1'),
        sendAudio: jest.fn().mockResolvedValue('wamid.audio'),
        sendText: jest.fn().mockResolvedValue('wamid.text'),
        sendTemplate: jest.fn().mockResolvedValue('wamid.template'),
    };
}
function makeLinkService(link) {
    return { getLinkByUserId: jest.fn().mockResolvedValue(link) };
}
function makeConfig(templateName) {
    return { get: jest.fn().mockReturnValue(templateName) };
}
function makeRedis() {
    const store = new Map();
    return {
        store,
        set: jest.fn(async (key, value, ..._rest) => {
            store.set(key, value);
            return 'OK';
        }),
        get: jest.fn(async (key) => store.get(key) ?? null),
        del: jest.fn(async (key) => (store.delete(key) ? 1 : 0)),
        getdel: jest.fn(async (key) => {
            const value = store.get(key) ?? null;
            store.delete(key);
            return value;
        }),
    };
}
const RECENT = new Date(Date.now() - 60 * 60 * 1000);
const STALE = new Date(Date.now() - 25 * 60 * 60 * 1000);
describe('WhatsAppDigestSender', () => {
    it('registers itself on the channel registry on module init', () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(registry, makeClient(), makeLinkService(null), makeConfig(undefined), makeRedis());
        sender.onModuleInit();
        expect(registry.get('whatsapp')).toBe(sender);
    });
    it('inside the 23h window: uploads media, sends audio then text, no template, resolves "sent"', async () => {
        const client = makeClient();
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: RECENT });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), makeRedis());
        const audio = Buffer.from('voice-bytes');
        const result = await sender.send({ userId: 'user-1', lang: 'en', text: 'Weekly digest', audio });
        expect(result).toBe('sent');
        expect(client.uploadMedia).toHaveBeenCalledWith(audio, 'audio/ogg', 'digest.ogg');
        expect(client.sendAudio).toHaveBeenCalledWith('48500000000', 'media-1');
        expect(client.sendText).toHaveBeenCalledWith('48500000000', 'Weekly digest');
        expect(client.sendTemplate).not.toHaveBeenCalled();
    });
    it('outside the window: stores the pending digest in Redis and sends the template with payload vd--listen and language uk for ua', async () => {
        const client = makeClient();
        const redis = makeRedis();
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: STALE });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        const audio = Buffer.from('voice-bytes');
        const result = await sender.send({ userId: 'user-1', lang: 'ua', text: 'Weekly digest', audio });
        expect(result).toBe('template');
        expect(client.sendText).not.toHaveBeenCalled();
        expect(client.sendTemplate).toHaveBeenCalledWith('48500000000', 'voice_digest_ready', 'uk', 'vd--listen');
        const stored = JSON.parse(redis.store.get('wa:vd:user-1'));
        expect(stored).toEqual({ text: 'Weekly digest', audioB64: audio.toString('base64') });
        expect(redis.set).toHaveBeenCalledWith('wa:vd:user-1', expect.any(String), 'EX', 172800);
    });
    it('outside the window with no template configured: throws DigestUnavailableError', async () => {
        const client = makeClient();
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: STALE });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig(undefined), makeRedis());
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
        expect(client.sendTemplate).not.toHaveBeenCalled();
    });
    it('a 131047 direct-send failure inside the window falls back to the template path', async () => {
        const client = makeClient();
        client.sendText.mockRejectedValueOnce(new whatsapp_client_service_1.WhatsAppGraphError('WhatsApp send failed: 400', 400, 131047));
        const redis = makeRedis();
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: RECENT });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        const result = await sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null });
        expect(result).toBe('template');
        expect(client.sendTemplate).toHaveBeenCalledWith('48500000000', 'voice_digest_ready', 'en', 'vd--listen');
    });
    it('a 131026 failure maps to DigestBlockedError', async () => {
        const client = makeClient();
        client.sendText.mockRejectedValueOnce(new whatsapp_client_service_1.WhatsAppGraphError('WhatsApp send failed: 400', 400, 131026));
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: RECENT });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), makeRedis());
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestBlockedError);
    });
    it('a 131026 failure on the template send (outside window) also maps to DigestBlockedError', async () => {
        const client = makeClient();
        client.sendTemplate.mockRejectedValueOnce(new whatsapp_client_service_1.WhatsAppGraphError('WhatsApp send failed: 400', 400, 131026));
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: STALE });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), makeRedis());
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestBlockedError);
    });
    it('deliverPending sends once from the stored payload and then returns false', async () => {
        const client = makeClient();
        const redis = makeRedis();
        await redis.set('wa:vd:user-1', JSON.stringify({ text: 'Weekly digest', audioB64: Buffer.from('voice').toString('base64') }), 'EX', 172800);
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: null });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        const first = await sender.deliverPending('user-1');
        expect(first).toBe(true);
        expect(client.sendAudio).toHaveBeenCalledWith('48500000000', 'media-1');
        expect(client.sendText).toHaveBeenCalledWith('48500000000', 'Weekly digest');
        const second = await sender.deliverPending('user-1');
        expect(second).toBe(false);
    });
    it('throws DigestUnavailableError when the user has no WhatsApp link', async () => {
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), makeLinkService(null), makeConfig('voice_digest_ready'), makeRedis());
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
    });
    it('deliverPending is single-delivery under concurrency (two simultaneous "Listen" taps)', async () => {
        const client = makeClient();
        const redis = makeRedis();
        await redis.set('wa:vd:user-1', JSON.stringify({ text: 'Weekly digest', audioB64: Buffer.from('voice').toString('base64') }), 'EX', 172800);
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: null });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        const [first, second] = await Promise.all([sender.deliverPending('user-1'), sender.deliverPending('user-1')]);
        expect([first, second].sort()).toEqual([false, true]);
        expect(client.sendText).toHaveBeenCalledTimes(1);
        expect(client.sendAudio).toHaveBeenCalledTimes(1);
    });
    it('deliverPending restores the pending entry and rethrows when delivery fails after the entry was taken', async () => {
        const client = makeClient();
        const boom = new Error('network blip');
        client.sendText.mockRejectedValueOnce(boom);
        const redis = makeRedis();
        const payload = { text: 'Weekly digest', audioB64: null };
        await redis.set('wa:vd:user-1', JSON.stringify(payload), 'EX', 172800);
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: null });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        await expect(sender.deliverPending('user-1')).rejects.toBe(boom);
        expect(redis.store.get('wa:vd:user-1')).toBe(JSON.stringify(payload));
        expect(redis.set).toHaveBeenLastCalledWith('wa:vd:user-1', JSON.stringify(payload), 'EX', 172800);
        client.sendText.mockResolvedValueOnce(undefined);
        await expect(sender.deliverPending('user-1')).resolves.toBe(true);
    });
    it('send(): an unconfigured WhatsApp client throws DigestUnavailableError before any Redis write or send', async () => {
        const client = makeClient();
        client.isConfigured.mockReturnValue(false);
        const redis = makeRedis();
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: RECENT });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
        expect(redis.set).not.toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
        expect(client.sendTemplate).not.toHaveBeenCalled();
        expect(client.uploadMedia).not.toHaveBeenCalled();
    });
    it('deliverPending(): an unconfigured WhatsApp client throws DigestUnavailableError before any Redis read/write or send', async () => {
        const client = makeClient();
        client.isConfigured.mockReturnValue(false);
        const redis = makeRedis();
        await redis.set('wa:vd:user-1', JSON.stringify({ text: 'hi', audioB64: null }), 'EX', 172800);
        const linkService = makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: null });
        const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), client, linkService, makeConfig('voice_digest_ready'), redis);
        await expect(sender.deliverPending('user-1')).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
        expect(redis.getdel).not.toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
        expect(redis.store.get('wa:vd:user-1')).toBe(JSON.stringify({ text: 'hi', audioB64: null }));
    });
    describe('wamid to userId map for async statuses (wa:vdmsg:*)', () => {
        const TTL = 259200;
        it('direct send stores every returned wamid for the user', async () => {
            const redis = makeRedis();
            const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: RECENT }), makeConfig('voice_digest_ready'), redis);
            await sender.send({ userId: 'user-1', lang: 'en', text: 'Weekly digest', audio: Buffer.from('v') });
            expect(redis.set).toHaveBeenCalledWith('wa:vdmsg:wamid.audio', 'user-1', 'EX', TTL);
            expect(redis.set).toHaveBeenCalledWith('wa:vdmsg:wamid.text', 'user-1', 'EX', TTL);
        });
        it('template send stores the template wamid', async () => {
            const redis = makeRedis();
            const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: STALE }), makeConfig('voice_digest_ready'), redis);
            await sender.send({ userId: 'user-1', lang: 'en', text: 'Weekly digest', audio: null });
            expect(redis.store.get('wa:vdmsg:wamid.template')).toBe('user-1');
        });
        it('deliverPending stores the wamids of the delivered messages', async () => {
            const redis = makeRedis();
            redis.store.set('wa:vd:user-1', JSON.stringify({ text: 'Weekly digest', audioB64: null }));
            const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), makeLinkService({ waPhoneNumber: '48500000000', defaultAccountId: 'acc-1', lastInboundAt: STALE }), makeConfig('voice_digest_ready'), redis);
            await sender.deliverPending('user-1');
            expect(redis.store.get('wa:vdmsg:wamid.text')).toBe('user-1');
        });
        it('takeDigestRecipient returns the mapped user once (GETDEL) and null for unknown ids', async () => {
            const redis = makeRedis();
            redis.store.set('wa:vdmsg:wamid.x', 'user-1');
            const sender = new whatsapp_digest_sender_1.WhatsAppDigestSender(new digest_channel_registry_1.DigestChannelRegistry(), makeClient(), makeLinkService(null), makeConfig(undefined), redis);
            await expect(sender.takeDigestRecipient('wamid.x')).resolves.toBe('user-1');
            await expect(sender.takeDigestRecipient('wamid.x')).resolves.toBeNull();
            await expect(sender.takeDigestRecipient('wamid.other')).resolves.toBeNull();
        });
    });
});
//# sourceMappingURL=whatsapp-digest.sender.spec.js.map