"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.probeDuration = probeDuration;
exports.trimSilence = trimSilence;
const child_process_1 = require("child_process");
const fs_1 = require("fs");
const os_1 = require("os");
const path_1 = require("path");
const crypto_1 = require("crypto");
const SILENCE_DB = -45;
const MIN_SILENCE_SEC = 0.5;
const FFMPEG_TIMEOUT_MS = 20_000;
const EXT_FROM_MIME = {
    'audio/m4a': 'm4a',
    'audio/mp4': 'm4a',
    'audio/wav': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/flac': 'flac',
};
function tmpPath(ext) {
    return (0, path_1.join)((0, os_1.tmpdir)(), `aud-${(0, crypto_1.randomBytes)(8).toString('hex')}.${ext}`);
}
function run(cmd, args) {
    return new Promise((resolve, reject) => {
        const proc = (0, child_process_1.spawn)(cmd, args, { windowsHide: true });
        let stdout = '';
        let stderr = '';
        const timer = setTimeout(() => {
            proc.kill('SIGKILL');
            reject(new Error(`${cmd} timed out after ${FFMPEG_TIMEOUT_MS}ms`));
        }, FFMPEG_TIMEOUT_MS);
        proc.stdout?.on('data', (d) => { stdout += d.toString(); });
        proc.stderr?.on('data', (d) => { stderr += d.toString(); });
        proc.on('error', (err) => { clearTimeout(timer); reject(err); });
        proc.on('close', (code) => {
            clearTimeout(timer);
            resolve({ stdout, stderr, code: code ?? -1 });
        });
    });
}
async function probeDuration(buffer, mimeType) {
    const ext = EXT_FROM_MIME[mimeType] || 'm4a';
    const inputPath = tmpPath(ext);
    await fs_1.promises.writeFile(inputPath, buffer);
    try {
        const result = await run('ffprobe', [
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            inputPath,
        ]);
        if (result.code !== 0) {
            throw new Error(`ffprobe exit ${result.code}: ${result.stderr.slice(0, 200)}`);
        }
        const n = parseFloat(result.stdout.trim());
        return Number.isFinite(n) ? n : 0;
    }
    finally {
        fs_1.promises.unlink(inputPath).catch(() => undefined);
    }
}
async function trimSilence(buffer, mimeType) {
    const ext = EXT_FROM_MIME[mimeType] || 'm4a';
    const inputPath = tmpPath(ext);
    const outputPath = tmpPath(ext);
    await fs_1.promises.writeFile(inputPath, buffer);
    try {
        const inputDuration = await probeDuration(buffer, mimeType);
        const filter = `silenceremove=` +
            `start_periods=1:start_silence=${MIN_SILENCE_SEC}:start_threshold=${SILENCE_DB}dB:` +
            `stop_periods=1:stop_silence=${MIN_SILENCE_SEC}:stop_threshold=${SILENCE_DB}dB`;
        const result = await run('ffmpeg', [
            '-y',
            '-i', inputPath,
            '-af', filter,
            outputPath,
        ]);
        if (result.code !== 0) {
            throw new Error(`ffmpeg exit ${result.code}: ${result.stderr.slice(-200)}`);
        }
        const trimmed = await fs_1.promises.readFile(outputPath);
        const outputDuration = await probeDuration(trimmed, mimeType);
        return {
            buffer: trimmed,
            outputDuration,
            inputDuration,
            trimmedSec: Math.max(0, inputDuration - outputDuration),
        };
    }
    finally {
        fs_1.promises.unlink(inputPath).catch(() => undefined);
        fs_1.promises.unlink(outputPath).catch(() => undefined);
    }
}
//# sourceMappingURL=audio-trim.js.map