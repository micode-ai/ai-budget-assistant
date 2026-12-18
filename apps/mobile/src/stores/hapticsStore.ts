import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';

const mmkv = new MMKV({ id: 'theme-storage' });

interface HapticsState {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

/** Device-local on purpose: never synced to the server profile. Default on. */
export const useHapticsStore = create<HapticsState>((set) => {
  const stored = mmkv.getBoolean('hapticsEnabled');
  return {
    enabled: stored === undefined ? true : stored,
    setEnabled: (enabled) => {
      mmkv.set('hapticsEnabled', enabled);
      set({ enabled });
    },
  };
});
