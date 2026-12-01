"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_render_service_1 = require("./chart-render.service");
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><rect width="1080" height="1350" fill="#0E0F17"/><text x="40" y="100" font-size="48" fill="#fff" font-family="Inter">Zażółć Ёж ₴</text></svg>`;
describe('ChartRenderService', () => {
    it('renders a 1080x1350 PNG', async () => {
        const png = await new chart_render_service_1.ChartRenderService().renderPng(SVG);
        expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
        expect(png.readUInt32BE(16)).toBe(1080);
        expect(png.readUInt32BE(20)).toBe(1350);
    });
    it('serialises renders', async () => {
        const svc = new chart_render_service_1.ChartRenderService();
        const events = [];
        let release;
        const gate = new Promise((r) => (release = r));
        let calls = 0;
        jest.spyOn(svc, 'rasterise').mockImplementation(async () => {
            const n = ++calls;
            events.push(`start${n}`);
            if (n === 1)
                await gate;
            events.push(`end${n}`);
            return Buffer.from('x');
        });
        const a = svc.renderPng(SVG);
        const b = svc.renderPng(SVG);
        await new Promise((r) => setTimeout(r, 20));
        expect(events).toEqual(['start1']);
        release();
        await Promise.all([a, b]);
        expect(events).toEqual(['start1', 'end1', 'start2', 'end2']);
    });
    it('actually renders glyphs (text changes the pixels)', async () => {
        const svc = new chart_render_service_1.ChartRenderService();
        const withText = await svc.renderPng(SVG);
        const withoutText = await svc.renderPng(SVG.replace(/<text.*<\/text>/, ''));
        expect(withText.equals(withoutText)).toBe(false);
    });
    it('a rejected render does not block the next one', async () => {
        const svc = new chart_render_service_1.ChartRenderService();
        await expect(svc.renderPng('not an svg')).rejects.toBeDefined();
        const png = await svc.renderPng(SVG);
        expect(png.readUInt32BE(16)).toBe(1080);
    });
});
//# sourceMappingURL=chart-render.service.spec.js.map