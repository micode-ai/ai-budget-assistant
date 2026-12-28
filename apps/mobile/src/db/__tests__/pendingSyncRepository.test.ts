const mockExecuteSql = jest.fn();
jest.mock('../client', () => ({ executeSql: (...args: unknown[]) => mockExecuteSql(...args) }));

import { loadPendingRows, PENDING_SYNC_TABLES } from '../pendingSyncRepository';

describe('loadPendingRows', () => {
  beforeEach(() => mockExecuteSql.mockReset());

  it('never counts soft-deleted rows (sync never uploads or re-marks them)', async () => {
    mockExecuteSql.mockResolvedValue([]);
    await loadPendingRows();
    // One query per table, then one per queue: child costs, tags and projects.
    expect(mockExecuteSql).toHaveBeenCalledTimes(PENDING_SYNC_TABLES.length + 2);
    for (const [sql] of mockExecuteSql.mock.calls.slice(0, PENDING_SYNC_TABLES.length)) {
      expect(sql).toMatch(/is_deleted = 0/);
      expect(sql).toMatch(/sync_status IN \('pending', 'error'\)/);
    }
  });

  it('maps rows per table and status', async () => {
    mockExecuteSql.mockResolvedValueOnce([{ status: 'error', n: 2, oldest: 5 }]).mockResolvedValue([]);
    expect(await loadPendingRows()).toEqual([
      { entity: 'expenses', status: 'error', count: 2, oldestUpdatedAt: 5 },
    ]);
  });

  it('ABA-994: counts queued child-cost changes still in good standing, rejected ones as error', async () => {
    mockExecuteSql.mockImplementation(async (sql: string) =>
      sql.includes("'expense_child'")
        ? [
            { status: 'pending', n: 3, oldest: 100 },
            { status: 'error', n: 1, oldest: 50 },
          ]
        : [],
    );
    expect(await loadPendingRows()).toEqual([
      { entity: 'child_costs', status: 'pending', count: 3, oldestUpdatedAt: 100 },
      { entity: 'child_costs', status: 'error', count: 1, oldestUpdatedAt: 50 },
    ]);
    const [sql, params] = mockExecuteSql.mock.calls[PENDING_SYNC_TABLES.length];
    expect(sql).toMatch(/entity_type IN \('child', 'expense_child', 'expense_item_child'\)/);
    expect(sql).toMatch(/COALESCE\(attempts, 0\) < \?/);
    expect(params).toEqual([10]);
  });
});
