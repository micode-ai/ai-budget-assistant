jest.mock('@/services/shareIntake', () => ({ deleteSharedFile: jest.fn() }));

import { deleteSharedFile } from '@/services/shareIntake';
import { useShareIntakeStore } from '@/stores/shareIntakeStore';

const file = (name: string, mimeType = 'application/octet-stream') => ({
  uri: `file:///c/${name}`, mimeType, name, size: 10,
});
const state = () => useShareIntakeStore.getState();

beforeEach(() => {
  state().reset();
  state().clearDropped();
  jest.clearAllMocks();
});

describe('shared bank statements', () => {
  it('a lone statement waits for the import hub, outside the receipt queue', () => {
    state().add([file('march.CSV')], 0);
    expect(state().statement?.name).toBe('march.CSV');
    expect(state().statementPending).toBe(true);
    expect(state().pendingNavigation).toBe(false);
    expect(state().queue.total).toBe(0);
  });

  it('keeps the first of several and deletes the rest', () => {
    state().add([file('a.csv'), file('b.ofx')], 0);
    expect(state().statement?.name).toBe('a.csv');
    expect(state().lastDropped).toBe(1);
    expect(deleteSharedFile).toHaveBeenCalledWith('file:///c/b.ofx');
  });

  it('skips a statement shared together with other files', () => {
    state().add([file('a.csv'), file('r.jpg', 'image/jpeg')], 0);
    expect(state().statement).toBeNull();
    expect(state().queue.total).toBe(1);
    expect(state().lastDropped).toBe(1);
  });

  it('a newer statement replaces an untaken one and deletes its copy', () => {
    state().add([file('a.csv')], 0);
    state().add([file('b.xlsx')], 0);
    expect(state().statement?.name).toBe('b.xlsx');
    expect(deleteSharedFile).toHaveBeenCalledWith('file:///c/a.csv');
  });

  it('is taken once, without deleting the copy the import still reads', () => {
    state().add([file('a.csv')], 0);
    expect(state().takeStatement()?.name).toBe('a.csv');
    expect(state().takeStatement()).toBeNull();
    expect(deleteSharedFile).not.toHaveBeenCalled();
  });

  it('hands a single queued PDF to the import', () => {
    state().add([file('s.pdf', 'application/pdf')], 0);
    expect(state().handOffToStatement()).toBe(true);
    expect(state().statement?.name).toBe('s.pdf');
    expect(state().queue.total).toBe(0);
  });

  it('refuses a queue that is not exactly one PDF', () => {
    state().add([file('s.pdf', 'application/pdf'), file('r.jpg', 'image/jpeg')], 0);
    expect(state().handOffToStatement()).toBe(false);
    expect(state().queue.total).toBe(2);
  });
});
