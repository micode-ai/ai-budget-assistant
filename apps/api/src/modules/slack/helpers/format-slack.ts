import { markdownTablesToLists } from '../../../common/utils/markdown-tables';

/**
 * Convert the standard-markdown text returned by ChatService into Slack mrkdwn.
 * - **bold**            -> *bold*
 * - [label](url)        -> <url|label>
 * - leaves _italic_ and `code` untouched (already valid mrkdwn)
 */
export function markdownToSlack(text: string): string {
  // No table syntax in Slack mrkdwn: tables become lists first.
  return markdownTablesToLists(text)
    .replace(/\*\*(.+?)\*\*/g, '*$1*')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<$2|$1>');
}
