// Flags stale or malformed entries in the subscription cancel-guide catalog.
// Usage: node scripts/cancel-guides-lint.mjs [maxAgeDays=180]
import { readFileSync } from 'node:fs';

const file = 'apps/mobile/src/features/subscriptions/cancelGuides.json';
const maxAge = Number(process.argv[2] ?? 180);
const guides = JSON.parse(readFileSync(file, 'utf8'));
const now = Date.now();
const problems = [];
for (const g of guides) {
  if (!/^https:\/\//.test(g.url)) problems.push(`${g.id}: url is not https`);
  if (/aff|ref=|utm_/i.test(g.url)) problems.push(`${g.id}: url looks like an affiliate/tracking link`);
  const t = Date.parse(g.verifiedAt);
  if (Number.isNaN(t)) problems.push(`${g.id}: invalid verifiedAt`);
  else if ((now - t) / 86400000 > maxAge) problems.push(`${g.id}: stale, last verified ${g.verifiedAt}`);
}
if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
console.log(`cancel guides OK (${guides.length} entries)`);
