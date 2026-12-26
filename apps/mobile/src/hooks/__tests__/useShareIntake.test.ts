jest.mock('@/services/shareIntake', () => ({
  getInitialShare: jest.fn(),
  subscribeToShares: jest.fn(() => () => {}),
  purgeStaleSharedFiles: jest.fn(),
  deleteSharedFile: jest.fn(),
}));
// The hook module imports these for its navigation effect; ingestInitialShare
// needs none of them. Mocked so the real stores' import-time timers (e.g.
// exchangeRateStore's deferred dynamic import) cannot outlive the test run.
jest.mock('@/stores/accountStore', () => ({ useAccountStore: jest.fn() }));
jest.mock('@/stores/firstRunStore', () => ({ useFirstRunStore: jest.fn() }));
jest.mock('@/utils/alert', () => ({ showAlert: jest.fn(), showInAppDialog: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

import { getInitialShare } from '@/services/shareIntake';
import { ingestInitialShare, showShareChooser } from '@/hooks/useShareIntake';
import { showInAppDialog } from '@/utils/alert';
import { useShareIntakeStore } from '@/stores/shareIntakeStore';

beforeEach(() => useShareIntakeStore.getState().reset());

describe('ingestInitialShare', () => {
  it('empty initial share does not navigate', async () => {
    (getInitialShare as jest.Mock).mockResolvedValue(null);
    await ingestInitialShare();
    expect(useShareIntakeStore.getState().pendingNavigation).toBe(false);
  });

  it('queues files from the initial share', async () => {
    (getInitialShare as jest.Mock).mockResolvedValue({
      files: [{ uri: 'file:///c/a.jpg', mimeType: 'image/jpeg', name: 'a.jpg', size: 10 }],
      droppedCount: 1,
    });
    await ingestInitialShare();
    const s = useShareIntakeStore.getState();
    expect(s.queue.total).toBe(1);
    expect(s.lastDropped).toBe(1);
    expect(s.pendingNavigation).toBe(true);
  });
});

describe('showShareChooser', () => {
  // A viewer may only read a leaflet; an Android alert could not hold the editor's four choices.
  it.each([true, false])('puts Cancel first (canEdit=%s)', (canEdit) => {
    (showInAppDialog as jest.Mock).mockClear();
    showShareChooser(canEdit, () => {});
    const buttons = (showInAppDialog as jest.Mock).mock.calls[0][1] as { style?: string }[];
    expect(buttons[0].style).toBe('cancel');
    expect(buttons.filter((b) => b.style === 'cancel')).toHaveLength(1);
    expect(buttons).toHaveLength(canEdit ? 4 : 2);
  });
});

describe('showShareChooser — a single PDF', () => {
  it('offers Bank statement to an editor and hands the file to the import', () => {
    (showInAppDialog as jest.Mock).mockClear();
    useShareIntakeStore.getState().add([{ uri: 'file:///c/s.pdf', mimeType: 'application/pdf', name: 's.pdf', size: 1 }], 0);
    showShareChooser(true, () => {});
    const buttons = (showInAppDialog as jest.Mock).mock.calls[0][1] as { onPress: () => void }[];
    expect(buttons).toHaveLength(5);
    buttons[2].onPress();
    expect(useShareIntakeStore.getState().statement?.name).toBe('s.pdf');
    expect(useShareIntakeStore.getState().pendingNavigation).toBe(false);
  });
});
