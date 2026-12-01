"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadMedia = downloadMedia;
const DEFAULT_API_VERSION = 'v21.0';
async function downloadMedia(mediaId, accessToken) {
    const apiVersion = process.env.WHATSAPP_API_VERSION ?? DEFAULT_API_VERSION;
    const metaRes = await fetch(`https://graph.facebook.com/${apiVersion}/${mediaId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!metaRes.ok) {
        const body = await metaRes.text();
        throw new Error(`WhatsApp media meta fetch failed: ${metaRes.status} ${body}`);
    }
    const meta = (await metaRes.json());
    const fileRes = await fetch(meta.url, {
        headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!fileRes.ok) {
        throw new Error(`WhatsApp media file fetch failed: ${fileRes.status}`);
    }
    const bytes = await fileRes.arrayBuffer();
    return { buffer: Buffer.from(bytes), mimeType: meta.mime_type };
}
//# sourceMappingURL=download-media.js.map