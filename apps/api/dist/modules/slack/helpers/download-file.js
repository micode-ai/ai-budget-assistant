"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadSlackFile = downloadSlackFile;
const SLACK_FILE_HOST = 'files.slack.com';
async function downloadSlackFile(urlPrivateDownload, botToken, mimeType) {
    let parsed;
    try {
        parsed = new URL(urlPrivateDownload);
    }
    catch {
        throw new Error('Invalid Slack file URL');
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== SLACK_FILE_HOST) {
        throw new Error(`Refusing to send bot token to non-Slack host: ${parsed.hostname}`);
    }
    const res = await fetch(urlPrivateDownload, {
        headers: { Authorization: `Bearer ${botToken}` },
        redirect: 'manual',
    });
    if (res.status >= 300 && res.status < 400) {
        throw new Error(`Slack file download refused redirect to ${res.headers.get('location') ?? 'unknown'}`);
    }
    if (!res.ok) {
        throw new Error(`Slack file download failed: ${res.status}`);
    }
    const bytes = await res.arrayBuffer();
    return { buffer: Buffer.from(bytes), mimeType };
}
//# sourceMappingURL=download-file.js.map