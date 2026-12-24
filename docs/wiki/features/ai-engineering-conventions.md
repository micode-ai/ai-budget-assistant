# AI engineering conventions

## What this is

The rules every OpenAI call in the API follows, whichever module makes it: which model to use,
how the spend is metered, how prompts stay localized, and which existing pieces to reuse. The chat
itself (tools, confirmation, language detection) is on [chat-architecture](chat-architecture.md);
this page is what applies to *any* AI feature, including the ones outside `modules/ai/`.

Harvested from the retired `aba-ai-engineer` and `aba-stripe-engineer` agent definitions (ABA-971).

## Entry points

- `apps/api/src/modules/ai/services/ai-models.ts` — `AI_MODELS`, every OpenAI model id by purpose
- `apps/api/src/modules/ai/services/model-resolver.ts` — `resolveAiModel`, `AI_COST_MULTIPLIER`,
  `CHEAP_MODEL`, `NO_REASONING`
- `apps/api/src/modules/subscriptions/decorators/track-ai-usage.decorator.ts`, `guards/ai-usage.guard.ts`
- `apps/api/src/modules/subscriptions/usage-tracking.service.ts` — `trackAiUsage`,
  `recordAdditionalUsage`, `AI_REQUEST_LIMITS`, `TRIAL_REQUEST_LIMITS`
- `apps/api/src/modules/admin/admin-analytics.service.ts` — `ESTIMATED_COST_PER_REQUEST`
- `apps/api/src/modules/ai/utils/semantic-filter.ts`, `modules/ai/semantic-filter/`
- `apps/api/src/modules/ai/embedding.module.ts`
- `apps/mobile/src/hooks/useAiCostConfirmation.ts`

## Key concepts

**Two model tiers.** The main chat reasoning turn runs on the model the user picked
(`resolveAiModel(user.aiModel)`). Classification and single-field generation (tag, category, split
assignment, confirmation rendering) run on `CHEAP_MODEL`. The user's preference is reserved for the
reasoning turn, so its cost multiplier means something.

**One home for model ids.** `AI_MODELS` in `ai-models.ts` is keyed by purpose. Chat and
classification code asks `model-resolver.ts`; a vision, speech, transcription or embedding call reads
its own `AI_MODELS` entry. Several entries hold the same id today and stay separate, so one purpose
can move without the others.

**Metering.** An AI endpoint carries `@TrackAiUsage(feature, multiplier?)` and `@UseGuards(AiUsageGuard)`:
the guard checks the tier limit before the call, the decorator records usage after it. The optional
multiplier marks a lighter or heavier pass (`@TrackAiUsage('categorization', 0.5)` in
`ai.controller.ts` is the precedent). Paths that do not go through a controller — bot handlers,
crons, background passes — call `UsageTrackingService.trackAiUsage(userId, featureType, costUnits,
accountId?)` themselves. A second billed call inside an already-tracked endpoint (the OCR re-read)
uses `recordAdditionalUsage`, which feeds AI-COGS but does not count against the monthly quota.

## Invariants

- **No model-id literal outside `ai-models.ts`.** A missed literal fails only at runtime, on the
  retirement date, in one feature. `ai-models.spec.ts` scans every non-spec file under `apps/api/src`;
  a model family with a new name prefix has to be added to its pattern. Changing `embedding` also
  means rebuilding the stored vectors, which are compared with new ones.
- **Every `chat.completions.create` spreads `NO_REASONING` and uses `max_completion_tokens`.** The GPT-6
  models reason by default; with reasoning on they answer 400 to `temperature`, and Chat Completions
  takes tools only with `reasoning_effort: 'none'`. `max_tokens` is a 400 always. Mocked specs cannot
  see this, so `openai-call-params.spec.ts` scans the source for every call site. The speech call of
  `voice-digest` is the one exception: `gpt-audio-1.5` is not a reasoning model.
- **Every AI call is metered.** An endpoint uses the decorator + guard; a bot, cron or background
  path calls `trackAiUsage` directly with the same `featureType` string the HTTP path uses. A function
  reachable from both needs both.
- **A `featureType` is permanent and must be priced.** It becomes an `AiUsage` row the admin
  dashboard groups by, so renaming it splits the history; and a new one needs an entry in
  `ESTIMATED_COST_PER_REQUEST`, or AI-COGS falls back to a default cost.
- **Prompts and tool strings exist in all 11 languages** (`prompt-builder.service.ts`); never add an
  English-only path. Free text is sanitized through `utils/sanitize.ts` before logging or sending.
- **Fuzzy matching reuses the semantic filter.** Matching user wording against stored records goes
  through `semantic-filter.ts` + `SemanticFilterModule`: a cheap-model pick **unioned** with a
  deterministic substring match, indices not UUIDs, degrading to substring-only on error, never to
  "everything". Detail: [chat-spending-questions](chat-spending-questions.md).
- **Search `modules/ai/services/` before adding a service** — embeddings, voice, OCR, suggestions,
  receipt category split and geocoding already exist, and duplicates are costly to merge. A module
  that needs only embeddings imports `embedding.module.ts`, not `AiModule`. `GeocodingService` is
  provided once (its throttle is instance state).
- **OpenAI errors never reach the client raw**: log through `Logger`, return a localized message.
- **A multi-credit AI action on the phone** asks once through `useAiCostConfirmation`
  (`confirmAiUsage(featureKey, costCredits)`; dismissal stored per feature in MMKV, business tier
  skips it) — do not write a second confirmation dialog.
- **Tier limits**: read `AI_REQUEST_LIMITS`/`TRIAL_REQUEST_LIMITS` before reasoning about limits or
  limit copy — trial limits currently equal the tier limits. Changing either is a pricing decision
  and needs explicit human approval.
- **Speech recognition gets an ISO language code, never an app locale.** OpenAI answers `ua` and `br` with
  a 400; `WhisperService` maps them to `uk` and `pt`. `gpt-transcribe` also rejects `verbose_json`, and
  without `TRANSCRIBE_PROMPT` it often spells amounts out in words.

## Known gaps

- `fast` and `balanced` both run `gpt-6-luna`; they differ only in output budget and cost multiplier.
- `ESTIMATED_COST_PER_REQUEST` still carries GPT-4-era prices, so admin AI-COGS overstates the spend.

## History

[ABA-1025](https://github.com/micode-ai/ai-budget-assistant/issues/1068) — all model ids moved into `ai-models.ts`; three retirements in a row had
each meant hunting literals across modules.

ABA-1013 — voice recognition moved from `whisper-1` (shut down 2027-02-26) to `gpt-transcribe`. 19 synthetic
phrases in 11 languages through the real expense parser: amount and currency right in 17, against 16 before.
Silence now gives an empty text, where `whisper-1` invented a sentence.

ABA-1011 — moved off GPT-4o / GPT-4.1 before their shutdown on 2027-01-14. Measured on the real prompts:
24 reads of the synthetic long receipts (clean and photo-like) reconciled 24 on `gpt-6-luna`, 22 on
`gpt-6-sol`, 13 on `gpt-4.1`; chat tool choice was right in 60/60, 19/20 and (`gpt-4o`) 19/20. Leaflets
and price tags were not measured.

ABA-971 — page created when the role agents were retired; their AI rules had no wiki home.
