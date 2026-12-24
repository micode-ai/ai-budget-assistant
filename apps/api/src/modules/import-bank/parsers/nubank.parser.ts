import * as Papa from 'papaparse';
import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
import { parsePolishAmount } from '../utils/polish-amount';
import { parsePolishDate } from '../utils/polish-date';
import {
  brazilMerchant,
  brazilSkipReason,
  isCardPaymentReceived,
  isDebitPurchase,
  isTransferLine,
} from './brazil-common';

/**
 * Nubank CSV exports, two layouts, both comma-delimited with a decimal point
 * and always in BRL:
 *   account  Data,Valor,Identificador,Descrição   DD/MM/YYYY, signed
 *   card     date,title,amount                    ISO, purchases POSITIVE
 *            (older: date,category,title,amount)
 */
export class NubankParser implements BankParser {
  id = 'nubank' as const;
  displayName = 'Nubank';

  detect(headers: string[], sampleRows: string[][] = []): boolean {
    const cells = headers.map((h) => h.trim().toLowerCase());
    if (isAccountHeader(cells)) return true;
    if (!isCardHeader(cells)) return false;
    // `date,title,amount` is a plausible generic header too. Claiming a signed
    // file would invert every row, so a negative line must be one a card
    // statement has: the bill payment or a refund.
    const title = cells.indexOf('title');
    const amount = cells.indexOf('amount');
    return (
      sampleRows.length > 0 &&
      sampleRows.every(
        (r) =>
          /^\d{4}-\d{2}-\d{2}$/.test((r[0] ?? '').trim()) &&
          (Number(r[amount]) > 0 ||
            isCardPaymentReceived(r[title] ?? '') ||
            CARD_CREDIT_RE.test(r[title] ?? '')),
      )
    );
  }

  parse(text: string, _opts?: ParserOptions): ParserResult {
    const result = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
    });
    const headers = result.meta.fields ?? [];
    const rows: ParserResult['rows'] = [];
    let ignoredRows = 0;
    const card = isCardHeader(headers);
    if (!card && !isAccountHeader(headers)) return { rows, detectedHeaders: headers };

    result.data.forEach((r, idx) => {
      const date = parsePolishDate((r[card ? 'date' : 'data'] ?? '').trim());
      const signed = parsePolishAmount(r[card ? 'amount' : 'valor'] ?? '');
      const description = (r[card ? 'title' : 'descrição'] ?? '').trim();
      if (!date || !Number.isFinite(signed) || signed === 0) return;

      const spent = card ? signed > 0 : signed < 0;
      const kind = spent ? 'expense' : 'income';
      if (card && !spent && isCardPaymentReceived(description)) {
        ignoredRows += 1;
        return;
      }
      const skipReason = brazilSkipReason(kind, description);
      const paymentMethod = !spent
        ? undefined
        : card || isDebitPurchase(description)
          ? ('card' as const)
          : isTransferLine(description)
            ? ('transfer' as const)
            : undefined;

      rows.push({
        idx,
        kind,
        date,
        amount: Math.abs(signed),
        currencyCode: 'BRL',
        description,
        merchant: brazilMerchant(description),
        ...(paymentMethod ? { paymentMethod } : {}),
        ...(skipReason ? { skipReason } : {}),
      });
    });

    return { rows, detectedHeaders: headers, ignoredRows };
  }
}

const CARD_CREDIT_RE = /^(estorno|reembolso|desconto|cr[eé]dito)/i;

function isAccountHeader(cells: string[]): boolean {
  return ['data', 'valor', 'identificador', 'descrição'].every((c) => cells.includes(c));
}

function isCardHeader(cells: string[]): boolean {
  const joined = cells.join(',');
  return joined === 'date,title,amount' || joined === 'date,category,title,amount';
}
