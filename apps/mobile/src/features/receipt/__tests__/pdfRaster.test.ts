import {
  buildPdfRasterHtml,
  clampRasterOptions,
  parseRasterMessage,
  PDFJS_SRC,
  PDFJS_VERSION,
  PDF_MAX_PAGES,
  PDF_PAGE_MAX_WIDTH,
} from '../pdfRaster';

describe('pdfRaster', () => {
  it('pins pdf.js to an exact cdnjs version', () => {
    expect(PDFJS_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(PDFJS_SRC).toBe(`https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`);
  });

  it('clamps pages and width so a large PDF cannot blow up memory', () => {
    expect(clampRasterOptions({ maxPages: 99, width: 9999 })).toEqual({ maxPages: PDF_MAX_PAGES, width: PDF_PAGE_MAX_WIDTH });
    expect(clampRasterOptions({ maxPages: 0, width: 10 })).toEqual({ maxPages: 1, width: 120 });
  });

  it('builds a page that loads pdf.js and announces readiness', () => {
    const html = buildPdfRasterHtml();
    expect(html).toContain(PDFJS_SRC);
    expect(html).toContain('window.renderPdf');
    expect(html).toContain("type: 'ready'");
  });

  // Catches: a 'display' render, which pdf.js paces on requestAnimationFrame — never fired
  // for the hidden WebView on Android, so the preview hung (ABA-876).
  it('renders with the print intent, which does not wait for animation frames', () => {
    expect(buildPdfRasterHtml()).toContain("intent: 'print'");
  });

  it('parses renderer messages and ignores junk', () => {
    expect(parseRasterMessage('{"type":"page","index":0,"data":"x"}')).toEqual({ type: 'page', index: 0, data: 'x' });
    expect(parseRasterMessage('not json')).toBeNull();
    expect(parseRasterMessage('{"nope":1}')).toBeNull();
  });
});
