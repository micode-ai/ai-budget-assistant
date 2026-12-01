"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChartRenderService = void 0;
const common_1 = require("@nestjs/common");
const resvg_js_1 = require("@resvg/resvg-js");
const pdf_generator_1 = require("../reports/generators/pdf-generator");
let queue = Promise.resolve();
let ChartRenderService = class ChartRenderService {
    renderPng(svg) {
        const run = queue.then(() => this.rasterise(svg));
        queue = run.catch(() => undefined);
        return run;
    }
    async rasterise(svg) {
        const resvg = new resvg_js_1.Resvg(svg, {
            fitTo: { mode: 'width', value: 1080 },
            font: {
                fontFiles: [pdf_generator_1.FONT_REGULAR, pdf_generator_1.FONT_BOLD],
                loadSystemFonts: false,
                defaultFontFamily: 'Inter',
            },
        });
        return resvg.render().asPng();
    }
};
exports.ChartRenderService = ChartRenderService;
exports.ChartRenderService = ChartRenderService = __decorate([
    (0, common_1.Injectable)()
], ChartRenderService);
//# sourceMappingURL=chart-render.service.js.map