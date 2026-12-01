"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const dto_1 = require("./dto");
const telemetry_validator_1 = require("./telemetry.validator");
describe('IngestTelemetryDto under the global ValidationPipe', () => {
    const pipe = new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
            enableImplicitConversion: true,
        },
    });
    function transform(payload) {
        return pipe.transform(payload, {
            type: 'body',
            metatype: dto_1.IngestTelemetryDto,
            data: '',
        });
    }
    it('lets a well-formed 40-event batch through unchanged', async () => {
        const events = Array.from({ length: 40 }, (_, i) => ({
            name: 'screen_view',
            screen: `expense/${i}`,
        }));
        const result = (await transform({
            platform: 'web',
            sessionId: 'sess-1',
            events,
        }));
        expect(result).toBeInstanceOf(dto_1.IngestTelemetryDto);
        expect(result.events).toHaveLength(40);
        result.events.forEach((event, i) => {
            expect(event.name).toBe('screen_view');
            expect(event.screen).toBe(`expense/${i}`);
        });
        expect((0, telemetry_validator_1.sanitizeEvents)(result.events)).toHaveLength(40);
    });
    it('leaves an event carrying an unknown property intact — the pipe must not recurse into events', async () => {
        const eventWithExtra = {
            name: 'action',
            props: { flow: 'expense_manual', status: 'completed' },
            somethingNew: 'x',
        };
        const result = (await transform({
            platform: 'web',
            sessionId: 'sess-1',
            events: [eventWithExtra],
        }));
        const event = result.events[0];
        expect(event.name).toBe('action');
        expect(event.props).toEqual({ flow: 'expense_manual', status: 'completed' });
        expect(event.somethingNew).toBe('x');
        expect((0, telemetry_validator_1.sanitizeEvents)(result.events)).toEqual([
            { name: 'action', screen: null, props: { flow: 'expense_manual', status: 'completed' } },
        ]);
    });
    it("passes a 60-event batch through — truncation is sanitizeEvents' job, not the pipe's", async () => {
        const events = Array.from({ length: 60 }, () => ({ name: 'session_start' }));
        const result = (await transform({
            platform: 'web',
            sessionId: 'sess-1',
            events,
        }));
        expect(result.events).toHaveLength(60);
    });
    it('rejects a 10,000-event batch outright', async () => {
        const events = Array.from({ length: 10000 }, () => ({ name: 'session_start' }));
        await expect(transform({
            platform: 'web',
            sessionId: 'sess-1',
            events,
        })).rejects.toThrow();
    });
    it('lets a 100-character sessionId through — the service truncates it, not the pipe', async () => {
        const sessionId = 'x'.repeat(100);
        const result = (await transform({
            platform: 'web',
            sessionId,
            events: [{ name: 'session_start' }],
        }));
        expect(result.sessionId).toBe(sessionId);
        expect(result.sessionId).toHaveLength(100);
    });
});
//# sourceMappingURL=telemetry-validation-pipe.spec.js.map