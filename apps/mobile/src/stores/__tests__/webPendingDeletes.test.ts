/** A delete the server has not confirmed must survive the next pull on web, which has no SQLite. */
import { Platform } from 'react-native';
import { dropWebDelete, pendingWebDeletes, rememberWebDelete, settleWebDelete, webDeleteStates } from '../webPendingDeletes';
import { protectedRowIds } from '../pullProtection';

jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return {
    MMKV: class {
      getString(k: string) { return data.get(k); }
      set(k: string, v: string) { data.set(k, v); }
      delete(k: string) { data.delete(k); }
    },
  };
});

const realOS = Platform.OS;
beforeAll(() => { (Platform as { OS: string }).OS = 'web'; });
afterAll(() => { (Platform as { OS: string }).OS = realOS; });

it('keeps an unconfirmed delete per account and kind', () => {
  rememberWebDelete('expense', 'a1', 'e1');
  rememberWebDelete('expense', 'a1', 'e1');
  expect(pendingWebDeletes('expense', 'a1')).toEqual(['e1']);
  expect(pendingWebDeletes('expense', 'a2')).toEqual([]);
  expect(pendingWebDeletes('income', 'a1')).toEqual([]);
});

it('hides the row from a pull until confirmed, and from a list requested before the confirmation', () => {
  rememberWebDelete('expense', 'a3', 'e2');
  expect([...protectedRowIds(webDeleteStates('expense', 'a3'), [])]).toEqual(['e2']);

  const requestedAt = Date.now() - 5;
  settleWebDelete('expense', 'a3', 'e2');
  expect(webDeleteStates('expense', 'a3', requestedAt).map((r) => r.id)).toContain('e2');
  expect(webDeleteStates('expense', 'a3', Date.now() + 5)).toEqual([]);
});

it('shows the row again when the server refuses the delete for good', () => {
  rememberWebDelete('income', 'a4', 'i1');
  dropWebDelete('income', 'a4', 'i1');
  expect(webDeleteStates('income', 'a4', 0)).toEqual([]);
});

it('does nothing on native, where SQLite holds the delete', () => {
  (Platform as { OS: string }).OS = 'android';
  rememberWebDelete('expense', 'a5', 'e9');
  (Platform as { OS: string }).OS = 'web';
  expect(pendingWebDeletes('expense', 'a5')).toEqual([]);
});

it('survives a page reload: the ids are in storage, not only in memory', () => {
  rememberWebDelete('expense', 'a6', 'e6');
  const { MMKV } = jest.requireMock('react-native-mmkv');
  expect(new MMKV().getString('expense:a6')).toBe('["e6"]');
});
