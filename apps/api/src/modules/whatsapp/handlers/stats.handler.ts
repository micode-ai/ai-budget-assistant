import { Injectable, Logger } from '@nestjs/common';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { PICKER_GROUPS, PICKER_PERIODS, PICKER_TYPES } from '../../charts/chart-sender.registry';
import type { ChartRequest } from '../../charts/chart-types';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppUserState } from '../types';

/**
 * `stats` — a chart image followed by type and period pick lists. Open to every
 * role (read-only). State travels in the list-reply id
 * (`st--t--<typeIdx>--<periodIdx>` / `st--p--...`), so nothing is stored.
 */
@Injectable()
export class StatsHandler {
  private readonly logger = new Logger(StatsHandler.name);

  constructor(
    private readonly delivery: ChartDeliveryService,
    private readonly client: WhatsAppClientService
  ) {}

  async handle(userState: WhatsAppUserState): Promise<void> {
    await this.render(userState, { type: 'spending_period', period: 'this_month' });
  }

  /** `payload` is `t--<typeIdx>--<periodIdx>` or `p--...` (the part after `st--`). */
  async handleCallback(payload: string, userState: WhatsAppUserState): Promise<void> {
    const [kind, ti, pi] = payload.split('--');
    const type = PICKER_TYPES[Number(ti)]?.type;
    const period = PICKER_PERIODS[Number(pi)]?.period;
    if ((kind !== 't' && kind !== 'p') || !type || !period) {
      this.logger.warn(`Unknown st callback payload: ${payload}`);
      return;
    }
    await this.render(userState, { type, period });
  }

  /** `payload` is `<groupIdx>--<typeIdx>--<periodIdx>` (the part after `sg--`): re-sends the lists for that group. */
  async handleGroupCallback(payload: string, userState: WhatsAppUserState): Promise<void> {
    const [gi, ti, pi] = payload.split('--').map((x) => Number(x));
    const type = PICKER_TYPES[ti]?.type;
    const period = PICKER_PERIODS[pi]?.period;
    if (!PICKER_GROUPS[gi] || !type || !period) {
      this.logger.warn(`Unknown sg callback payload: ${payload}`);
      return;
    }
    const { userId, language, waPhoneNumber } = userState;
    await this.delivery.deliverPicker('whatsapp', waPhoneNumber, userId, { type, period }, language, gi);
  }

  /**
   * `id` is the part after `cha--`: an ad-hoc chart's alternative button. The tapping user comes
   * from the WhatsApp link; the account only from the stored redraw (checked against that user).
   */
  async handleAltCallback(id: string, userState: WhatsAppUserState): Promise<void> {
    const { userId, language, waPhoneNumber } = userState;
    await this.delivery.deliverAlternative('whatsapp', waPhoneNumber, id, userId, language);
  }

  private async render(userState: WhatsAppUserState, req: ChartRequest): Promise<void> {
    const { userId, accountId, language, waPhoneNumber } = userState;
    await this.delivery.deliver('whatsapp', waPhoneNumber, userId, accountId, req, language);
  }
}
