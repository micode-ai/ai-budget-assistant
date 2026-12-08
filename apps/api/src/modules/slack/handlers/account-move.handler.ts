import { Injectable, Logger, Optional } from '@nestjs/common';
import { BotAccountMoveService, buildAccountMoveText, accountMoveParams, type AccountMoveRequest } from '../../../common/bot-account-move';
import { SlackClientService } from '../slack-client.service';
import { SlackUserState } from '../types';
import { t } from '../helpers/i18n';

/**
 * "This shop usually goes to another account — move it?" under a saved expense (ABA-948,
 * common/bot-account-move.ts). Action id `acct_move:{offerId}`.
 */
@Injectable()
export class AccountMoveHandler {
  private readonly logger = new Logger(AccountMoveHandler.name);

  constructor(
    private readonly client: SlackClientService,
    @Optional() private readonly moves?: BotAccountMoveService,
  ) {}

  /** Sends the offer when the rule matches; never throws — the expense is already saved. */
  async offer(req: AccountMoveRequest, userState: SlackUserState): Promise<void> {
    if (!this.moves) return;
    try {
      const created = await this.moves.createOffer('slack', req);
      if (!created) return;
      await this.client.sendButtons(userState.slackTeamId, userState.channel, buildAccountMoveText(created.offer, t, userState.language), [
        { id: `acct_move:${created.offerId}`, title: t('accountMoveButton', userState.language) },
      ]);
    } catch (e) {
      this.logger.warn(`account-move offer failed: ${e}`);
    }
  }

  async handleCallback(offerId: string, userState: SlackUserState): Promise<void> {
    if (!this.moves) return;
    const { slackTeamId: teamId, channel, language } = userState;
    try {
      const r = await this.moves.move('slack', offerId, userState.userId);
      if (r.status === 'not_owner') return;
      const text =
        r.status === 'moved'
          ? t('accountMoveDone', language, accountMoveParams(r.offer))
          : r.status === 'already'
            ? t('accountMoveAlready', language, accountMoveParams(r.offer))
            : r.status === 'expired'
              ? t('accountMoveExpired', language)
              : r.status === 'viewer'
                ? t('viewerRestricted', language)
                : t('accountMoveFailed', language);
      await this.client.sendText(teamId, channel, text);
    } catch (e) {
      this.logger.warn(`account-move callback failed: ${e}`);
    }
  }
}
