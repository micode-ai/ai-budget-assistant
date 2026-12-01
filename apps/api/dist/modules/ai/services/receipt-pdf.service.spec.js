"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_events_1 = require("node:events");
const mockSpawn = jest.fn();
jest.mock('node:child_process', () => ({ spawn: (...a) => mockSpawn(...a) }));
const mockGetText = jest.fn();
const mockGetInfo = jest.fn();
const mockDestroy = jest.fn().mockResolvedValue(undefined);
jest.mock('pdf-parse', () => ({
    PDFParse: jest.fn().mockImplementation(() => ({ getText: mockGetText, getInfo: mockGetInfo, destroy: mockDestroy })),
}));
const node_fs_1 = require("node:fs");
const receipt_pdf_service_1 = require("./receipt-pdf.service");
async function spawned(maxMs = 4000) {
    const start = Date.now();
    while (mockSpawn.mock.calls.length === 0 && Date.now() - start < maxMs) {
        await new Promise((r) => setTimeout(r, 5));
    }
    if (mockSpawn.mock.calls.length === 0)
        throw new Error('renderToPngs never reached spawn');
}
function fakeProc() {
    const p = new node_events_1.EventEmitter();
    p.stderr = new node_events_1.EventEmitter();
    p.kill = jest.fn();
    return p;
}
describe('ReceiptPdfService.extractText', () => {
    beforeEach(() => jest.clearAllMocks());
    afterEach(() => jest.useRealTimers());
    it('limits getText to the first pages', async () => {
        mockGetText.mockResolvedValue({ text: 'x'.repeat(80) });
        const res = await new receipt_pdf_service_1.ReceiptPdfService().extractText(Buffer.from('%PDF'));
        expect(mockGetText).toHaveBeenCalledWith({ first: receipt_pdf_service_1.PDF_TEXT_MAX_PAGES });
        expect(res.hasMeaningfulText).toBe(true);
        expect(mockDestroy).toHaveBeenCalled();
    });
    it('rejects when parsing hangs past the timeout, and still destroys the parser', async () => {
        jest.useFakeTimers();
        mockGetText.mockReturnValue(new Promise(() => undefined));
        const pending = new receipt_pdf_service_1.ReceiptPdfService().extractText(Buffer.from('%PDF'));
        const assertion = expect(pending).rejects.toThrow(/timed out/);
        await jest.advanceTimersByTimeAsync(receipt_pdf_service_1.PDF_TEXT_TIMEOUT_MS + 1);
        await assertion;
        expect(mockDestroy).toHaveBeenCalled();
    });
    it('never logs the extracted text, only its length at debug level', async () => {
        const secret = 'IBAN PL61109010140000071219812874 TOTAL 99.99';
        mockGetText.mockResolvedValue({ text: secret });
        const svc = new receipt_pdf_service_1.ReceiptPdfService();
        const sinks = ['log', 'debug', 'warn', 'error', 'verbose'].map((m) => jest.spyOn(svc.logger, m).mockImplementation());
        await svc.extractText(Buffer.from('%PDF'));
        const logged = sinks.flatMap((s) => s.mock.calls.map((c) => String(c[0]))).join('\n');
        expect(logged).not.toContain('IBAN');
        expect(logged).not.toContain('99.99');
        expect(logged).toContain(String(secret.length));
        expect(svc.logger.log).not.toHaveBeenCalled();
    });
});
describe('ReceiptPdfService.renderToPngs', () => {
    beforeEach(() => jest.clearAllMocks());
    afterEach(() => jest.useRealTimers());
    it('bounds the output size with -scale-to (not an unbounded -r dpi)', async () => {
        const proc = fakeProc();
        mockSpawn.mockReturnValue(proc);
        const pending = new receipt_pdf_service_1.ReceiptPdfService().renderToPngs(Buffer.from('%PDF'));
        await spawned();
        proc.emit('close', 0);
        await pending;
        const args = mockSpawn.mock.calls[0][1];
        expect(mockSpawn.mock.calls[0][0]).toBe('pdftoppm');
        expect(args).toEqual(expect.arrayContaining(['-scale-to', String(receipt_pdf_service_1.PDFTOPPM_SCALE_TO), '-l', '4']));
        expect(args).not.toContain('-r');
    });
    it('kills pdftoppm and rejects after the timeout', async () => {
        const realSetTimeout = global.setTimeout;
        const spy = jest.spyOn(global, 'setTimeout').mockImplementation(((fn, ms, ...rest) => realSetTimeout(fn, ms === receipt_pdf_service_1.PDFTOPPM_TIMEOUT_MS ? 0 : ms, ...rest)));
        try {
            const proc = fakeProc();
            mockSpawn.mockReturnValue(proc);
            await expect(new receipt_pdf_service_1.ReceiptPdfService().renderToPngs(Buffer.from('%PDF'))).rejects.toThrow(/timed out/);
            expect(proc.kill).toHaveBeenCalledWith('SIGKILL');
        }
        finally {
            spy.mockRestore();
        }
    });
    it('rejects on a non-zero exit', async () => {
        const proc = fakeProc();
        mockSpawn.mockReturnValue(proc);
        const pending = new receipt_pdf_service_1.ReceiptPdfService().renderToPngs(Buffer.from('%PDF'));
        await spawned();
        proc.stderr.emit('data', Buffer.from('boom'));
        proc.emit('close', 1);
        await expect(pending).rejects.toThrow(/exited 1: boom/);
    });
});
describe('ReceiptPdfService.countPages', () => {
    beforeEach(() => jest.clearAllMocks());
    it('returns the document page count and destroys the parser', async () => {
        mockGetInfo.mockResolvedValue({ total: 12 });
        await expect(new receipt_pdf_service_1.ReceiptPdfService().countPages(Buffer.from('%PDF'))).resolves.toBe(12);
        expect(mockDestroy).toHaveBeenCalled();
    });
    it('returns null instead of throwing when the PDF cannot be parsed', async () => {
        mockGetInfo.mockRejectedValue(new Error('bad pdf'));
        await expect(new receipt_pdf_service_1.ReceiptPdfService().countPages(Buffer.from('x'))).resolves.toBeNull();
        expect(mockDestroy).toHaveBeenCalled();
    });
    it('returns null for a nonsensical total', async () => {
        mockGetInfo.mockResolvedValue({ total: -1 });
        await expect(new receipt_pdf_service_1.ReceiptPdfService().countPages(Buffer.from('%PDF'))).resolves.toBeNull();
    });
});
describe('pageChunks', () => {
    it('splits 1..last into ranges of at most `size` pages', () => {
        expect((0, receipt_pdf_service_1.pageChunks)(12, 5)).toEqual([
            [1, 5],
            [6, 10],
            [11, 12],
        ]);
        expect((0, receipt_pdf_service_1.pageChunks)(10, 5)).toEqual([
            [1, 5],
            [6, 10],
        ]);
        expect((0, receipt_pdf_service_1.pageChunks)(3, 5)).toEqual([[1, 3]]);
        expect((0, receipt_pdf_service_1.pageChunks)(0, 5)).toEqual([]);
    });
});
describe('ReceiptPdfService.renderPageChunks', () => {
    beforeEach(() => jest.clearAllMocks());
    function fakePdftoppm(docPages, failOnCall) {
        let call = 0;
        mockSpawn.mockImplementation((_cmd, args) => {
            call++;
            const proc = fakeProc();
            const first = Number(args[args.indexOf('-f') + 1]);
            const last = Number(args[args.indexOf('-l') + 1]);
            const prefix = args[args.length - 1];
            const failing = call === failOnCall;
            setImmediate(() => {
                if (failing) {
                    proc.stderr.emit('data', Buffer.from('broken page'));
                    proc.emit('close', 1);
                    return;
                }
                for (let n = first; n <= Math.min(last, docPages); n++) {
                    (0, node_fs_1.writeFileSync)(`${prefix}-${String(n).padStart(2, '0')}.png`, `png${n}`);
                }
                proc.emit('close', 0);
            });
            return proc;
        });
    }
    async function collect(gen) {
        const out = [];
        for await (const chunk of gen)
            out.push(chunk.map((b) => b.toString()));
        return out;
    }
    it('renders 12 pages as 5, 5 and 2, one pdftoppm spawn per chunk with its own -f/-l', async () => {
        fakePdftoppm(12);
        const chunks = await collect(new receipt_pdf_service_1.ReceiptPdfService().renderPageChunks(Buffer.from('%PDF'), 12));
        expect(receipt_pdf_service_1.PDF_RENDER_CHUNK_PAGES).toBe(5);
        expect(chunks.map((c) => c.length)).toEqual([5, 5, 2]);
        expect(chunks.flat()).toEqual(Array.from({ length: 12 }, (_, i) => `png${i + 1}`));
        const ranges = mockSpawn.mock.calls.map(([, args]) => [
            args[args.indexOf('-f') + 1],
            args[args.indexOf('-l') + 1],
        ]);
        expect(ranges).toEqual([
            ['1', '5'],
            ['6', '10'],
            ['11', '12'],
        ]);
        for (const [, args] of mockSpawn.mock.calls)
            expect(args).toEqual(expect.arrayContaining(['-scale-to', String(receipt_pdf_service_1.PDFTOPPM_SCALE_TO)]));
    });
    it('stops once a chunk comes back short — the document ended before `lastPage`', async () => {
        fakePdftoppm(7);
        const chunks = await collect(new receipt_pdf_service_1.ReceiptPdfService().renderPageChunks(Buffer.from('%PDF'), 15));
        expect(chunks.map((c) => c.length)).toEqual([5, 2]);
        expect(mockSpawn).toHaveBeenCalledTimes(2);
    });
    it('a failing chunk rejects after the chunks before it were handed over', async () => {
        fakePdftoppm(12, 2);
        const seen = [];
        const run = async () => {
            for await (const chunk of new receipt_pdf_service_1.ReceiptPdfService().renderPageChunks(Buffer.from('%PDF'), 12))
                seen.push(chunk.length);
        };
        await expect(run()).rejects.toThrow(/exited 1: broken page/);
        expect(seen).toEqual([5]);
        expect(mockSpawn).toHaveBeenCalledTimes(2);
    });
    it('gives each chunk its own pdftoppm timeout', async () => {
        const realSetTimeout = global.setTimeout;
        const deadlines = [];
        const spy = jest.spyOn(global, 'setTimeout').mockImplementation(((fn, ms, ...rest) => {
            if (ms === receipt_pdf_service_1.PDFTOPPM_TIMEOUT_MS)
                deadlines.push(ms);
            return realSetTimeout(fn, ms, ...rest);
        }));
        try {
            fakePdftoppm(12);
            await collect(new receipt_pdf_service_1.ReceiptPdfService().renderPageChunks(Buffer.from('%PDF'), 12));
            expect(deadlines).toHaveLength(3);
        }
        finally {
            spy.mockRestore();
        }
    });
});
//# sourceMappingURL=receipt-pdf.service.spec.js.map