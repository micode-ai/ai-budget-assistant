import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { useReceiptVault } from '@/hooks/useReceiptVault';
import { ReceiptVaultMobile } from './ReceiptVaultMobile';
import { ReceiptVaultDesktop } from './ReceiptVaultDesktop';

/** The hook runs here, above the width switch, so a resize across 1024 keeps filters and rows. */
export function ReceiptVaultView() {
  const vault = useReceiptVault();
  return useIsDesktopWeb() ? <ReceiptVaultDesktop vault={vault} /> : <ReceiptVaultMobile vault={vault} />;
}
