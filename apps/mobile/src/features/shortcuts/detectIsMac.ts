import { Platform } from 'react-native';

/** True on a Mac/iOS browser, where `mod` reads as ⌘ rather than Ctrl. Display only. */
export function detectIsMac(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  return /Mac|iPod|iPhone|iPad/.test(navigator.platform ?? '');
}
