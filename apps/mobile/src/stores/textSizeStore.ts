import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { isTextSizeLevel, type TextSizeLevel } from '../theme/textScale';

const mmkv = new MMKV({ id: 'theme-storage' });

interface TextSizeState {
  level: TextSizeLevel;
  setLevel: (level: TextSizeLevel) => void;
}

/** Device-local on purpose: never synced to the server profile. */
export const useTextSizeStore = create<TextSizeState>((set) => {
  const stored = mmkv.getString('textSize');
  return {
    level: isTextSizeLevel(stored) ? stored : 'default',
    setLevel: (level) => {
      mmkv.set('textSize', level);
      set({ level });
    },
  };
});
