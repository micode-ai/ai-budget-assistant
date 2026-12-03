import React from 'react';
import { useIsDesktopWeb } from '../webLayout.constants';
import { TransferSuggestionsView, type TransferSuggestionsProps } from './TransferSuggestionsView';
import { TransferSuggestionsDesktop } from './desktop/TransferSuggestionsDesktop';

/** Decides on width alone (see `ImportReportScreen.web.tsx`). */
export function TransferSuggestionsSection(props: TransferSuggestionsProps) {
  return useIsDesktopWeb() ? <TransferSuggestionsDesktop {...props} /> : <TransferSuggestionsView {...props} />;
}
