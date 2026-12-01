"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var ReceiptPdfService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptPdfService = exports.PDF_RENDER_CHUNK_PAGES = exports.PDFTOPPM_SCALE_TO = exports.PDFTOPPM_TIMEOUT_MS = exports.PDF_TEXT_TIMEOUT_MS = exports.PDF_TEXT_MAX_PAGES = void 0;
exports.pageChunks = pageChunks;
const common_1 = require("@nestjs/common");
const node_child_process_1 = require("node:child_process");
const promises_1 = require("node:fs/promises");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const pdf_parse_1 = require("pdf-parse");
exports.PDF_TEXT_MAX_PAGES = 10;
exports.PDF_TEXT_TIMEOUT_MS = 20_000;
exports.PDFTOPPM_TIMEOUT_MS = 20_000;
exports.PDFTOPPM_SCALE_TO = 2000;
exports.PDF_RENDER_CHUNK_PAGES = 5;
function pageChunks(last, size = exports.PDF_RENDER_CHUNK_PAGES) {
    const out = [];
    for (let first = 1; first <= last; first += size)
        out.push([first, Math.min(last, first + size - 1)]);
    return out;
}
let ReceiptPdfService = ReceiptPdfService_1 = class ReceiptPdfService {
    constructor() {
        this.logger = new common_1.Logger(ReceiptPdfService_1.name);
    }
    async extractText(pdfBuffer) {
        const parser = new pdf_parse_1.PDFParse({ data: new Uint8Array(pdfBuffer) });
        let timer;
        try {
            const textResult = await Promise.race([
                parser.getText({ first: exports.PDF_TEXT_MAX_PAGES }),
                new Promise((_, reject) => {
                    timer = setTimeout(() => reject(new Error('PDF text extraction timed out')), exports.PDF_TEXT_TIMEOUT_MS);
                }),
            ]);
            const trimmedText = textResult.text.trim();
            this.logger.debug(`[PDF] Extracted text length: ${trimmedText.length}`);
            const meaningfulText = trimmedText.replace(/--\s*\d+\s+of\s+\d+\s*--/gi, '').trim();
            return {
                text: trimmedText,
                meaningfulTextLength: meaningfulText.length,
                hasMeaningfulText: meaningfulText.length >= 50,
            };
        }
        finally {
            if (timer)
                clearTimeout(timer);
            await Promise.race([parser.destroy(), new Promise((resolve) => setTimeout(resolve, 2_000).unref())]).catch(() => undefined);
        }
    }
    async countPages(pdfBuffer) {
        const parser = new pdf_parse_1.PDFParse({ data: new Uint8Array(pdfBuffer) });
        let timer;
        try {
            const info = await Promise.race([
                parser.getInfo(),
                new Promise((_, reject) => {
                    timer = setTimeout(() => reject(new Error('PDF page count timed out')), exports.PDF_TEXT_TIMEOUT_MS);
                }),
            ]);
            const total = info?.total;
            return typeof total === 'number' && Number.isInteger(total) && total >= 0 ? total : null;
        }
        catch (err) {
            this.logger.warn(`[PDF] Page count failed: ${err instanceof Error ? err.message : String(err)}`);
            return null;
        }
        finally {
            if (timer)
                clearTimeout(timer);
            await Promise.race([parser.destroy(), new Promise((resolve) => setTimeout(resolve, 2_000).unref())]).catch(() => undefined);
        }
    }
    async renderToPngs(pdfBuffer, _dpi = 300, maxPages = 4) {
        const dir = await (0, promises_1.mkdtemp)((0, node_path_1.join)((0, node_os_1.tmpdir)(), 'ocr-pdf-'));
        const inPath = (0, node_path_1.join)(dir, 'in.pdf');
        const outPrefix = (0, node_path_1.join)(dir, 'page');
        await (0, promises_1.writeFile)(inPath, pdfBuffer);
        try {
            await runPdftoppm(['-png', '-scale-to', String(exports.PDFTOPPM_SCALE_TO), '-f', '1', '-l', String(maxPages), inPath, outPrefix]);
            return await readPngs(dir, 'page');
        }
        finally {
            await (0, promises_1.rm)(dir, { recursive: true, force: true }).catch(() => undefined);
        }
    }
    async *renderPageChunks(pdfBuffer, lastPage, chunkSize = exports.PDF_RENDER_CHUNK_PAGES) {
        const dir = await (0, promises_1.mkdtemp)((0, node_path_1.join)((0, node_os_1.tmpdir)(), 'pdf-chunks-'));
        const inPath = (0, node_path_1.join)(dir, 'in.pdf');
        await (0, promises_1.writeFile)(inPath, pdfBuffer);
        try {
            for (const [first, last] of pageChunks(lastPage, chunkSize)) {
                const prefix = `c${first}`;
                await runPdftoppm([
                    '-png',
                    '-scale-to',
                    String(exports.PDFTOPPM_SCALE_TO),
                    '-f',
                    String(first),
                    '-l',
                    String(last),
                    inPath,
                    (0, node_path_1.join)(dir, prefix),
                ]);
                const pngs = await readPngs(dir, `${prefix}-`, true);
                yield pngs;
                if (pngs.length < last - first + 1)
                    return;
            }
        }
        finally {
            await (0, promises_1.rm)(dir, { recursive: true, force: true }).catch(() => undefined);
        }
    }
};
exports.ReceiptPdfService = ReceiptPdfService;
exports.ReceiptPdfService = ReceiptPdfService = ReceiptPdfService_1 = __decorate([
    (0, common_1.Injectable)()
], ReceiptPdfService);
async function readPngs(dir, prefix, remove = false) {
    const files = (await (0, promises_1.readdir)(dir)).filter((f) => f.startsWith(prefix) && f.endsWith('.png')).sort();
    const pngs = [];
    for (const f of files) {
        pngs.push(await (0, promises_1.readFile)((0, node_path_1.join)(dir, f)));
        if (remove)
            await (0, promises_1.rm)((0, node_path_1.join)(dir, f), { force: true }).catch(() => undefined);
    }
    return pngs;
}
function runPdftoppm(args) {
    return new Promise((resolve, reject) => {
        const p = (0, node_child_process_1.spawn)('pdftoppm', args);
        let stderr = '';
        let settled = false;
        const timer = setTimeout(() => {
            if (settled)
                return;
            settled = true;
            p.kill('SIGKILL');
            reject(new Error(`pdftoppm timed out after ${exports.PDFTOPPM_TIMEOUT_MS} ms`));
        }, exports.PDFTOPPM_TIMEOUT_MS);
        p.stderr.on('data', (d) => {
            if (stderr.length < 4000)
                stderr += d.toString();
        });
        p.on('error', (err) => {
            clearTimeout(timer);
            if (!settled) {
                settled = true;
                reject(err);
            }
        });
        p.on('close', (code) => {
            clearTimeout(timer);
            if (settled)
                return;
            settled = true;
            if (code === 0)
                resolve();
            else
                reject(new Error(`pdftoppm exited ${code}: ${stderr.trim()}`));
        });
    });
}
//# sourceMappingURL=receipt-pdf.service.js.map