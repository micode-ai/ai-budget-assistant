/**
 * The second copy of the API that `scripts/deploy.sh` runs while the main one restarts (ABA-1122).
 * It answers requests and does nothing by itself: with the scheduler in both copies reminders would go out twice, and
 * Telegram gives a bot's updates to one poller at a time.
 */
export const isStandby = (): boolean => process.env.API_STANDBY === 'true';
