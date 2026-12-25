import { useVaultScreen } from '@/hooks/useVaultScreen';
import { ReceiptVaultMobile } from './ReceiptVaultMobile';
import { ReceiptVaultShell } from './ReceiptVaultShell';

/** Native: the phone layout. The `.web.tsx` sibling adds the desktop tables at >=1024. */
export function ReceiptVaultView() {
  const screen = useVaultScreen();
  return (
    <ReceiptVaultShell
      screen={screen}
      receipts={
        <ReceiptVaultMobile vault={screen.receipts} includeIncome={screen.includeIncome} onToggleIncome={screen.setIncludeIncome} />
      }
    />
  );
}
