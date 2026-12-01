"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const child_process_1 = require("child_process");
const child_statement_pdf_1 = require("./child-statement.pdf");
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
function pageTexts(pdf) {
    const script = "const {PDFParse}=require('pdf-parse');const b=[];process.stdin.on('data',d=>b.push(d));" +
        "process.stdin.on('end',async()=>{const p=new PDFParse({data:Buffer.concat(b)});" +
        'const r=await p.getText();process.stdout.write(JSON.stringify(r.pages.map(x=>x.text)));await p.destroy();});';
    const out = (0, child_process_1.execFileSync)(process.execPath, ['-e', script], { input: pdf, cwd: __dirname, maxBuffer: 64 * 1024 * 1024 });
    return JSON.parse(out.toString('utf8')).map((t) => t.replace(/\s+/g, ' '));
}
const line = (i, over = {}) => ({
    expenseId: `e${i}`,
    date: `2026-0${(i % 9) + 1}-1${i % 10}`,
    merchant: 'Biedronka "Codziennie Niskie Ceny" 4357',
    description: 'School supplies and a rather long description that wraps inside its column',
    categoryName: 'Education',
    amount: 10 + i,
    currencyCode: 'PLN',
    converted: 10 + i,
    kind: i % 2 ? 'line' : 'whole',
    ...over,
});
const data = (over = {}) => ({
    childName: 'Ala',
    accountName: 'Home budget',
    from: '2026-01-01',
    to: '2026-10-31',
    locale: 'pl',
    currencyCode: 'PLN',
    generatedAt: new Date('2026-11-12T09:30:00Z'),
    total: 123.45,
    byCategory: [{ categoryId: 'c1', name: 'Education', amount: 123.45 }],
    byMonth: [{ month: '2026-03', amount: 123.45 }],
    lines: [line(1)],
    fxApproximate: false,
    receipts: [],
    receiptsOmitted: 0,
    ...over,
});
const loaderFor = (images) => async (ids) => new Map(ids.filter((id) => images[id]).map((id) => [id, images[id]]));
const render = (d, images = {}) => (0, child_statement_pdf_1.renderChildStatementPdf)(d, (0, child_statement_pdf_1.childStatementTranslator)(d.locale), loaderFor(images));
describe('renderChildStatementPdf', () => {
    jest.setTimeout(60_000);
    it('every page carries the footer sentence (pl verbatim)', async () => {
        const lines = Array.from({ length: 140 }, (_, i) => line(i));
        const receipts = [
            { expenseId: 'e1', date: '2026-03-11', merchant: 'CCC' },
            { expenseId: 'e2', date: '2026-03-12', merchant: 'Rossmann' },
        ];
        const pages = pageTexts(await render(data({ lines, receipts }), { e1: PNG, e2: PNG }));
        expect(pages.length).toBeGreaterThanOrEqual(5);
        expect(child_statement_pdf_1.STATEMENT_FOOTER.pl).toBe('Zestawienie sporządzone w aplikacji AI Budżet na podstawie danych wprowadzonych przez użytkownika');
        for (const text of pages)
            expect(text).toContain(child_statement_pdf_1.STATEMENT_FOOTER.pl);
    });
    it('the footer is translated for other locales, on every page', async () => {
        const pages = pageTexts(await render(data({ locale: 'en' })));
        for (const text of pages)
            expect(text).toContain(child_statement_pdf_1.STATEMENT_FOOTER.en);
    });
    it('every supported locale has a footer sentence', () => {
        for (const l of ['en', 'pl', 'de', 'es', 'fr', 'ru', 'ua', 'be', 'nl', 'pt', 'br']) {
            expect(child_statement_pdf_1.STATEMENT_FOOTER[l]).toBeTruthy();
            expect((0, child_statement_pdf_1.childStatementTranslator)(l)('footer')).toBe(child_statement_pdf_1.STATEMENT_FOOTER[l]);
        }
    });
    it('cover: child name, period, "data as of", account name; no court/certified wording', async () => {
        const [cover, ...rest] = pageTexts(await render(data({ locale: 'en' })));
        expect(cover).toContain('Ala');
        expect(cover).toContain('Home budget');
        expect(cover).toContain('2026-01-01');
        expect(cover).toContain('2026-10-31');
        expect(cover).toContain('Data as of 2026-11-12 09:30 UTC');
        expect([cover, ...rest].join(' ')).not.toMatch(/certif|court|sąd/i);
    });
    it('unknown-rate line listed, excluded from total, footnote present', async () => {
        const pages = pageTexts(await render(data({
            locale: 'en',
            lines: [line(1), line(2, { currencyCode: 'XYZ', amount: 30, converted: null })],
            fxApproximate: true,
        })));
        const all = pages.join(' ');
        expect(all).toContain('XYZ 30.00');
        expect(all).toContain((0, child_statement_pdf_1.childStatementTranslator)('en')('fxFootnote'));
    });
    it('receipt appendix: one image per page', async () => {
        const receipts = [
            { expenseId: 'e1', date: '2026-03-11', merchant: 'CCC' },
            { expenseId: 'e2', date: '2026-03-12', merchant: 'Rossmann' },
            { expenseId: 'e3', date: '2026-03-13', merchant: 'Zabka' },
            { expenseId: 'e4', date: '2026-03-14', merchant: 'Lidl' },
        ];
        const pages = pageTexts(await render(data({ locale: 'en', receipts }), { e1: PNG, e2: PNG, e3: Buffer.from('%PDF-1.4') }));
        const receiptPages = pages.filter((p) => p.includes('Receipt —'));
        expect(receiptPages).toHaveLength(2);
        expect(receiptPages[0]).toContain('CCC');
        expect(receiptPages[1]).toContain('Rossmann');
    });
    it('fetches receipt bytes in batches, one batch at a time', async () => {
        const receipts = Array.from({ length: child_statement_pdf_1.RECEIPT_BATCH_SIZE * 2 + 3 }, (_, i) => ({
            expenseId: `r${i}`,
            date: '2026-03-11',
            merchant: 'CCC',
        }));
        const calls = [];
        let inFlight = 0;
        let maxInFlight = 0;
        const loader = async (ids) => {
            calls.push(ids);
            inFlight += 1;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await new Promise((r) => setTimeout(r, 1));
            inFlight -= 1;
            return new Map(ids.map((id) => [id, PNG]));
        };
        const pdf = await (0, child_statement_pdf_1.renderChildStatementPdf)(data({ locale: 'en', receipts }), (0, child_statement_pdf_1.childStatementTranslator)('en'), loader);
        expect(calls.map((c) => c.length)).toEqual([child_statement_pdf_1.RECEIPT_BATCH_SIZE, child_statement_pdf_1.RECEIPT_BATCH_SIZE, 3]);
        expect(maxInFlight).toBe(1);
        expect(child_statement_pdf_1.RECEIPT_BATCH_SIZE).toBeLessThanOrEqual(20);
        expect(pageTexts(pdf).filter((p) => p.includes('Receipt —'))).toHaveLength(receipts.length);
    });
    it('statement appendix includes all parts of a long receipt, one page each', async () => {
        const receipts = [
            { expenseId: 'long', date: '2026-03-11', merchant: 'CCC' },
            { expenseId: 'one', date: '2026-03-12', merchant: 'Lidl' },
        ];
        const loader = async (ids) => new Map(ids.map((id) => [id, id === 'long' ? [PNG, PNG, PNG] : PNG]));
        const pdf = await (0, child_statement_pdf_1.renderChildStatementPdf)(data({ locale: 'en', receipts }), (0, child_statement_pdf_1.childStatementTranslator)('en'), loader);
        const pages = pageTexts(pdf).filter((p) => p.includes('Receipt —'));
        expect(pages).toHaveLength(4);
        expect(pages.filter((p) => p.includes('CCC'))).toHaveLength(3);
        expect(pages.some((p) => p.includes('(1/3)'))).toBe(true);
        expect(pages.some((p) => p.includes('(3/3)'))).toBe(true);
        expect(pages.find((p) => p.includes('Lidl'))).not.toContain('(1/1)');
    });
    it('says how many receipts the caps left out', async () => {
        const t = (0, child_statement_pdf_1.childStatementTranslator)('en');
        const all = pageTexts(await render(data({ locale: 'en', receiptsOmitted: 7 }))).join(' ');
        expect(all).toContain(t('receiptsOmitted', { count: 7 }));
        expect(t('receiptsOmitted', { count: 7 })).toContain('7');
        for (const l of ['pl', 'de', 'es', 'fr', 'ru', 'ua', 'be', 'nl', 'pt', 'br']) {
            expect((0, child_statement_pdf_1.childStatementTranslator)(l)('receiptsOmitted', { count: 7 })).not.toBe(t('receiptsOmitted', { count: 7 }));
        }
    });
});
//# sourceMappingURL=child-statement.pdf.spec.js.map