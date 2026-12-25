import type { PaymentMethod } from '../entities/primitives';

export type WiseImportRowKind = 'expense' | 'income' | 'fx';

export interface WiseImportRow {
  idx: number;
  kind: WiseImportRowKind;
  date: string;
  amount: number;
  currencyCode: string;
  description: string;
  merchant?: string;
  externalRef: string;
  suggestedCategoryName?: string;
  alreadyImported: boolean;
  /**
   * Bank preview only: set on an `alreadyImported` expense row whose existing expense the commit can
   * tick as checked against the bank (not planned, not cash, not yet checked).
   */
  matchedExpenseId?: string;
  fxFromCurrency?: string;
  fxFromAmount?: number;
  fxToCurrency?: string;
  fxToAmount?: number;
  fxRate?: number;
  possibleMerge?: boolean;
  mergeCandidateIds?: string[];
  /** Expense rows only; read from the statement's transaction type, null/absent when unclear. */
  paymentMethod?: PaymentMethod | null;
  /** Short card label ("•8000"), only with paymentMethod 'card'. */
  paymentCard?: string | null;
  /**
   * Bank preview only: a row that is not spend or income of its own (a card bill payment, money
   * moved to savings). Unticked by default; the user may still import it.
   */
  skipReason?: ImportSkipReason;
  /** The account that already holds this line or usually gets this payee, when not the current one. */
  suggestedAccountId?: string;
  /** The category to use in each of `BankImportPreviewResponse.accounts`, by account id. */
  categorySuggestions?: Record<string, string>;
  /** Other accounts that already hold this line, so it must not be imported into them. */
  duplicateAccountIds?: string[];
  /** Commit only: the category to save the row with, in the account being committed to. */
  categoryId?: string;
}

export interface ImportTargetCategory {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  type: string;
  systemKey: string | null;
  nameCustomized: boolean;
}

/** An account the user may import into, with the categories its rows can take. */
export interface ImportTargetAccount {
  id: string;
  name: string;
  categories: ImportTargetCategory[];
}

export type ImportSkipReason = 'card_bill_payment' | 'savings_movement';

export interface WiseImportPreviewResponse {
  totalRows: number;
  importable: number;
  skipped: number;
  rows: WiseImportRow[];
}

export interface WiseImportCommitDto {
  rows: WiseImportRow[];
}

export interface WiseImportCommitResponse {
  createdExpenses: number;
  createdIncomes: number;
  createdExchanges: number;
  batchId: string;
}

// Bank Import — neutral type aliases reused by Wise + Polish parsers
export type ImportRowKind = WiseImportRowKind;
export type ImportRow = WiseImportRow;
export type ImportPreviewResponse = WiseImportPreviewResponse;

// Bank Import — new types
export interface BankParserDescriptor {
  id: 'mbank' | 'pko' | 'revolut' | 'ing' | 'millennium' | 'pekao' | 'erste' | 'alior' | 'universal' | 'ai' | 'monefy' | 'wallet' | 'moneymanager'
    | 'sparkasse' | 'volksbank' | 'dkb' | 'ing-de' | 'comdirect' | 'commerzbank' | 'n26'
    | 'privatbank' | 'monobank' | 'nubank' | 'ofx' | 'wise';
  displayName: string;
}

export type AmountColumnMapping = string | { debit: string; credit: string };

export interface ColumnMapping {
  date: string;
  amount: AmountColumnMapping;
  description: string;
  currency?: string;
  counterparty?: string;
}

export type BankImportPreviewStatus = 'parsed' | 'needs_mapping' | 'needs_picker' | 'needs_ai_consent';

export interface BalanceCheck {
  status: 'match' | 'mismatch';
  currencyCode: string;
  opening: number;
  closing: number;
  /** Signed sum of every parsed row, duplicates and own transfers included. */
  importedNet: number;
  expectedNet: number;
  /** expectedNet - importedNet; 0 on a match. */
  difference: number;
  causes: Array<'parse_errors' | 'duplicates_present'>;
}

export type ExtractionWarning = 'balance_mismatch' | 'no_balance' | 'pages_truncated';

/**
 * A previewed row that looks like one half of a transfer between two of the
 * user's own accounts, paired with an already-saved imported row in the other
 * account. A suggestion only: nothing is merged until the client sends it back
 * in `BankImportCommitDto.transferPairs`.
 */
export interface OwnTransferSuggestion {
  /** `ImportRow.idx` of the previewed row. */
  rowIdx: number;
  counterpart: {
    id: string;
    kind: 'expense' | 'income';
    accountId: string;
    accountName: string;
    date: string;
    description: string | null;
  };
  amount: number;
  currencyCode: string;
  /** `out`: the previewed row is the money leaving; `in`: it is the money arriving. */
  direction: 'out' | 'in';
  confidence: 'high' | 'medium';
  /** A phrase such as "przelew własny" / "own account" was found. Raises confidence only. */
  keywordMatch: boolean;
}

export interface OwnTransferPairDto {
  rowIdx: number;
  counterpartId: string;
}

export interface BankImportPreviewResponse {
  status: BankImportPreviewStatus;
  detectedBankId?: BankParserDescriptor['id'];
  totalRows?: number;
  importable?: number;
  skipped?: number;
  parseErrors?: number;
  rows?: ImportRow[];
  /** Where rows may go, the current account first. Absent for a viewer and for another app's export. */
  accounts?: ImportTargetAccount[];
  /** Own-account transfer candidates against already-saved rows; absent when there are none. */
  transferSuggestions?: OwnTransferSuggestion[];
  headers?: string[];
  sampleRows?: string[][];
  headerFingerprint?: string;
  supportedBanks?: BankParserDescriptor[];
  /** True when the mapping came from LLM inference rather than a parser or a saved mapping. */
  aiInferred?: boolean;
  /** The inferred mapping, echoed back so the client can display and edit it. */
  aiMapping?: ColumnMapping;
  /** The model's guess at the bank name — display only, never used for logic. */
  aiBankLabel?: string;
  /**
   * Set when the statement had no currency column and this currency was
   * assumed for every row (the user's own display currency). Unset when the
   * file carries a currency column and its values were used instead.
   */
  currencyAssumed?: string;
  /** Closing-balance tie-out, one per currency; absent when the file carries no balances. */
  balanceCheck?: BalanceCheck[];
  /** Set on the PDF extraction path when completeness could not be confirmed. */
  extractionWarning?: ExtractionWarning;
  /** Pages beyond AI_IMPORT_MAX_PDF_PAGES that were not read. */
  droppedPages?: number;
  /**
   * The parse context that produced this preview — the sniffed delimiter and
   * the amount/date format used, present on the two AI-success paths
   * (signature-dictionary hit and fresh inference) alongside `aiMapping` so a
   * client can re-open its manual mapper (e.g. the "Wrong? Tap to fix" chip
   * row) without losing what was already inferred. Absent on the non-AI
   * `parsed` response, which never changed shape.
   */
  delimiter?: string;
  amountFormat?: 'polish' | 'standard';
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}

export interface BankImportCommitDto {
  rows: ImportRow[];
  /** Same value in every commit of one statement split between accounts; undo then takes them all. */
  importGroupId?: string;
  /** Pairs the user accepted. Re-validated server-side; an invalid one imports as a normal row. */
  transferPairs?: OwnTransferPairDto[];
  /** Tick the imported expenses and `confirmedExpenseIds` as checked. Absent = leave unticked. */
  markCleared?: boolean;
  /** `matchedExpenseId`s from the preview: existing entries the statement confirms. */
  confirmedExpenseIds?: string[];
  saveMapping?: { name: string };
  bankId?: BankParserDescriptor['id'];
  headerFingerprint?: string;
  mapping?: ColumnMapping;
  delimiter?: string;
  encoding?: string;
  amountFormat?: 'polish' | 'standard';
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}

export interface BankImportCommitResponse {
  createdExpenses: number;
  createdIncomes: number;
  createdExchanges: number;
  /** Own-account transfers created from accepted pairs (instead of an expense plus an income). */
  createdTransfers?: number;
  /** Accepted pairs the server refused; their rows were imported as usual. */
  skippedTransferPairs?: number;
  skippedDuplicates: number;
  parseErrors: number;
  savedMappingId?: string;
  /** Existing expenses ticked as checked because the statement confirmed them. */
  checkedExpenses?: number;
  /** Absent when nothing was inserted (a commit that only confirmed existing entries). */
  batchId?: string;
}

export interface CsvImportMapping {
  id: string;
  accountId: string;
  name: string;
  headerFingerprint: string;
  bankId: string | null;
  mapping: ColumnMapping;
  delimiter: string;
  encoding: string;
  amountFormat: 'polish' | 'standard';
  dateFormat: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
  createdAt: string;
  updatedAt: string;
}

export interface CreateCsvImportMappingDto {
  name: string;
  headerFingerprint: string;
  bankId?: string;
  mapping: ColumnMapping;
  delimiter?: string;
  encoding?: string;
  amountFormat?: 'polish' | 'standard';
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}

export interface ImportBatchDto {
  id: string;
  source: string;
  importedAt: string;
  rowCount: number;
  status: 'committed' | 'rolled_back';
  canRollback: boolean;
  /** Other accounts the same statement went to; undoing this batch undoes them too. */
  linkedAccountNames?: string[];
}

export interface ImportBatchListResponse {
  batches: ImportBatchDto[];
}

export interface RollbackImportBatchResponse {
  rolledBack: number;
}

// ── Import report (ABA-643) ──────────────────────────────────
// What a just-committed import says about the user's money, shown right after the import
// (the first-run "upload 3 months" path). Server returns facts in the caller's display currency;
// the client narrates them and turns suggestions into budgets/subscriptions on a tap.

export interface ImportReportCategory {
  categoryId: string | null;
  name: string;
  color: string | null;
  amount: number;          // in baseCurrency
  percentage: number;      // share of the batch's spend
}

export interface ImportReportMerchant {
  name: string;
  visits: number;
  amount: number;          // in baseCurrency
}

export interface ImportReportSubscription {
  name: string;            // the payee as it appears on the statement
  amount: number;          // in the charge's own currency — a subscription is tracked in it
  currencyCode: string;
  billingCycle: 'monthly' | 'weekly';
  charges: number;
  lastDate: string;        // 'YYYY-MM-DD'
  nextRenewalDate: string; // 'YYYY-MM-DD', lastDate + one cycle
  categoryId: string | null;
}

export interface ImportReportDuplicate {
  payee: string;
  amount: number;          // in the charge's own currency
  currencyCode: string;
  date: string;            // 'YYYY-MM-DD' of the first of the pair
  expenseIds: [string, string];
}

export interface ImportReportBudgetSuggestion {
  categoryId: string;
  name: string;
  monthlyAmount: number;   // rounded-up monthly average, in baseCurrency
}

export interface ImportReportResponse {
  batchId: string;
  baseCurrency: string;
  fxApproximate: boolean;
  hasEnoughData: boolean;  // false below the threshold → the client skips the report
  periodStart: string | null; // 'YYYY-MM-DD'
  periodEnd: string | null;
  monthsCovered: number;
  expenseCount: number;
  totalSpent: number;
  totalIncome: number;
  monthlyAverageSpend: number;
  categories: ImportReportCategory[];
  topMerchants: ImportReportMerchant[];
  subscriptions: ImportReportSubscription[];   // not already tracked
  duplicates: ImportReportDuplicate[];
  budgetSuggestions: ImportReportBudgetSuggestion[]; // categories without an active budget
}
