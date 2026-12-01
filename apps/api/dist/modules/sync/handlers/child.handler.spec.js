"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const child_handler_1 = require("./child.handler");
function makeChildTable() {
    const rows = [];
    let seq = 0;
    const p2002 = () => Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    const matches = (row, where) => Object.entries(where).every(([k, v]) => {
        if (k === 'OR')
            return v.some((w) => matches(row, w));
        return row[k] === v;
    });
    const checkUnique = (row, self) => {
        if (rows.some((r) => r !== self && r.accountId === row.accountId && r.name === row.name))
            throw p2002();
        if (row.clientId && rows.some((r) => r !== self && r.accountId === row.accountId && r.clientId === row.clientId))
            throw p2002();
    };
    const table = {
        rows,
        findFirst: jest.fn(async ({ where }) => rows.find((r) => matches(r, where)) ?? null),
        create: jest.fn(async ({ data }) => {
            const row = { id: `srv-${++seq}`, clientId: null, color: null, archivedAt: null, isDeleted: false, syncVersion: 0, ...data };
            checkUnique(row);
            rows.push(row);
            return row;
        }),
        update: jest.fn(async ({ where, data }) => {
            const row = rows.find((r) => r.id === where.id);
            if (!row)
                throw new Error('not found');
            const next = { ...row };
            for (const [k, v] of Object.entries(data)) {
                if (v === undefined)
                    continue;
                next[k] = v && typeof v === 'object' && 'increment' in v ? row[k] + v.increment : v;
            }
            checkUnique(next, row);
            Object.assign(row, next);
            return row;
        }),
        updateMany: jest.fn(async ({ where, data }) => {
            const hit = rows.filter((r) => matches(r, where));
            for (const r of hit) {
                for (const [k, v] of Object.entries(data)) {
                    r[k] = v && typeof v === 'object' && 'increment' in v ? r[k] + v.increment : v;
                }
            }
            return { count: hit.length };
        }),
    };
    return table;
}
function makeCtx(child) {
    return {
        prisma: { child },
        expensesService: {},
        incomesService: {},
        logger: new common_1.Logger('test'),
    };
}
const create = (over = {}) => ({
    entityType: 'child',
    entityId: 'local-a',
    operation: 'create',
    clientVersion: 0,
    accountId: 'acc-1',
    payload: { name: 'Ala', color: '#ff0000', clientId: 'local-a' },
    ...over,
});
describe('processChildChange', () => {
    it('child create twice with same clientId → one row', async () => {
        const child = makeChildTable();
        const ctx = makeCtx(child);
        const r1 = await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', create());
        const r2 = await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', create());
        expect(child.rows).toHaveLength(1);
        expect(r1).toMatchObject({ status: 'success', serverId: 'srv-1' });
        expect(r2).toMatchObject({ status: 'success', serverId: 'srv-1' });
        expect(child.rows[0]).toMatchObject({ accountId: 'acc-1', name: 'Ala', clientId: 'local-a' });
    });
    it('a create for an existing name adopts the clientId only when the row has none', async () => {
        const child = makeChildTable();
        child.rows.push({ id: 'web-1', accountId: 'acc-1', name: 'Ala', clientId: null, isDeleted: false, syncVersion: 0 });
        const ctx = makeCtx(child);
        const r = await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', create());
        expect(r).toMatchObject({ status: 'success', serverId: 'web-1' });
        expect(child.rows).toHaveLength(1);
        expect(child.rows[0].clientId).toBe('local-a');
        const r2 = await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', create({ entityId: 'local-b', payload: { name: 'Ala', clientId: 'local-b' } }));
        expect(r2).toMatchObject({ status: 'success', serverId: 'web-1' });
        expect(child.rows[0].clientId).toBe('local-a');
    });
    it('stores an encrypted child without its plaintext name and stays idempotent on clientId', async () => {
        const child = makeChildTable();
        const ctx = makeCtx(child);
        const enc = create({ payload: { name: null, clientId: 'local-a' }, encryptedPayload: 'cipher', encryptionKeyVersion: 2 });
        await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', enc);
        await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', enc);
        expect(child.rows).toHaveLength(1);
        expect(child.rows[0]).toMatchObject({ encryptedPayload: 'cipher', encryptionKeyVersion: 2, clientId: 'local-a' });
        expect(child.rows[0].name).not.toBe('Ala');
        expect(typeof child.rows[0].name).toBe('string');
    });
    it('update resolves by id OR clientId, scoped to the account, and archives', async () => {
        const child = makeChildTable();
        const ctx = makeCtx(child);
        await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', create());
        const r = await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', {
            ...create(), operation: 'update', payload: { name: 'Ala', archivedAt: '2026-11-01T00:00:00.000Z' },
        });
        expect(r).toMatchObject({ status: 'success', serverVersion: 1 });
        expect(child.rows[0].archivedAt).toEqual(new Date('2026-11-01T00:00:00.000Z'));
        const other = await (0, child_handler_1.processChildChange)(ctx, 'acc-2', 'user-1', { ...create(), operation: 'update' });
        expect(other).toMatchObject({ status: 'error' });
    });
    it('delete is a soft delete scoped to the account', async () => {
        const child = makeChildTable();
        const ctx = makeCtx(child);
        await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', create());
        await (0, child_handler_1.processChildChange)(ctx, 'acc-2', 'user-1', { ...create(), operation: 'delete' });
        expect(child.rows[0].isDeleted).toBe(false);
        const r = await (0, child_handler_1.processChildChange)(ctx, 'acc-1', 'user-1', { ...create(), operation: 'delete' });
        expect(r).toMatchObject({ status: 'success' });
        expect(child.rows).toHaveLength(1);
        expect(child.rows[0].isDeleted).toBe(true);
    });
});
//# sourceMappingURL=child.handler.spec.js.map