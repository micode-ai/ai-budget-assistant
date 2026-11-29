import { Injectable } from '@nestjs/common';
import { Resvg } from '@resvg/resvg-js';
import { FONT_BOLD, FONT_REGULAR } from '../reports/generators/pdf-generator';

// Module-level chain: every render in the process runs one at a time.
let queue: Promise<unknown> = Promise.resolve();

@Injectable()
export class ChartRenderService {
  /** Rasterises an SVG to a 1080 px wide PNG. Calls are serialised (concurrency 1). */
  renderPng(svg: string): Promise<Buffer> {
    const run = queue.then(() => this.rasterise(svg));
    queue = run.catch(() => undefined);
    return run;
  }

  private async rasterise(svg: string): Promise<Buffer> {
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 1080 },
      font: {
        fontFiles: [FONT_REGULAR, FONT_BOLD],
        loadSystemFonts: false,
        defaultFontFamily: 'Inter',
      },
    });
    return resvg.render().asPng();
  }
}
