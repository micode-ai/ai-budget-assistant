export interface PdfTextExtraction {
    text: string;
    meaningfulTextLength: number;
    hasMeaningfulText: boolean;
}
export declare const PDF_TEXT_MAX_PAGES = 10;
export declare const PDF_TEXT_TIMEOUT_MS = 20000;
export declare const PDFTOPPM_TIMEOUT_MS = 20000;
export declare const PDFTOPPM_SCALE_TO = 2000;
export declare const PDF_RENDER_CHUNK_PAGES = 5;
export declare function pageChunks(last: number, size?: number): [number, number][];
export declare class ReceiptPdfService {
    private readonly logger;
    extractText(pdfBuffer: Buffer): Promise<PdfTextExtraction>;
    countPages(pdfBuffer: Buffer): Promise<number | null>;
    renderToPngs(pdfBuffer: Buffer, _dpi?: number, maxPages?: number): Promise<Buffer[]>;
    renderPageChunks(pdfBuffer: Buffer, lastPage: number, chunkSize?: number): AsyncGenerator<Buffer[]>;
}
