/**
 * The merchant to print under a row's title, or null when the title already opens with it: a scanned
 * receipt is titled "Biedronka (11 items)", and a second "Biedronka" says nothing.
 */
export function merchantBesideTitle(title?: string | null, merchant?: string | null): string | null {
  const name = merchant?.trim();
  if (!name) return null;
  return (title ?? '').trim().toLowerCase().startsWith(name.toLowerCase()) ? null : name;
}
