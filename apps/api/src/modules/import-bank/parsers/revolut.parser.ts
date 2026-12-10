import * as Papa from 'papaparse';
import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
import { suggestCategoryFromMerchantPL } from '../merchants/merchants-pl';
import { paymentFieldsFor } from '../utils/payment-fields';

/**
 * Revolut CSV export ("Statements → CSV" in the Revolut app).
 * Format: comma-delimited UTF-8, headers on row 0, no preamble.
 * Columns: Type, Product, Started Date, Completed Date, Description,
 *          Amount, Fee, Currency, State, Balance.
 * Amount is signed (negative = debit/expense) and PRE-fee; the running Balance
 * is after Amount AND Fee (balance_after = balance_before + Amount - Fee).
 * Imported rows use Amount only, so fees are reported separately in balances.
 * Exchange rows (Type=EXCHANGE) appear as paired debit+credit rows with the
 * same Started Date and opposite signs in different currencies — the shared
 * pairFxRows() utility converts them to kind='fx' ImportRows.
 */
export class RevolutParser implements BankParser {
  id = 'revolut' as const;
  displayName = 'Revolut';

  detect(headers: string[]): boolean {
    const lower = new Set(headers.map((h) => h.toLowerCase().trim()));
    return (
      lower.has('started date') &&
      lower.has('completed date') &&
      lower.has('balance')
    );
  }

  parse(text: string, _opts?: ParserOptions): ParserResult {
    const result = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      delimiter: ',',
    });

    const headers = result.meta.fields ?? [];
    const rows = result.data
      .map((r, i) => this.toRow(r, i))
      .filter((r): r is NonNullable<ReturnType<typeof this.toRow>> => r != null);

    return { rows, detectedHeaders: headers, balances: this.extractBalances(result.data) };
  }

  /**
   * Revolut lists rows chronologically with the running balance AFTER each
   * completed row (Amount and Fee applied), per currency.
   * opening = first balance - first amount + first fee; closing = last balance;
   * fees = total fees in that currency, so a consumer can compare
   * closing - opening + fees with the net of the imported (pre-fee) amounts.
   * A currency is emitted only if EVERY completed row of it has a parsable
   * balance, otherwise the opening/closing would be wrong.
   */
  private extractBalances(data: Record<string, string>[]) {
    const byCur = new Map<
      string,
      { opening: number; closing: number; fees: number; valid: boolean; first: boolean }
    >();
    for (const r of data) {
      if ((r['State'] ?? '').trim().toUpperCase() !== 'COMPLETED') continue;
      const cur = ((r['Currency'] ?? 'PLN').trim() || 'PLN').toUpperCase();
      const amount = parseFloat((r['Amount'] ?? '').trim());
      const bal = parseFloat((r['Balance'] ?? '').trim());
      const feeRaw = (r['Fee'] ?? '').trim();
      const fee = feeRaw === '' ? 0 : parseFloat(feeRaw);
      let e = byCur.get(cur);
      if (!e) {
        e = { opening: 0, closing: 0, fees: 0, valid: true, first: true };
        byCur.set(cur, e);
      }
      if (!Number.isFinite(amount) || !Number.isFinite(bal) || !Number.isFinite(fee)) {
        e.valid = false;
        continue;
      }
      if (e.first) {
        e.opening = Math.round((bal - amount + fee) * 100) / 100;
        e.first = false;
      }
      e.closing = bal;
      e.fees = Math.round((e.fees + fee) * 100) / 100;
    }
    return [...byCur.entries()]
      .filter(([, v]) => v.valid && !v.first)
      .map(([currencyCode, v]) => ({
        currencyCode,
        opening: v.opening,
        closing: v.closing,
        fees: v.fees,
      }));
  }

  private toRow(r: Record<string, string>, idx: number) {
    const state = (r['State'] ?? '').trim().toUpperCase();
    if (state !== 'COMPLETED') return null;

    const dateRaw = (r['Started Date'] ?? '').trim();
    const date = this.parseDate(dateRaw);
    if (!date) return null;

    const amountRaw = (r['Amount'] ?? '').trim();
    const amount = parseFloat(amountRaw);
    if (!Number.isFinite(amount)) return null;

    const currencyCode = (r['Currency'] ?? 'PLN').trim().toUpperCase();
    const description = (r['Description'] ?? '').trim();
    const merchant = description || undefined;

    const kind: 'expense' | 'income' = amount < 0 ? 'expense' : 'income';

    return {
      idx,
      kind,
      date,
      amount: Math.abs(amount),
      currencyCode,
      description,
      merchant,
      suggestedCategoryName: suggestCategoryFromMerchantPL(description),
      // The Type column (CARD_PAYMENT, TRANSFER, ATM, ...), never the description.
      ...paymentFieldsFor(kind, r['Type']),
    };
  }

  /** Parse Revolut date: 'YYYY-MM-DD HH:MM:SS' or 'YYYY-MM-DD' → 'YYYY-MM-DD'. */
  private parseDate(raw: string): string | null {
    const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : null;
  }
}
