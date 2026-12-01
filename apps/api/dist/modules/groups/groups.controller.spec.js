"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const throttler_1 = require("@nestjs/throttler");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const groups_controller_1 = require("./groups.controller");
const guards_1 = require("./guards");
describe('GroupsController throttling', () => {
    const proto = groups_controller_1.GroupsController.prototype;
    const guardsOf = (target) => Reflect.getMetadata('__guards__', target) ?? [];
    it.each(['join', 'linkGuest'])('%s has ThrottlerGuard applied alongside its @Throttle limit', (name) => {
        expect(guardsOf(proto[name])).toContain(throttler_1.ThrottlerGuard);
        expect(Reflect.getMetadata('THROTTLER:LIMITdefault', proto[name])).toBe(10);
        expect(Reflect.getMetadata('THROTTLER:TTLdefault', proto[name])).toBe(60000);
    });
    it('preview is throttled at 20/min with ThrottlerGuard applied, and declared before :groupId', () => {
        expect(guardsOf(proto.preview)).toContain(throttler_1.ThrottlerGuard);
        expect(Reflect.getMetadata('THROTTLER:LIMITdefault', proto.preview)).toBe(20);
        expect(Reflect.getMetadata('THROTTLER:TTLdefault', proto.preview)).toBe(60000);
        const names = Object.getOwnPropertyNames(proto);
        expect(names.indexOf('preview')).toBeLessThan(names.indexOf('detail'));
    });
    it('keeps JwtAuthGuard at class level, so it runs before the throttler', () => {
        expect(guardsOf(groups_controller_1.GroupsController)).toEqual([jwt_auth_guard_1.JwtAuthGuard]);
    });
    it('does not change the other routes (no class-level ThrottlerGuard)', () => {
        expect(guardsOf(groups_controller_1.GroupsController)).not.toContain(throttler_1.ThrottlerGuard);
        expect(guardsOf(proto.list)).not.toContain(throttler_1.ThrottlerGuard);
    });
    it('transferOwner: throttled, owner-only and active-only (ABA-650)', () => {
        expect(guardsOf(proto.transferOwner)).toEqual([throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard, guards_1.GroupActiveGuard]);
        expect(Reflect.getMetadata('THROTTLER:LIMITdefault', proto.transferOwner)).toBe(10);
    });
    it('resetClaim: throttled, owner-only and active-only (ABA-651)', () => {
        expect(guardsOf(proto.resetClaim)).toEqual([throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupOwnerGuard, guards_1.GroupActiveGuard]);
        expect(Reflect.getMetadata('THROTTLER:LIMITdefault', proto.resetClaim)).toBe(10);
        expect(Reflect.getMetadata('THROTTLER:TTLdefault', proto.resetClaim)).toBe(60000);
    });
    it.each(['setMyClaims', 'setClaims', 'closeClaims'])('%s: throttled, member + active guards, not owner-only (ABA-655)', (name) => {
        expect(guardsOf(proto[name])).toEqual([throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard]);
        expect(Reflect.getMetadata('THROTTLER:LIMITdefault', proto[name])).toBeGreaterThan(0);
    });
    it('expenseItems is member-only and works on an archived group (a read)', () => {
        expect(guardsOf(proto.expenseItems)).toEqual([guards_1.GroupMemberGuard]);
    });
    it('mergeMember: throttled, member + active guards, consent in the service, not owner-only (ABA-657)', () => {
        expect(guardsOf(proto.mergeMember)).toEqual([throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard]);
        expect(Reflect.getMetadata('THROTTLER:LIMITdefault', proto.mergeMember)).toBe(10);
        expect(Reflect.getMetadata('THROTTLER:TTLdefault', proto.mergeMember)).toBe(60000);
    });
    it('adopt: throttled, member and active guards, deliberately NOT owner-only (ABA-650)', () => {
        expect(guardsOf(proto.adopt)).toEqual([throttler_1.ThrottlerGuard, guards_1.GroupMemberGuard, guards_1.GroupActiveGuard]);
        expect(guardsOf(proto.adopt)).not.toContain(guards_1.GroupOwnerGuard);
    });
});
//# sourceMappingURL=groups.controller.spec.js.map