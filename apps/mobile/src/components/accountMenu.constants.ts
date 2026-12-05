/**
 * The account menu's Wallet row (`AccountSwitcher`): since the tools left Settings, this row is the
 * wallet's only permanent door, shown for every role and account type. Its label is the wallet
 * screen's own title, so the menu and the screen header name it the same in every language.
 * Pinned by `src/components/__tests__/permanentDoors.test.ts`.
 */
export const ACCOUNT_MENU_WALLET_ROW = {
  route: '/wallet',
  labelKey: 'wallet.title',
} as const;
