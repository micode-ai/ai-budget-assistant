/**
 * Turning a PDF receipt into page images, so it can be shown like any photo receipt.
 *
 * Android's WebView has no PDF viewer and `<Image>` cannot draw a PDF, so the pages are
 * rendered by pdf.js — in a hidden WebView on native, in the page itself on web — to JPEGs
 * sized for the screen. The images then go through `materializeReceipt` like a photo
 * (receipt-image-memory: a file URI on native, never a long-lived base64 in state).
 *
 * pdf.js is loaded from cdnjs at an exact version; a receipt is fetched from the API anyway,
 * so the preview needs the network regardless.
 */
export const PDFJS_VERSION = '3.11.174';
const CDN = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}`;
export const PDFJS_SRC = `${CDN}/pdf.min.js`;
export const PDFJS_WORKER_SRC = `${CDN}/pdf.worker.min.js`;

/** Page images are never wider than this, whatever the caller asks. */
export const PDF_PAGE_MAX_WIDTH = 1200;
/** A receipt is one or two pages; a long statement is not rendered past this. */
export const PDF_MAX_PAGES = 5;

export interface PdfRasterOptions {
  maxPages: number;
  width: number;
}

export function clampRasterOptions(o: PdfRasterOptions): PdfRasterOptions {
  return {
    maxPages: Math.max(1, Math.min(PDF_MAX_PAGES, Math.floor(o.maxPages))),
    width: Math.max(120, Math.min(PDF_PAGE_MAX_WIDTH, Math.round(o.width))),
  };
}

/**
 * The renderer body, shared verbatim by the WebView page and the web build: given pdf.js,
 * the bytes and the options, it renders each page to a JPEG and reports it through `emit`.
 * Kept as source text so the WebView runs exactly what the web build runs.
 */
const RENDER_FN = `
async function __renderPdf(pdfjsLib, bytes, maxPages, width, emit) {
  const doc = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
  const total = Math.min(doc.numPages, maxPages);
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // intent 'print': pdf.js paces a 'display' render on requestAnimationFrame, and Android
    // never fires it for the hidden, off-screen WebView — the render hung forever (ABA-876).
    await page.render({ canvasContext: ctx, viewport, intent: 'print' }).promise;
    const data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
    emit({ type: 'page', index: i - 1, data });
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
  emit({ type: 'done', total: doc.numPages });
  doc.destroy();
}
`;

function base64ToBytesSource(): string {
  return `
function __b64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}`;
}

/** The hidden WebView's page. `window.renderPdf(b64, maxPages, width)` starts a render. */
export function buildPdfRasterHtml(): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<script src="${PDFJS_SRC}"></script></head><body>
<script>
${RENDER_FN}
${base64ToBytesSource()}
function __post(msg) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }
window.renderPdf = function (b64, maxPages, width) {
  try {
    if (!window.pdfjsLib) throw new Error('pdf.js not loaded');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDFJS_WORKER_SRC}';
    __renderPdf(window.pdfjsLib, __b64ToBytes(b64), maxPages, width, __post)
      .catch(function (e) { __post({ type: 'error', message: String(e && e.message || e) }); });
  } catch (e) { __post({ type: 'error', message: String(e && e.message || e) }); }
};
__post({ type: 'ready', loaded: !!window.pdfjsLib });
</script></body></html>`;
}

export type PdfRasterMessage =
  | { type: 'ready'; loaded: boolean }
  | { type: 'page'; index: number; data: string }
  | { type: 'done'; total: number }
  | { type: 'error'; message: string };

export function parseRasterMessage(raw: string): PdfRasterMessage | null {
  try {
    const m = JSON.parse(raw);
    return m && typeof m.type === 'string' ? (m as PdfRasterMessage) : null;
  } catch {
    return null;
  }
}

/** Web only: the same renderer, run in the page with pdf.js loaded once on demand. */
let pdfjsPromise: Promise<any> | null = null;
function loadPdfjsInPage(): Promise<any> {
  const w = globalThis as any;
  if (w.pdfjsLib) return Promise.resolve(w.pdfjsLib);
  if (!pdfjsPromise) {
    pdfjsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PDFJS_SRC;
      s.async = true;
      s.onload = () => {
        if (!w.pdfjsLib) return reject(new Error('pdf.js not loaded'));
        w.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
        resolve(w.pdfjsLib);
      };
      s.onerror = () => {
        pdfjsPromise = null;
        reject(new Error('pdf.js failed to load'));
      };
      document.head.appendChild(s);
    });
  }
  return pdfjsPromise;
}

let renderInPage: ((...a: any[]) => Promise<void>) | null = null;

export async function rasterizePdfInPage(base64: string, opts: PdfRasterOptions): Promise<string[]> {
  const { maxPages, width } = clampRasterOptions(opts);
  const pdfjsLib = await loadPdfjsInPage();
  if (!renderInPage) {
    // eslint-disable-next-line no-new-func
    renderInPage = new Function(`${RENDER_FN}\nreturn __renderPdf;`)() as (...a: any[]) => Promise<void>;
  }
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const pages: string[] = [];
  await renderInPage(pdfjsLib, bytes, maxPages, width, (m: PdfRasterMessage) => {
    if (m.type === 'page') pages[m.index] = m.data;
  });
  return pages.filter(Boolean);
}
