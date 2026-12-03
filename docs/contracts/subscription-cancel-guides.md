# Contract: subscription cancel guides

## Catalog `apps/mobile/src/features/subscriptions/cancelGuides.json`
Array of `{ id, name, patterns: string[], url, markets: string[], verifiedAt: 'YYYY-MM-DD' }`.
- `patterns`: lowercase substrings matched against the normalised subscription name.
- `url`: https, the service's OWN account/cancel page. No affiliate parameters.
- `verifiedAt`: lint flags entries older than 180 days.

## `cancelGuides.ts`
- `normalizeName(s)`: lowercase, strip diacritics/punctuation, collapse spaces.
- `findCancelGuide(name): CancelGuide | null` — first entry with a pattern contained in the normalised name (word-boundary aware for patterns <= 3 chars).
- `buildCancelTarget(name): { url, kind: 'guide' | 'search', guideId? }` — never throws; `search` = `https://www.google.com/search?q=how+to+cancel+<name>+subscription`.

## UI
Subscription detail (`app/subscriptions/[id].tsx`): "Cancel or manage" button for active subs, editors only. Opens target via `Linking.openURL`; on return to foreground asks "Did you cancel?" -> yes: `updateSubscription(id, {isActive:false})`; no: dismiss.

## Invariants
Static data only, no LLM. Copy never endorses a service. A failed `openURL` shows an error, never marks cancelled.
