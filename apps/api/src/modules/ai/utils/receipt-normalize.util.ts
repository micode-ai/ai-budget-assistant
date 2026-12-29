import type { Logger } from '@nestjs/common';
import type { ParsedReceipt } from '../services/ocr.service';
import { extractReceiptDiscounts, normalizeLineDiscounts, reconcileLineDiscounts } from './receipt-discount';
import { extractReceiptFuel } from './receipt-fuel';
import { isDayFirstLanguage, type OcrContext } from './receipt-prompt.util';
import { RECEIPT_RECONCILE_TOLERANCE_PCT, isDiscountAlreadyInLines, reconciliationGapPct } from './receipt-reconcile';

/** The caller's logger, so the lines stay under its context. */
export type ReceiptLogger = Pick<Logger, 'log' | 'warn'>;

export function buildCanonicalNameFallback(description: string): string | null {
  const tokens = description.split(/\s+/);
  const result: string[] = [];
  let textCount = 0;

  for (const token of tokens) {
    // Extract size from multiplier+size compound token (e.g. "4X130G" → "130G", "6x0,5L" → "0,5L")
    const multiplierSize = token.match(/^\d+[xX×](\d+([.,]\d+)?[GgKkLlMmDd]{1,3})$/i);
    if (multiplierSize) {
      result.push(multiplierSize[1]);
      continue;
    }
    // Keep size discriminators: weight (G/KG/ML/L/etc.) and fat%/alcohol%
    const isSizeToken =
      /^\d+([.,]\d+)?(G|KG|DAG|MG|ML|CL|DL|L)$/i.test(token) ||
      /^\d+([.,]\d+)?%$/.test(token);
    if (isSizeToken) {
      result.push(token);
      continue;
    }
    // Filter noise: purely numeric, bare multipliers (4X, 4×), quantity units (6SZT/PCS)
    const isNoise =
      /^\d+([.,]\d+)?$/.test(token) ||
      /^\d+[xX×]$/i.test(token) ||
      /^\d+(SZT|SZTUK|SZTUKI|PCS|PACK|OPAK|PKT|PAK)$/i.test(token);
    if (!isNoise && token.length >= 3 && textCount < 3) {
      result.push(token);
      textCount++;
    }
  }

  return result.length > 0 ? result.join(' ') : null;
}

export function validateAndNormalizeReceipt(
  parsed: ParsedReceipt & { suggestedCategory?: string },
  context: OcrContext,
  logger: ReceiptLogger,
): ParsedReceipt & { suggestedCategory?: string } {
  parsed.date = normalizeDate(parsed.date, context, logger);

  const subtotal = typeof parsed.subtotal === 'number' && Number.isFinite(parsed.subtotal) ? parsed.subtotal : null;
  const total = typeof parsed.total === 'number' && Number.isFinite(parsed.total) ? parsed.total : null;
  const tax = typeof parsed.tax === 'number' && Number.isFinite(parsed.tax) ? parsed.tax : 0;
  const rawDiscount = typeof parsed.discount === 'number' && Number.isFinite(parsed.discount) ? Math.abs(parsed.discount) : null;

  let discount = rawDiscount;

  // Deposits are a handful of 0.50 charges, never the basket. A model that
  // returns something the size of the receipt has read the wrong number, and
  // feeding that to the split gate would widen the tolerance rather than
  // explain a gap — the opposite of why it is passed at all.
  //
  // Normalized BEFORE the discount check below, which needs it: a Polish
  // receipt's "DO ZAPŁATY" total includes the deposit printed under
  // "Suma PLN", so without it a correct discount fails the check and is
  // replaced by `subtotal − total` — understated by exactly the deposit.
  const rawDeposit =
    typeof parsed.deposit === 'number' && Number.isFinite(parsed.deposit) ? Math.abs(parsed.deposit) : null;
  let deposit = rawDeposit !== null && rawDeposit > 0 ? rawDeposit : null;
  if (deposit !== null && total !== null && deposit >= total) {
    logger.warn(`[OCR] Deposit ${deposit} >= total ${total} — discarding implausible deposit`);
    deposit = null;
  }
  parsed.deposit = deposit;
  const depositPaid = deposit ?? 0;

  if (discount !== null && total !== null && discount >= total) {
    // Coupons can take most of a basket (1746 of goods paid with 86), so a
    // discount larger than the amount due is not misread by itself. Kept only
    // when the lines confirm it — lines − discount + deposit reconciles with
    // the total — so a total misread as the discount is still dropped.
    const gap = reconciliationGapPct({ items: parsed.items, discount, deposit: depositPaid, total });
    if (gap !== null && gap <= RECEIPT_RECONCILE_TOLERANCE_PCT) {
      logger.log(`[OCR] Discount ${discount} >= total ${total} kept: the lines confirm it`);
    } else {
      logger.warn(`[OCR] Discount ${discount} >= total ${total} — discarding implausible discount`);
      discount = null;
    }
  }

  if (subtotal !== null && total !== null) {
    // Math invariant has two valid forms:
    //   (a) tax-exclusive (US-style): subtotal − discount + tax = total
    //   (b) tax-inclusive (EU-style, e.g. Polish VAT embedded in prices):
    //       subtotal − discount = total (tax is informational)
    // and in both the total additionally carries the packaging deposit.
    // Leaving it out is not a rounding matter: an 8-can deposit is 4.00,
    // over the tolerance on a small basket, and the derivation below then
    // overwrote a correctly read discount with one short by the deposit.
    const tolerance = Math.max(0.5, Math.abs(total) * 0.03);
    const exclExpected = subtotal - (discount ?? 0) + tax + depositPaid;
    const inclExpected = subtotal - (discount ?? 0) + depositPaid;
    const exclOk = Math.abs(exclExpected - total) <= tolerance;
    const inclOk = Math.abs(inclExpected - total) <= tolerance;

    if (!exclOk && !inclOk) {
      let derived: number | null = null;
      if (subtotal + depositPaid > total + 0.01) {
        derived = Math.round((subtotal + depositPaid - total) * 100) / 100;
      } else if (subtotal + tax + depositPaid > total + 0.01) {
        derived = Math.round((subtotal + tax + depositPaid - total) * 100) / 100;
      }
      if (derived !== null && derived > 0.01 && derived < subtotal) {
        logger.log(`[OCR] Discount reconciled: model=${rawDiscount} -> derived=${derived} (subtotal=${subtotal}, tax=${tax}, deposit=${depositPaid}, total=${total})`);
        discount = derived;
      } else {
        if (discount !== null) {
          logger.warn(`[OCR] Cannot reconcile discount=${rawDiscount} against subtotal=${subtotal} tax=${tax} total=${total}; clearing discount`);
        }
        discount = null;
      }
    }
  }

  parsed.discount = discount;

  if (parsed.items && parsed.items.length > 0) {
    // The model's own per-line discounts: null → absent, clamped to the line.
    parsed.items = normalizeLineDiscounts(parsed.items);
    // Some receipts print discounts as their own line ("OPUST PIWO ... -8,00") and the
    // model sometimes emits those as negative line items. Pull them out of the product
    // list and fold their value into the receipt discount. This only cleans the item
    // list + the informational discount — it never touches the paid total (`amount`).
    const { items: products, discount: reconciledDiscount, removedCount } = extractReceiptDiscounts(
      parsed.items,
      parsed.discount,
    );
    if (removedCount > 0) {
      logger.log(`[OCR] Folded ${removedCount} discount line item(s) into receipt discount (discount=${reconciledDiscount})`);
      parsed.items = products;
      parsed.discount = reconciledDiscount;
    }
    for (const item of parsed.items) {
      item.canonicalName = item.canonicalName?.trim() || buildCanonicalNameFallback(item.description) || undefined;
    }
  }

  // Last, on the final items/discount/deposit — so the discount-line fold
  // above is already accounted for.
  //
  // A discount whose value the line items have ALREADY had taken off must not
  // be subtracted again. The checks earlier in this method cannot catch that
  // case and in fact bless it: the tax-exclusive form
  // `subtotal - discount + tax = total` is satisfied identically whenever the
  // model mistakes the VAT line for a discount, because the two cancel. That
  // is exactly what happened on 2026-08-27 — a Sinsay receipt whose
  // `Podatek PTU 3,01` came back as `discount: 3.01` reconciled perfectly and
  // then produced no category split, because Sum(lines) - 3.01 misses the
  // total by 19%.
  if (isDiscountAlreadyInLines(parsed, RECEIPT_RECONCILE_TOLERANCE_PCT)) {
    logger.warn(
      `[OCR] Discount ${parsed.discount} is already reflected in the line values (they reconcile with the total without it) - clearing it`,
    );
    parsed.discount = null;
  }

  // Per-line discounts last of all, on the final discount: Σ lineDiscount must not
  // exceed it, and lines that only add up without their discounts lose them.
  if (parsed.items && parsed.items.length > 0) {
    const reconciled = reconcileLineDiscounts(parsed, RECEIPT_RECONCILE_TOLERANCE_PCT);
    parsed.items = reconciled.items;
    parsed.discount = reconciled.discount;
  }

  if (parsed.documentKind !== 'utility_bill' && parsed.documentKind !== 'payment_plan') parsed.documentKind = null;
  parsed.fuel = extractReceiptFuel((parsed as { fuel?: unknown }).fuel, parsed.items ?? []);

  return parsed;
}

export function normalizeDate(raw: string | null, context: OcrContext, logger: ReceiptLogger): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let normalized: string | null = null;

  // ISO-style YYYY-MM-DD (also accept ISO with "." or "/" separators —
  // some Polish/Czech receipts emit "2026.04.03" or "2026/04/03")
  const isoMatch = trimmed.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (isoMatch) {
    const yyyy = isoMatch[1];
    const mm = parseInt(isoMatch[2], 10);
    const dd = parseInt(isoMatch[3], 10);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      normalized = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  } else {
    const dmy = trimmed.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})/);
    if (dmy) {
      const a = parseInt(dmy[1], 10);
      const b = parseInt(dmy[2], 10);
      let yyyy = dmy[3];
      if (yyyy.length === 2) yyyy = `20${yyyy}`;
      let day: number;
      let month: number;
      if (a > 12 && b <= 12) {
        day = a;
        month = b;
      } else if (b > 12 && a <= 12) {
        month = a;
        day = b;
      } else if (isDayFirstLanguage(context.language)) {
        day = a;
        month = b;
      } else {
        month = a;
        day = b;
      }
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        normalized = `${yyyy}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }

  if (!normalized) {
    logger.warn(`[OCR] Date "${raw}" did not match any known format; setting null`);
    return null;
  }

  const parsedDate = new Date(`${normalized}T12:00:00Z`);
  if (isNaN(parsedDate.getTime())) {
    logger.warn(`[OCR] Date "${raw}" -> "${normalized}" is not a valid Date; setting null`);
    return null;
  }

  const today = new Date(`${context.todayIso}T12:00:00Z`);
  const diffDays = (parsedDate.getTime() - today.getTime()) / 86400000;
  if (diffDays > 7) {
    logger.warn(`[OCR] Date "${normalized}" is ${diffDays.toFixed(0)} days in the future; setting null`);
    return null;
  }
  if (diffDays < -3650) {
    logger.warn(`[OCR] Date "${normalized}" is more than 10 years in the past; setting null`);
    return null;
  }

  if (raw !== normalized) {
    logger.log(`[OCR] Date normalized: "${raw}" -> "${normalized}"`);
  }
  return normalized;
}
