import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { useVaultScreen } from '@/hooks/useVaultScreen';
import { ReceiptVaultMobile } from './ReceiptVaultMobile';
import { ReceiptVaultDesktop } from './ReceiptVaultDesktop';
import { ReceiptVaultShell } from './ReceiptVaultShell';

/** The hook runs here, above the width switch, so a resize across 1024 keeps filters and rows. */
export function ReceiptVaultView() {
  const screen = useVaultScreen();
  const desktop = useIsDesktopWeb();
  const Receipts = desktop ? ReceiptVaultDesktop : ReceiptVaultMobile;
  return (
    <ReceiptVaultShell
      screen={screen}
      desktop={desktop}
      receipts={
        <Receipts vault={screen.receipts} includeIncome={screen.includeIncome} onToggleIncome={screen.setIncludeIncome} />
      }
    />
  );
}
