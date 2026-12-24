import type { BankParser, ParserResult } from './parser.interface';
import { parsePolishAmount } from '../utils/polish-amount';
import { parsePolishDate } from '../utils/polish-date';
import { isOfxText } from '../utils/encoding';
import {
  brazilMerchant,
  brazilSkipReason,
  isCardPaymentReceived,
  isTransferLine,
} from './brazil-common';

const MAX_TRANSACTION_CHARS = 4000;

/**
 * OFX statements, 1.x (SGML, leaf tags left open) and 2.x (XML): one reader for
 * Itaú, Inter, Nubank, Bradesco and any other bank that offers the format.
 * A file may carry several statements (`STMTRS` accounts, `CCSTMTRS` cards),
 * each with its own currency.
 */
export class OfxParser implements BankParser {
  id = 'ofx' as const;
  displayName = 'OFX';

  // Chosen by content in ImportBankService; its "headers" are never a CSV header row.
  detect(headers: string[]): boolean {
    return isOfxText(headers.join('\n'));
  }

  parse(text: string): ParserResult {
    const rows: ParserResult['rows'] = [];
    let idx = 0;
    let ignoredRows = 0;

    // Each chunk starts at a statement and runs to the next one.
    for (const statement of text.split(/(?=<(?:CC)?STMTRS>)/i)) {
      const isCard = /^<CCSTMTRS>/i.test(statement);
      const defaultCurrency = tag(statement, 'CURDEF');
      const transactions = statement
        .split(/<STMTTRN>/i)
        .slice(1)
        // The cap bounds the per-transaction regexes on a malformed, unclosed file.
        .map((block) => block.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0].slice(0, MAX_TRANSACTION_CHARS));
      const inverted = isCard && isInvertedCard(transactions);

      for (const t of transactions) {
        const rowIdx = idx++;
        const raw = parsePolishAmount(tag(t, 'TRNAMT'));
        const posted = tag(t, 'DTPOSTED').match(/^(\d{4})(\d{2})(\d{2})/);
        const date = posted ? parsePolishDate(`${posted[1]}-${posted[2]}-${posted[3]}`) : '';
        // <CURRENCY> means the amount is in that currency; <ORIGCURRENCY> means
        // it is already converted to the statement's.
        const own = t.match(/<CURRENCY>[\s\S]*?<CURSYM>\s*([A-Za-z]{3})/i)?.[1];
        const currencyCode = (own ?? defaultCurrency).toUpperCase();
        // An unknown currency skips the row, never defaults.
        if (!date || !Number.isFinite(raw) || raw === 0 || !/^[A-Z]{3}$/.test(currencyCode)) continue;

        const signed = inverted ? -raw : raw;
        const name = tag(t, 'NAME');
        const memo = tag(t, 'MEMO');
        const description =
          name && memo && !memo.includes(name) ? `${name} - ${memo}` : memo || name;
        const kind = signed < 0 ? 'expense' : 'income';
        if (isCard && kind === 'income' && isCardPaymentReceived(description)) {
          ignoredRows += 1;
          continue;
        }

        const skipReason = brazilSkipReason(kind, description);
        const paymentMethod =
          kind !== 'expense'
            ? undefined
            : isCard || tag(t, 'TRNTYPE').toUpperCase() === 'POS' || /^compra\s+no\s+d[eé]bito/i.test(description)
              ? ('card' as const)
              : isTransferLine(description)
                ? ('transfer' as const)
                : undefined;

        rows.push({
          idx: rowIdx,
          kind,
          date,
          amount: Math.abs(signed),
          currencyCode,
          description,
          merchant: brazilMerchant(name || memo),
          ...(paymentMethod ? { paymentMethod } : {}),
          ...(skipReason ? { skipReason } : {}),
        });
      }
    }

    return { rows, detectedHeaders: [], ignoredRows };
  }
}

/**
 * Standard OFX signs money out as negative; a few card exports do the opposite.
 * The bill payment's sign settles it. Without one, a statement of three or more
 * lines that are all positive is purchases, not refunds.
 */
function isInvertedCard(transactions: string[]): boolean {
  const payment = transactions.find((t) => isCardPaymentReceived(tag(t, 'MEMO') || tag(t, 'NAME')));
  if (payment) return parsePolishAmount(tag(payment, 'TRNAMT')) < 0;
  return (
    transactions.length >= 3 &&
    transactions.every((t) => parsePolishAmount(tag(t, 'TRNAMT')) > 0)
  );
}

/** Value of a leaf element, closed or not; '' when absent. */
function tag(block: string, name: string): string {
  const value = block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))?.[1] ?? '';
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}
