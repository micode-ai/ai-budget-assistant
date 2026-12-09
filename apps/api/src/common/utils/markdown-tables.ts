/**
 * Markdown tables → plain lists, for the chat bots.
 *
 * The chat prompt allows Markdown tables (the app renders them), but Telegram, WhatsApp and Slack
 * have no table syntax: the pipes and the `|---|` rule arrive as raw text, with columns that never
 * line up in a proportional font. Every bot formatter runs this first, so a table becomes a bold
 * header line followed by one `• a · b · c` line per row. Code fences are left alone.
 */

const SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

function cells(line: string): string[] {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map((c) => c.trim());
}

const isRow = (line: string | undefined): boolean => line !== undefined && line.includes('|') && line.trim() !== '';

export function markdownTablesToLists(md: string): string {
  const lines = md.split('\n');
  const out: string[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    // The separator must hold a pipe: a bare `---` under a line with a pipe is a horizontal rule.
    const next = lines[i + 1] ?? '';
    if (inFence || !isRow(line) || !next.includes('|') || !SEPARATOR.test(next)) {
      out.push(line);
      continue;
    }
    // A header row followed by a separator row: a table.
    const header = cells(line).filter((c) => c !== '');
    if (header.length > 0) out.push(`**${header.join(' · ')}**`);
    i += 2;
    while (i < lines.length && isRow(lines[i]) && !lines[i].trim().startsWith('```')) {
      const row = cells(lines[i]).filter((c) => c !== '');
      if (row.length > 0) out.push(`• ${row.join(' · ')}`);
      i++;
    }
    i--;
  }
  return out.join('\n');
}
