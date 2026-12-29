const mockAttribute = jest.fn();
const mockWait = jest.fn();
jest.mock('@/features/children/attributeNewExpense', () => ({
  attributeNewExpense: (...a: unknown[]) => mockAttribute(...a),
}));
jest.mock('../waitForServerCreate', () => ({ waitForServerCreate: (...a: unknown[]) => mockWait(...a) }));

import { attachNewExpenseLinks } from '../attachNewExpenseLinks';

const date = new Date(2026, 11, 28);
const base = { expenseId: 'e1', date, childIds: [] as string[], childrenLabel: 'For', childrenFailed: 'no', drafts: [] };

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockAttribute.mockResolvedValue(undefined);
});

it('does not wait for the server when there is nothing online to save', async () => {
  await expect(attachNewExpenseLinks({ ...base, childIds: ['c1'] })).resolves.toEqual({ failed: [], offers: [] });
  expect(mockAttribute).toHaveBeenCalledWith('e1', ['c1']);
  expect(mockWait).not.toHaveBeenCalled();
});

it('hands every draft the server id, and keeps going after one fails', async () => {
  mockWait.mockResolvedValue('s1');
  const offer = jest.fn();
  const car = jest.fn().mockResolvedValue({ ok: false, message: 'refused' });
  const pet = jest.fn().mockResolvedValue({ ok: true, after: offer });
  const r = await attachNewExpenseLinks({ ...base, drafts: [{ name: 'Car', save: car }, { name: 'Pet', save: pet }] });
  expect(car).toHaveBeenCalledWith({ serverId: 's1', date });
  expect(pet).toHaveBeenCalledWith({ serverId: 's1', date });
  expect(r).toEqual({ failed: ['Car: refused'], offers: [offer] });
});

it('names the children too when their attribution fails', async () => {
  mockAttribute.mockRejectedValue(new Error('x'));
  const r = await attachNewExpenseLinks({ ...base, childIds: ['c1'] });
  expect(r.failed).toEqual(['For: no']);
});
