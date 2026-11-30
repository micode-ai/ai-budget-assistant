import type { StyleProp, ViewStyle } from 'react-native';
import { ReceiptThumb } from './ReceiptThumb';

/**
 * Native: a PDF cannot be rendered inline, so the preview is the document tile; the expense
 * screen's receipt section opens the file in the system viewer. The web sibling embeds it.
 */
export function ReceiptPdfPreview({ expenseId, style }: { expenseId: string; style?: StyleProp<ViewStyle> }) {
  return <ReceiptThumb expenseId={expenseId} isPdf style={style} />;
}
