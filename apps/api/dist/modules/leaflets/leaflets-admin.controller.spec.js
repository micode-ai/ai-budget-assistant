"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_1 = require("@nestjs/common/constants");
const common_1 = require("@nestjs/common");
const constants_2 = require("@nestjs/common/constants");
const leaflets_admin_controller_1 = require("./leaflets-admin.controller");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_guard_1 = require("../admin/admin.guard");
function ctx(email) {
    return { switchToHttp: () => ({ getRequest: () => ({ user: email ? { id: 'u1', email } : undefined }) }) };
}
const req = (id = 'admin-1') => ({ user: { id, email: 'boss@example.com' } });
describe('LeafletsAdminController', () => {
    const OLD = process.env.ADMIN_EMAILS;
    let service;
    let controller;
    beforeEach(() => {
        process.env.ADMIN_EMAILS = 'Boss@Example.com';
        service = {
            upload: jest.fn().mockResolvedValue({ id: 'lf1' }),
            list: jest.fn().mockResolvedValue([]),
            findOne: jest.fn().mockResolvedValue({ id: 'lf1' }),
            updateLeaflet: jest.fn().mockResolvedValue({ id: 'lf1' }),
            updateItem: jest.fn().mockResolvedValue({ id: 'it1' }),
            deleteItem: jest.fn().mockResolvedValue(undefined),
            recipients: jest.fn().mockResolvedValue({ users: 3 }),
            publish: jest.fn().mockResolvedValue({ id: 'lf1' }),
            unpublish: jest.fn().mockResolvedValue({ id: 'lf1' }),
            stats: jest.fn().mockResolvedValue({}),
        };
        controller = new leaflets_admin_controller_1.LeafletsAdminController(service);
    });
    afterAll(() => {
        process.env.ADMIN_EMAILS = OLD;
    });
    it('is guarded by JwtAuthGuard then AdminGuard, never AccountContextGuard', () => {
        expect(Reflect.getMetadata(constants_1.GUARDS_METADATA, leaflets_admin_controller_1.LeafletsAdminController)).toEqual([jwt_auth_guard_1.JwtAuthGuard, admin_guard_1.AdminGuard]);
        expect(Reflect.getMetadata(constants_2.PATH_METADATA, leaflets_admin_controller_1.LeafletsAdminController)).toBe('admin/leaflets');
    });
    it('non-admin → 403 (AdminGuard)', () => {
        const guard = new admin_guard_1.AdminGuard();
        expect(() => guard.canActivate(ctx('someone@example.com'))).toThrow(expect.objectContaining({ status: 403 }));
        expect(() => guard.canActivate(ctx(undefined))).toThrow(expect.objectContaining({ status: 403 }));
        expect(guard.canActivate(ctx('BOSS@example.com'))).toBe(true);
    });
    it('declares stats before :id so the static segment is not captured', () => {
        const proto = leaflets_admin_controller_1.LeafletsAdminController.prototype;
        const getRoutes = Object.getOwnPropertyNames(proto)
            .filter((k) => Reflect.getMetadata(constants_2.METHOD_METADATA, proto[k]) === common_1.RequestMethod.GET)
            .map((k) => Reflect.getMetadata(constants_2.PATH_METADATA, proto[k]));
        expect(getRoutes.indexOf('stats')).toBeGreaterThanOrEqual(0);
        expect(getRoutes.indexOf('stats')).toBeLessThan(getRoutes.indexOf(':id'));
    });
    it('upload passes the admin user id and the files', async () => {
        const files = [{ buffer: Buffer.from('x'), mimetype: 'image/png', size: 1 }];
        await expect(controller.upload(req(), files)).resolves.toEqual({ id: 'lf1' });
        expect(service.upload).toHaveBeenCalledWith('admin-1', files);
        await controller.upload(req(), undefined);
        expect(service.upload).toHaveBeenLastCalledWith('admin-1', []);
    });
    it('validates PATCH bodies with 400', async () => {
        await expect(controller.updateLeaflet('lf1', { validTo: '16.11.2026' })).rejects.toMatchObject({ status: 400 });
        await expect(controller.updateItem('lf1', 'it1', { promoPrice: -1 })).rejects.toMatchObject({ status: 400 });
        await expect(controller.updateItem('lf1', 'it1', { promoPrice: 'x' })).rejects.toMatchObject({ status: 400 });
        expect(service.updateLeaflet).not.toHaveBeenCalled();
        expect(service.updateItem).not.toHaveBeenCalled();
        await controller.updateLeaflet('lf1', { chain: 'Lidl', validFrom: '2026-11-10', validTo: null });
        expect(service.updateLeaflet).toHaveBeenCalledWith('lf1', { chain: 'Lidl', validFrom: '2026-11-10', validTo: null });
        await controller.updateItem('lf1', 'it1', { promoPrice: 3.99, regularPrice: null, condition: null });
        expect(service.updateItem).toHaveBeenCalledWith('lf1', 'it1', { promoPrice: 3.99, regularPrice: null, condition: null });
    });
    it('publish passes the admin user id; stats parses days', async () => {
        await controller.publish(req('admin-9'), 'lf1');
        expect(service.publish).toHaveBeenCalledWith('lf1', 'admin-9');
        await controller.stats('7');
        expect(service.stats).toHaveBeenCalledWith(7);
        await controller.stats(undefined);
        expect(service.stats).toHaveBeenLastCalledWith(30);
    });
});
//# sourceMappingURL=leaflets-admin.controller.spec.js.map