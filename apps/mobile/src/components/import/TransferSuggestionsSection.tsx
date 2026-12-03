import React from 'react';
import { TransferSuggestionsView, type TransferSuggestionsProps } from './TransferSuggestionsView';

/**
 * Native. The phone layout and nothing else. The web counterpart is
 * `TransferSuggestionsSection.web.tsx`; this file must never import from `desktop/`.
 */
export function TransferSuggestionsSection(props: TransferSuggestionsProps) {
  return <TransferSuggestionsView {...props} />;
}
