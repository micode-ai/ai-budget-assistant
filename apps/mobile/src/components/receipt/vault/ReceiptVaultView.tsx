import { useReceiptVault } from '@/hooks/useReceiptVault';
import { ReceiptVaultMobile } from './ReceiptVaultMobile';

/** Native: the phone grid. The `.web.tsx` sibling adds the desktop table at >=1024. */
export function ReceiptVaultView() {
  const vault = useReceiptVault();
  return <ReceiptVaultMobile vault={vault} />;
}
