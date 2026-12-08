import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';

const mmkv = new MMKV({ id: 'unusual-amount-settings' });
const KEY = 'confirmEnabled';

interface State {
  /** Default ON; only an explicit OFF is stored. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

export const useUnusualAmountSettingsStore = create<State>((set) => ({
  enabled: mmkv.getString(KEY) !== 'false',
  setEnabled: (enabled) => {
    mmkv.set(KEY, String(enabled));
    set({ enabled });
  },
}));
