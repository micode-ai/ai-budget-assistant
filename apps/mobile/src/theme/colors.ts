export interface ThemeColors {
  // Brand
  primary: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  accent: string;

  // Semantic
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  danger: string;
  dangerLight: string;
  info: string;

  // Surfaces
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSecondary: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  onSemantic: string;
  textLink: string;
  textDisabled: string;

  // Borders
  border: string;
  borderLight: string;
  divider: string;

  // Overlays
  overlay: string;
  scrim: string;

  // Status / Progress
  progressTrack: string;
  tabBarActive: string;
  tabBarInactive: string;

  // Chat
  messageBubbleUser: string;
  messageBubbleAI: string;
  messageBubbleUserText: string;
  messageBubbleAIText: string;
}

export const lightColors: ThemeColors = {
  // Brand
  // Deepened from the brand #E37F2B so white text on it passes WCAG AA
  // (2.86:1 -> 5.29:1) and it still reads >= 4.5:1 as text on every light
  // surface, primaryLight included. Pinned by __tests__/contrast.test.ts.
  primary: '#A8550F',
  primaryLight: '#FDF0E4',
  primaryDark: '#8A4409',
  secondary: '#F5A623',
  accent: '#FFBA60',

  // Semantic
  // Semantic colours double as TEXT (amounts, statuses): each passes 4.5:1
  // on surface and on its own *Light tint, and onSemantic white passes on it.
  success: '#2E7D32',
  successLight: '#E8F5E9',
  warning: '#B45309',
  warningLight: '#FFF3DC',
  danger: '#C62828',
  dangerLight: '#FFE5E5',
  info: '#0E7490',

  // Surfaces
  background: '#F8FAFB',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSecondary: '#F2F4F7',

  // Text
  textPrimary: '#1A1D26',
  textSecondary: '#5E6272',
  textTertiary: '#656C7A',
  textInverse: '#FFFFFF',
  onSemantic: '#FFFFFF',
  textLink: '#A8550F',
  textDisabled: '#C5C9D6',

  // Borders
  border: '#E2E5EB',
  borderLight: '#EEF0F4',
  divider: '#F0F1F4',

  // Overlays
  overlay: 'rgba(0, 0, 0, 0.5)',
  scrim: 'rgba(0, 0, 0, 0.3)',

  // Status / Progress
  progressTrack: '#E2E5EB',
  tabBarActive: '#A8550F',
  tabBarInactive: '#656C7A',

  // Chat
  messageBubbleUser: '#A8550F',
  messageBubbleAI: '#FFFFFF',
  messageBubbleUserText: '#FFFFFF',
  messageBubbleAIText: '#1A1D26',
};

export const darkColors: ThemeColors = {
  // Brand
  primary: '#E37F2B',
  primaryLight: '#3D2A10',
  primaryDark: '#FFBA60',
  secondary: '#F5A623',
  accent: '#FFBA60',

  // Semantic
  success: '#4CAF50',
  successLight: '#103B20',
  warning: '#F5A623',
  warningLight: '#3D2E0A',
  danger: '#FF6B6B',
  dangerLight: '#3D1A1A',
  info: '#45B7D1',

  // Surfaces
  background: '#000000',
  surface: '#1A1A1A',
  surfaceElevated: '#252525',
  surfaceSecondary: '#1E1E1E',

  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0A0',
  textTertiary: '#8E8E8A',
  // The dark theme keeps the bright brand orange, because it must also read
  // as text on the dark surfaces; no single orange carries both white text
  // and >= 4.5:1 on #1A1A1A, so the ink on it is dark (5.9:1) instead.
  textInverse: '#1A1D26',
  // The dark theme's semantic colours stay bright so they read as text on the
  // dark surfaces (>= 5.5:1); white on them is only 2.0-2.8:1, so the ink on a
  // success/danger/warning/info FILL is dark here (6.1-8.3:1). ABA-896.
  onSemantic: '#1A1D26',
  textLink: '#E37F2B',
  textDisabled: '#4A4A4A',

  // Borders
  border: '#333333',
  borderLight: '#2A2A2A',
  divider: '#222222',

  // Overlays
  overlay: 'rgba(0, 0, 0, 0.7)',
  scrim: 'rgba(0, 0, 0, 0.5)',

  // Status / Progress
  progressTrack: '#333333',
  tabBarActive: '#E37F2B',
  tabBarInactive: '#8E8E8A',

  // Chat
  messageBubbleUser: '#E37F2B',
  messageBubbleAI: '#1A1A1A',
  messageBubbleUserText: '#1A1D26',
  messageBubbleAIText: '#FFFFFF',
};
