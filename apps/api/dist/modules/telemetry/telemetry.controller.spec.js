"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const telemetry_controller_1 = require("./telemetry.controller");
describe('TelemetryController', () => {
    function makeController(ingest = jest.fn().mockResolvedValue({ accepted: 0 })) {
        const service = { ingest };
        const report = jest.fn().mockResolvedValue(undefined);
        const clientErrors = { report };
        return { controller: new telemetry_controller_1.TelemetryController(service, clientErrors), ingest, report };
    }
    it('reports a client error under the token user, resolving with no body', async () => {
        const { controller, report } = makeController();
        const dto = { platform: 'android', appVersion: '1.42.0', message: 'boom', fatal: false };
        await expect(controller.reportClientError({ user: { id: 'user-1' } }, dto)).resolves.toBeUndefined();
        expect(report).toHaveBeenCalledWith('user-1', dto);
    });
    it('takes the user from the request, not the body', async () => {
        const { controller, ingest } = makeController();
        await controller.ingest({ user: { id: 'user-1' } }, { platform: 'web', sessionId: 's', events: [] });
        expect(ingest).toHaveBeenCalledWith('user-1', expect.objectContaining({ platform: 'web' }));
    });
    it('resolves with no body even when every event was dropped', async () => {
        const { controller } = makeController(jest.fn().mockResolvedValue({ accepted: 0 }));
        await expect(controller.ingest({ user: { id: 'user-1' } }, { platform: 'web', sessionId: 's', events: [{ name: 'nonsense' }] })).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=telemetry.controller.spec.js.map