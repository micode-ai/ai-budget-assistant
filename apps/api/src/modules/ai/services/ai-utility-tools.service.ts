import { Injectable } from '@nestjs/common';
import type { ChatActionResult, UtilityKind } from '@budget/shared-types';
import { UtilitiesService } from '../../utilities/utilities.service';

const KINDS: UtilityKind[] = ['electricity', 'gas', 'water', 'heating'];
/** Bills whose every line goes to the model; older ones carry the totals only. */
const DETAILED_BILLS = 3;

/** `get_utility_bills`: what the user's recorded utility bills say. Every figure is computed by the server. */
@Injectable()
export class AiUtilityToolsService {
  constructor(private readonly utilities: UtilitiesService) {}

  async executeGetUtilityBills(data: Record<string, unknown>, accountId: string): Promise<ChatActionResult> {
    const kind = KINDS.includes(data.kind as UtilityKind) ? (data.kind as UtilityKind) : undefined;
    const { bills, comparisons } = await this.utilities.getBills(accountId, kind);
    const today = new Date().toISOString().slice(0, 10);
    return {
      actionType: 'get_utility_bills',
      success: true,
      data: {
        today,
        count: bills.length,
        comparisons,
        bills: bills.map(({ sortKey: _sortKey, expenseId: _expenseId, details, ...bill }, i) => {
          if (!details) return bill;
          const { charges, chargesComplete, currencyCode: _c, totalAmount: _t, ...rest } = details;
          return i < DETAILED_BILLS ? { ...bill, ...rest, chargesComplete, charges } : { ...bill, ...rest };
        }),
      },
    };
  }
}
