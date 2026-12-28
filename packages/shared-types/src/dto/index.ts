export * from './auth';
export * from './two-factor';
export * from './password';
export * from './expense';
export * from './income';
export * from './budget';
export * from './category';
export * from './tag';
export * from './project';
export * from './account';
export * from './sync';
export * from './ai';
export * from './analytics';
export * from './goal';
export * from './fat-finder';
export * from './story';
export * from './gamification';
export * from './investment';
export * from './encryption';
export * from './report';
export * from './debt';
export * from './admin';
export * from './admin-metrics';
export * from './telegram';
export * from './referral';
export * from './app-version';
export * from './import';
export * from './notification';
export * from './voice-digest';
export * from './subscription';
export * from './wallet';
export * from './insights';
export * from './real-salary';
export * from './purchase-request';
export * from './family-feed';
export * from './price-history';
export * from './shopping-list';
export * from './community-price';
export * from './receipt-check';
export * from './receipt-split';
export * from './user';
export * from './telemetry';
export * from './group';
export * from './leaflet';
export * from './child';
export * from './all-accounts';
export * from './support';
export * from './close-out';
export * from './hints';

// ---- Turn a recorded expense/income into a transfer ----
export type ConvertRowKind = 'expense' | 'income';
export type ConvertBlocker =
  | 'planned' | 'debt' | 'split' | 'group' | 'recurring'
  | 'encrypted' | 'private' | 'linked' | 'amount';
export type ConvertLoss = 'receipt' | 'documents' | 'items' | 'tags' | 'project';

export interface ConvertCandidate {
  id: string;
  kind: ConvertRowKind;
  date: string;
  amount: number;
  currencyCode: string;
  description: string | null;
  losses: ConvertLoss[];
}

export interface ConvertToTransferPreview {
  blocker: ConvertBlocker | null;
  losses: ConvertLoss[];
  direction: 'out' | 'in';
  amount: number;
  currencyCode: string;
  date: string;
  candidates: ConvertCandidate[];
}

export interface ConvertToTransferDto {
  localId: string;
  kind: ConvertRowKind;
  rowId: string;
  otherAccountId: string;
  otherCurrency?: string;
  otherAmount?: number;
  counterpartId?: string;
}
