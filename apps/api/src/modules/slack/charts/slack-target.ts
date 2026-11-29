/** Slack `ChartSender` target: `<teamId>:<channelId>` (neither id contains a colon). Leaf file, safe for handlers to import. */
export function slackChartTarget(teamId: string, channelId: string): string {
  return `${teamId}:${channelId}`;
}
