# Plural forms in the app

*Hub: [mobile-app](../mobile-app.md) · related: [portuguese-locales](portuguese-locales.md)*

## What this is

How a counted string ("3 weeks ago") picks its form in each of the app's languages.

## Entry points

- `apps/mobile/src/i18n/pluralRules.ts` — the rules, one per language group
- `apps/mobile/src/i18n/index.ts` — replaces i18next's `pluralResolver.getRule` with them
- Tests in `apps/mobile/src/i18n/__tests__/`: `pluralCategories.test.ts` (the rules agree with
  `Intl.PluralRules`; no form is missing), `pluralRulesWithoutIntl.test.ts`, `pluralRules.test.ts`

## Invariants

**The app does not use `Intl.PluralRules`** ([ABA-1131](https://github.com/micode-ai/ai-budget-assistant/issues/1174)). Hermes on Android lacks it, and i18next then knows only
one/other ("5 inne waluty"). `ua` is not a language tag, so a browser answers with its own language's rule.
Raw `br` is Breton. The fault differs by platform, so a check in a browser proves nothing about the phone.

**Polish, Russian, Ukrainian and Belarusian need `_one`, `_few` and `_many`**, or a base key without a
suffix. i18next does not fall back to `_other` for a missing form; it goes to English, so Polish screens said
"3 weeks ago" and "5 days". `_other` is used there only for fractions. The other languages need `_one` and
`_other`.

**Nothing in `index.ts` calls `getRule` again from inside it.** A retry through it once recursed until the
stack overflowed for every pt/br user on Android.

## History

[ABA-1131](https://github.com/micode-ai/ai-budget-assistant/issues/1174) — own rules, and the missing forms of the week/month/year ages, the streak, goals and holdings.
