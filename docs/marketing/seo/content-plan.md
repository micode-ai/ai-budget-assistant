# Blog Content Plan — AI Budget Assistant

Editorial plan for new SEO articles on ai-budget.pl/blog. Pillar + cluster model:
the 3 existing articles are the cluster pillars; new articles target long-tail
queries, link back to the pillar, and tie to a concrete app feature (conversion).

Each article ships in all 9 languages (en/pl/de/es/fr/ru/ua/be/nl) via the
translation pipeline, hreflang-grouped by the `pair` key.

## Existing pillars
| Pillar | pair | slug (en) |
|---|---|---|
| How to budget | budget | how-to-budget |
| Expense tracking | expenses | expense-tracker |
| How to save money | saving | how-to-save-money |

## Strategy
- **Cluster, don't sprawl.** Every new article links up to its pillar + sideways to 1-2 siblings. Pillars get edited to link down to the new articles.
- **Tie to a feature.** Each topic maps to an app feature so the CTA is natural and the content is differentiated (AI capture, shared accounts, subscription manager, bank import, savings goals).
- **Market-aware keywords.** Head terms differ per language (PL "budżet domowy", DE "Haushaltsbuch", NL "huishoudboekje"). Long-tail topics below are stable across markets; localize the exact phrasing per language at write time (see `aso-keywords.md`).
- **Format by intent.** How-to guides rely on clear structure + FAQPage schema (HowTo JSON-LD is intentionally not emitted: Google deprecated HowTo rich results in 2023); "best apps" is a comparison listicle (high purchase intent); the rest are guides with FAQ.

## Wave 1 — highest value (6 topics)
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 1 | **Shared budget for couples/family** | shared-budget | wspólny budżet, budżet w związku | shared budget for couples | how-to | **Shared accounts** (USP) |
| 2 | **Envelope budgeting method** | envelope | metoda kopertowa | envelope budgeting (cash envelope system) | how-to | Category budgets |
| 3 | **The 50/30/20 rule** | rule-503020 | zasada 50/30/20 | 50/30/20 budget rule | how-to | Budgets with history |
| 4 | **Best budgeting apps (2026)** | best-apps | najlepsze aplikacje do budżetu | best budgeting apps / best expense tracker | comparison | Whole app (honest pick) |
| 5 | **Emergency fund: how much & how to build** | emergency-fund | poduszka finansowa, fundusz awaryjny | emergency fund (how much to save) | how-to | Savings goals |
| 6 | **Track & cancel subscriptions to save** | subscriptions | jak zarządzać subskrypcjami | how to track and cancel subscriptions | how-to | Subscription manager + anomaly alerts |

## Wave 2 — ✅ DONE (ABA-283): the 6 topics below were published in all 9 languages (files `1[0-5]-*.md`, pairs `groceries`/`categories`/`debt`/`bank-import`/`family`/`ai-budget`). Blog now at 135 articles. (Its three follow-ups are all closed now: pillar→cluster down-links and the landing "From the blog" entries in ABA-393/394, and the IndexNow ping back in `c0b0ed02`.)
| # | Topic | pair | PL keyword | EN keyword | App tie |
|---|---|---|---|---|---|
| 7 | Save money on groceries | groceries | jak oszczędzać na jedzeniu | how to save money on groceries | Spending analytics |
| 8 | Expense categories that actually work | categories | kategorie wydatków | expense categories list | Categories/tags |
| 9 | How to pay off debt (snowball vs avalanche) | debt | jak spłacić długi | how to pay off debt fast | Debt tracking |
| 10 | How to import a bank statement | bank-import | jak zaimportować wyciąg bankowy | import bank statement to a budget app | Bank import (Wise/PL banks) |
| 11 | Family budget with kids | family | budżet domowy z dziećmi | family budgeting with kids | Shared accounts |
| 12 | How AI helps you budget | ai-budget | AI w zarządzaniu finansami | how AI can help you budget | AI assistant (USP) |

## Wave 3 — feature-led (2 topics, tied to the newest app features)
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 16 | **Your personal inflation rate** | inflation | osobista inflacja, jak obliczyć własną inflację | personal inflation rate | how-to | **Personal Inflation Index** (price history from receipts, per-store cheapest) |
| 17 | **Map your spending** | expense-map | mapa wydatków, gdzie wydaję pieniądze | expense map | guide | **Expense map** (receipt geocoding + optional GPS + trip map) |

Source files `16-*.md` / `17-*.md`; pairs `inflation` / `expense-map`. Published in all 9 languages. These are differentiated USP topics (few competitors offer a personal inflation index or a spending map), so they target low-competition long-tail queries with a natural CTA to the exact feature.

## Wave 4 — ✅ DONE (ABA-393): 4 topics published in all 9 languages (files `1[89]-*.md`, `2[01]-*.md`). Blog now at 189 articles across 21 topics.
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 18 | **Split a bill with friends** | split-bill | jak podzielić rachunek | how to split bills with friends | how-to | **Receipt splitting + guest links** (friends need no app or account) |
| 19 | **The app records spending for you** | auto-capture | automatyczne zapisywanie wydatków | automatic expense tracking | guide | **Bank-notification auto-capture** (Android, on-device) + voice/bots/import |
| 20 | **Scanning receipts: why line items matter** | receipts | skanowanie paragonów | receipt scanner app | guide | OCR line items -> price history, personal inflation, receipt price check |
| 21 | **Back-to-school costs** | school | wyprawka szkolna ile kosztuje | back to school budget | how-to (seasonal) | Budgets + threshold alerts, savings goal, shared shopping list |

| 22 | **What happens when your bank is not on the list** | ai-bank-import | import wyciągu z dowolnego banku | import bank statement from any bank | product | **AI universal statement import** (ABA-390/391) — column-mapping inference or PDF row extraction when no built-in parser recognizes the file |

Wave 4 notes:
- Topics 18-20 are feature-led USP pieces (each maps to a capability most competitors lack); 21 is seasonal and should be refreshed each August.
- Topic 22 was proposed via the AI Dreaming Center (project-scan proposal, tied to commit `4c094cf3` / app v1.17.0) rather than drafted as part of the original Wave 4 batch, but shares this batch's feature-led USP framing and cluster (`ai-bank-import` pairs with `bank-import`, topic 10) — filed here rather than opening a Wave 5 entry for one topic.
- **Positioning constraint on `receipts`**: the receipt price check may only be described as "more expensive than usual, worth checking" — never as detecting an overcharge or a failed promotion. The app cannot prove a promotion did not apply. This wording rule is enforced in all 9 languages.
- **Also fixed in this wave:** the 3 Polish pillars cross-linked each other with relative paths built from old numbered slugs (`../01-budzet-domowy/`), so all 6 inter-pillar links 404'd. They now use absolute `/blog/pl/<slug>/` like every other article.
- **Pillar down-links are now generated, not hand-written.** All 3 pillars in all 9 languages carry a localized "Related guides" list of their cluster children, appended below a `<!-- pillar-downlinks -->` marker. Re-run the generator (see below) after adding any topic so the new article is linked from its pillar; the block is replaced, not duplicated.

## Wave 6 — proposed via AI Dreaming Center
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 23 | **Why most budgeting apps get deleted in the first week** | app-abandonment | dlaczego usuwamy aplikacje do budżetu | why budgeting apps get deleted | top-of-funnel / awareness | **First-run onboarding** (ABA-403) — the one-screen fix that routes a new signup straight to their first transaction instead of an empty dashboard, deferring the pricing screen until after activation |

Wave 6 notes:
- Topic 23 was proposed via the AI Dreaming Center (proposal id 514, proposal-scan), tied to commit `487ba074` / ABA-403 ("First-run onboarding") — same sourcing pattern as topic 22 in Wave 4. Filed as its own Wave rather than folded into Wave 4/5 since it opens a new cluster angle (product/app-abandonment) rather than extending an existing pair.
- Cluster: `expenses` (pillar `expense-tracker`/`kontrola-wydatkow-aplikacja`), alongside siblings `best-apps`, `auto-capture`, `receipts`. Each of the 9 language files links up to the expenses pillar and to the `receipts`/`auto-capture` (and, in most languages, `best-apps` or `ai-budget`) sibling articles.
- This is a **top-of-funnel** piece: it leads with the general, well-known day-one/day-three app-abandonment problem (kept qualitative, no invented percentages or cited studies) and uses AI Budget Assistant's own first-run fix as the concrete illustration, not as a hard sell.
- Positioning constraint (binding in all 9 languages): no invented abandonment percentage or named external study, and no invented "reduced onboarding from N steps to 1" metric — describe the before/after qualitatively (empty dashboard + a pricing screen first, vs. one screen with a clear primary action).
- **Follow-up before the next regenerate**: `app-abandonment` still needs to be added to `CLUSTERS["expenses"]` in `build_blog.py` so `build_pillar_links.py` writes the down-link from the expenses pillar and the blog index files the topic under the "Expenses" category chip — this was not done as part of authoring the Markdown sources (see the verification step).
- Blog now at 22 topics / 190 articles once this topic ships (was 21 topics / 189 articles after Wave 4).

## Wave 7 — proposed via AI Dreaming Center
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 24 | **Switching from Monefy, Wallet, or Money Manager in one tap** | switch-apps | alternatywa dla monefy | monefy alternative | top-of-funnel / comparison | **Competitor-app import parsers** (ABA-401) — dedicated Monefy/Wallet/Money Manager CSV parsers that carry over the exporting app's own categories instead of guessing from the merchant name |

Wave 7 notes:
- Topic 24 was proposed via the AI Dreaming Center (proposal id 513, proposal-scan), tied to commit `6f559740` / ABA-401 ("Competitor app migration") — same sourcing pattern as topics 22 and 23. Filed as its own wave for the same reason as Wave 6: it extends the `expenses` cluster with a new pair rather than adding to an existing one.
- Cluster: `expenses` (pillar `expense-tracker`/`kontrola-wydatkow-aplikacja`), alongside siblings `bank-import` and `ai-bank-import`. Each of the 9 language files links up to the expenses pillar and sideways to both import-themed siblings.
- **Positioning, distinct from `ai-bank-import` (topic 22) on purpose**: topic 22 is about **banks** with no matching parser, resolved via AI column-mapping/PDF extraction — a probabilistic fallback. Topic 24 is about **competing budgeting apps** (Monefy, Wallet by BudgetBakers, Money Manager) with dedicated, deterministic (non-AI) parsers that read the category the user already assigned straight out of the export file. The core promise of topic 24 is "keep your categories, no AI guessing needed" — near-opposite framing from topic 22 — so the two target different search intent and should not be blended.
- Positioning constraints (binding in all 9 languages): no claim of automatic account sync/linking to Monefy, Wallet, or Money Manager (it is a one-time offline CSV export/import, not a live connection); no claim that all data types transfer (only transactions and categories — the competing app's own budgets, recurring-charge rules, and attachments do not carry over); no invented percentage or time-saved statistic (nothing of that kind has been measured).
- `switch-apps` was added to `CLUSTERS["expenses"]` in `build_blog.py` as part of authoring this topic (unlike `app-abandonment` in Wave 6, which needed a follow-up commit) — `build_pillar_links.py` picks it up on the next run with no further edits needed.
- Blog now at 24 topics / 216 articles once this topic ships (was 23 topics / 207 articles after Wave 6).

## Wave 8 — proposed via AI Dreaming Center
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 25 | **Your financial year, wrapped** | wrapped | podsumowanie roku finansowego | financial year in review | product / guide | **Financial Wrapped** (ABA-336) — a free, Spotify-Wrapped-style year-in-review card deck (top merchant, biggest month, category mix, savings rate, personal inflation) with a shareable image card (ABA-353) |

Wave 8 notes:
- Topic 25 was proposed via the AI Dreaming Center (proposal id 1141, project-scan), tied to commit `a8c86d8e` / ABA-336 ("Financial Wrapped") — same sourcing pattern as topics 22-24. Filed as its own wave for the same reason as Waves 6/7: it opens a new pair in an existing cluster rather than extending one already covered.
- Cluster: `saving` (pillar `how-to-save-money`/`jak-oszczedzac-pieniadze`), alongside siblings `inflation` and `subscriptions` — both directly reflected as Financial Wrapped cards (personal inflation index, and the year-end nudge to review recurring costs). `wrapped` was added to `CLUSTERS["saving"]` in `build_blog.py` as part of authoring this topic (the "no follow-up needed" pattern from Wave 7, not the Wave 6 gap) and `build_pillar_links.py` was re-run so the `how-to-save-money` pillar links down to it in all 9 languages.
- **Shipped in 3 languages (pl, en, ru) first, then completed to the full 9-language rollout in a revision pass** (de, es, fr, ua, be, nl added after a human reviewer flagged the 3-language draft against this project's usual 9-language convention) — the reduced first pass matched `DC_ARTICLE_LOCALES` and the proposal's own `locales` field, but the site publishes all 9 languages for every other topic and this one now matches. `build_pillar_links.py` no longer reports any `MISSING wrapped` pillar gap.
- This is a **seasonal, product-led piece** (content-plan Wave 5 already flagged `year-review` for an early-December publish window, tied to Financial Wrapped) — written now via the Dreaming Center rather than waiting for that calendar slot; nothing in the copy depends on the actual month, so it holds up whenever it is published.
- Positioning constraints (binding in all 9 languages): no invented example numbers presented as real (the "9 percent, driven by meat and coffee" style figure from the `inflation` article's own precedent is avoided entirely here rather than reused as a fake headline stat); the free/no-tier-gate claim, the `hasEnoughData` honesty behavior (a partial year is shown honestly rather than guessed), and the text + image share formats are all stated only as far as the shipped feature actually behaves.
- Blog now at 25 topics / 225 articles once this topic ships (was 24 topics / 216 articles after Wave 7) — the 9 language files count against the topic total.

## Wave 9 — proposed via AI Dreaming Center
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 26 | **Stocking up before your usual products get more expensive** | inflation-shield | zapasy przed podwyżką cen | stock up before prices rise | product / guide | **Inflation Shield** (ABA-346) — a free, per-product price forecast built from your own receipt history that flags what is about to get more expensive, recommends product/quantity/store, and tracks realized savings once you act on it |

Wave 9 notes:
- Topic 26 was proposed via the AI Dreaming Center (proposal id 1147, project-scan), tied to commit `bcdc6f2f` / ABA-346 ("Inflation Shield") — same sourcing pattern as topics 22-25. Filed as its own wave for the same reason as Waves 6-8: it opens a new pair in an existing cluster rather than extending one already covered.
- Cluster: `saving` (pillar `how-to-save-money`/`jak-oszczedzac-pieniadze`), alongside siblings `inflation` and `wrapped`. `inflation-shield` is the explicit **forward-looking counterpart** to `inflation` (topic 16): topic 16 measures inflation that already happened, topic 26 forecasts a per-product trend from the same receipt data and recommends stocking up before the rise lands, rather than repeating topic 16's "how to calculate it by hand" structure. `wrapped` (topic 25) is linked as a second sibling since Financial Wrapped also surfaces the personal inflation number. `inflation-shield` was added to `CLUSTERS["saving"]` in `build_blog.py` as part of authoring this topic (the "no follow-up needed" pattern from Waves 7-8) and `build_pillar_links.py` was re-run so the `how-to-save-money` pillar links down to it in all 9 languages.
- **Shipped in 3 languages (pl, en, ru) first, then completed to the full 9-language rollout in a revision pass** (de, es, fr, ua, be, nl added after a human reviewer flagged the 3-language draft against this project's usual 9-language convention — the same gap Wave 8 (`wrapped`) hit and was fixed the same way). The reduced first pass matched `DC_ARTICLE_LOCALES` and the proposal's own `locales` field, but the site publishes all 9 languages for every other topic and this one now matches. `build_pillar_links.py` no longer reports any `MISSING inflation-shield` pillar gap.
- Positioning constraints (binding in all 9 languages): the forecast is described as deterministic trend statistics over the user's own receipt history, never as an "AI-powered" prediction — the feature is not an LLM call; recommended quantities and stock-up windows are described qualitatively (a month or two of normal consumption, capped), never with an invented number; the estimated saving is always framed as a conservative estimate (the underlying model halves the naive gap), never as an exact or guaranteed figure; the feature must not be described as detecting a failed promotion or an overcharge (that positioning belongs to the separate receipt price-check feature, topic 21's `receipts` pair) or as comparing prices against other users (no community layer exists for this feature yet); the free/no-tier-gate claim and the "needs a handful of real shopping trips first" honesty behavior are stated only as far as the shipped feature actually behaves.
- Blog now at 26 topics / 234 articles once this topic ships (was 25 topics / 225 articles after Wave 8) — all 9 language files count against the topic total.

## Wave 10 — proposed via AI Dreaming Center
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 27 | **Get an alert the moment your exchange rate hits the number you want** | rate-alert | alert kursu walut | exchange rate alert | product | **Exchange-rate watch alerts** (ABA-474) — set a target rate + direction for a currency pair, checked hourly against a live rate provider, fires one push notification when hit and deep-links back to the exchange screen |

Wave 10 notes:
- Topic 27 was proposed via the AI Dreaming Center (proposal id 1169), tied to commit `101ad89f` / ABA-474 ("Exchange-rate watch alerts") — same sourcing pattern as topics 22-26.
- Cluster: `saving` (pillar `how-to-save-money`/`jak-oszczedzac-pieniadze`), alongside sibling `inflation-shield` (topic 26). Both are framed around the same underlying theme — acting on your own data at the right moment instead of after the fact — but the mechanisms are kept clearly distinct in the copy: `inflation-shield` forecasts product prices from receipt history, `rate-alert` watches a live currency exchange rate against a threshold you set. `rate-alert` was added to `CLUSTERS["saving"]` in `build_blog.py` as part of authoring this topic (the "no follow-up needed" pattern from Waves 7-9) and `build_pillar_links.py` was re-run so the `how-to-save-money` pillar links down to it in the languages that exist for this topic.
- **Shipped in 3 languages (pl, en, ru) first, then completed to the full 9-language rollout in a revision pass** (de, es, fr, ua, be, nl added after a human reviewer flagged the 3-language draft against this project's usual 9-language convention — the same gap Waves 8-9 (`wrapped`, `inflation-shield`) hit and were fixed the same way). The reduced first pass matched `DC_ARTICLE_LOCALES` and the proposal's own `locales` field, but the site publishes all 9 languages for every other topic and this one now matches. The 6 new files reuse in-app terminology pulled straight from `apps/mobile/src/i18n/locales/*.ts` (the `wallet`/`exchange`/`rateAlerts`/`notifyMe`/`targetRate` keys already shipped for ABA-474) rather than inventing fresh translations for the screen names the article references. `build_pillar_links.py` no longer reports any `MISSING rate-alert` pillar gap.
- Positioning constraints (binding in all 9 languages): never described as real-time or live — the check runs hourly against a live rate provider, not a continuous stream; never described as recurring or repeating once triggered — it is one push notification per watch, one-shot, and a new target must be set to be notified again; no AI/ML claim of any kind — it is a plain deterministic threshold comparison, explicitly contrasted with the app's actual AI-branded features where useful; no claim of shared-account/family visibility — it is a personal, per-user watch; no invented example rates presented as historical fact (a clearly-hypothetical illustrative example is fine); no invented savings percentage or statistic — framed qualitatively only (avoiding a bad moment to exchange, not a measured saving).
- Blog now at 27 topics / 243 articles once this topic ships in all 9 languages (was 26 topics / 234 articles after Wave 9) — all 9 language files count against the topic total.

## Wave 11 — seasonal
| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 32 | **Christmas budget** | christmas | budżet na święta | christmas budget | how-to (seasonal, October) | Category budget on a custom period (1 Oct-31 Dec), shared shopping list (incl. public share link), receipt scanning split across categories, Inflation Shield (own-receipt trend stats), optional savings goal |
| 33 | **Black Friday: real vs fake deals** | black-friday | black friday promocje | black friday deals | how-to (seasonal, early Nov) | Shopping list with per-item prices, category budget on a custom period, own-receipt price history per product/store, Inflation Shield (own-receipt trend stats), subscription manager (free-trial reminders) |

Wave 11 notes (`christmas`, topic 32, dated 2026-10-02):
- Structured for answer engines (SEO + GEO + AEO): a bold direct-answer paragraph right under the H1 (the method, not a figure), a six-category table (gifts, festive food, travel, decorations, events/outfits, charity) with a clearly labelled EXAMPLE total, the formula "total ÷ months left = monthly amount, starting in October", an 8-step checklist, and a 7-question FAQ (feeds FAQPage JSON-LD).
- Binding honesty rule: no statistics, studies or "average spend" figures anywhere; every number is a labelled illustrative example (round totals: PL 3000 zł, EN $1,500, DE/ES/FR/NL 1,200 EUR, RU 60 000 RUB, UA 30 000 UAH, BE 1 200 BYN; all divided by 3 months, Oct-Dec). Inflation Shield framed as trend statistics over the user's own receipts, never AI prediction, saving a conservative estimate; community price comparison deliberately NOT mentioned (dark in prod).
- Per-market framing: ru/ua/be are written as New Year + Christmas (New Year being the main gift holiday there; no calendar dates asserted); nl covers Sinterklaas (5 Dec, so gifts are bought before the dinner) + Kerst; de/es/fr/pl/en are straight Christmas. Target keywords: pl "budżet na święta", en "christmas budget", de "weihnachtsbudget", es "presupuesto de navidad", fr "budget de noël", ru "бюджет на новый год", ua "бюджет на новий рік", be "бюджет на новы год", nl "kerstbudget".
- Registers: PL/DE/ES/NL informal, FR/RU/BE formal, UA informal. Link anchors are 1-4 words, checked programmatically; no "that's why: [clause]" constructions.
- Cluster: `saving` (pillar `how-to-save-money`/`jak-oszczedzac-pieniadze`), siblings `groceries` and `inflation-shield`; `christmas` added to `CLUSTERS["saving"]` in `build_blog.py`.
- Blog now at 32 topics / 288 articles once this topic ships (was 31 topics / 279 articles after `multi-currency`).

Wave 11 notes (`black-friday`, topic 33, dated 2026-10-02):
- Same answer-engine structure as `christmas`: bold method-not-figure answer under the H1, a "how to check if a deal is real" section, common traps, an 8-step pre-sale checklist, a clearly labelled EXAMPLE calculation, and a 7-question FAQ (FAQPage JSON-LD).
- Omnibus rule described carefully: when a shop announces a price reduction it must show the lowest price of the previous 30 days and the percentage is measured against it; shorter period for goods sold under 30 days, details for successive markdowns left to national law; it does not forbid raising prices before a sale, and RRP/"regular price" is not a reduction notice. pl (since 2023, report to UOKiK), de (PAngV named, Verbraucherzentrale), es (comunidad consumer authority), fr (DGCCRF), nl (ACM/ConsuWijzer) apply it as EU law; ru/ua/be state it is an EU rule that may not apply locally and give generic price-history advice (shop graph, third-party history services as a hint only, own screenshots), asserting no local law.
- Binding honesty rule: no statistics or "share of fake deals"; the only numbers are labelled examples (headphones, advertised 40% off vs real 20% against the 30-day low: pl 400 zl/650/500 -> 38% vs 20%; en $120/$200/$150; de/es/fr/nl 120/200/150 EUR; ru 6 000/10 000/7 500 RUB; ua 3 000/5 000/3 750 UAH; be 120/200/150 BYN). Black Friday 2026 = 27 Nov (stated).
- Feature ties verified in docs/wiki + locale files: shopping-list per-item "+ Price" total, category budget on a custom period, own-receipt price history/cheapest store (personal-inflation-index), Inflation Shield as trend statistics (not AI, saving an estimate), subscription manager reminds 3 days before renewal (user adds the trial manually with the charge date and deletes it if cancelled). NOT claimed: community prices (dark in prod), failed-promotion/"overcharged" detection, online-shop price tracking (explicit FAQ: the app only knows own receipts).
- Target keywords: pl "black friday promocje", en "black friday deals", de "black friday fake-rabatte erkennen", es "black friday ofertas falsas", fr "black friday fausses promos", nl "black friday aanbiedingen", ru "чёрная пятница скидки", ua "чорна п'ятниця знижки", be "чорная пятніца зніжкі". Registers as in `christmas` (PL/DE/ES/NL/UA informal, FR/RU/BE formal).
- Cluster `saving`; siblings `christmas` (gifts bought on BF count against the Christmas budget), `inflation-shield`, `subscriptions`; `black-friday` added to `CLUSTERS["saving"]` in `build_blog.py` and to `FROM_BLOG_PAIRS` in `build_landing.py` (see below).
- Homepage: on the owner's request every article appears in the landing "From the blog" list; `christmas` and `black-friday` were added at the front of `FROM_BLOG_PAIRS` (seasonal exception to the old "keep seasonal off the homepage" rule; `school` still absent). The list renders in full, no truncation.
- Blog now at 33 topics / 297 articles once this topic ships (was 32 topics / 288 articles after `christmas`).

## Wave 5 — complete
High-volume commercial queries we did not rank for: `excel-budget` (budżet domowy w Excelu — szablon, plus when to move off a spreadsheet — **shipped, see table below**), `free-app` (darmowa aplikacja do budżetu domowego — **shipped, see table below**), `irregular-income` (budget on freelance/B2B income — ties to Safe-to-Spend + scenario simulator — **shipped, see table below**), `multi-currency` (living and earning across two currencies — the one topic where the ru/ua/be locales serve their own audience rather than being a translation — **shipped, see table below**). All four Wave 5 topics are now live in all 9 languages — see the individual notes below for how `multi-currency` closes the wave.

| # | Topic | pair | PL keyword | EN keyword | Intent | App tie |
|---|---|---|---|---|---|---|
| 28 | **Excel budget template** | excel-budget | budżet domowy w Excelu | excel budget template | comparison / how-to | Voice + receipt + bank-notification capture, bank-statement import (the "friction kills spreadsheets" story already used in `best-apps`) |
| 29 | **Free budgeting app** | free-app | darmowa aplikacja do budżetu domowego | free budgeting app | commercial / comparison | Whole app, honest free-tier positioning — no card required, free-forever ceiling on AI chat/deeper insights, vs. trial-then-paywall and ad-supported models |
| 30 | **Budgeting with irregular income** | irregular-income | budżet przy nieregularnych dochodach | budgeting with irregular income | how-to | **Safe-to-Spend** (daily spendable number recomputed from real balance, no fixed-income assumption) + **Scenario Simulator** (test a slow month's income before it happens) |
| 31 | **Multi-currency budgeting** | multi-currency | budżet w dwóch walutach | multi-currency budgeting | how-to / commercial | Multi-currency wallet (automatic per-currency balances + one converted display-currency total) + the **exchange rate alert** (hourly threshold check, one-shot notification, personal not shared) |

Wave 5 notes (`excel-budget`, topic 28):
- Structured as a genuinely useful spreadsheet guide first (the 4 things a working template needs, a 5-column transactions layout, the conditional-sum formula for the summary tab, a running-balance column), then an honest pivot to "when a spreadsheet stops being enough" — reusing the exact friction narrative already established in `07-best-budgeting-apps`/`best-apps` ("most people start a budget spreadsheet with enthusiasm and abandon it within a month", "the manual friction an app removes") across all 9 languages, rather than inventing a new angle.
- Positioning constraint (binding in all 9 languages, matching this project's established discipline): no invented abandonment percentage, no cited study, no fabricated statistic anywhere in the piece — the friction argument stays qualitative, exactly like Wave 6/9/10's constraints on their own topics.
- Cluster: `expenses` (pillar `expense-tracker`/`kontrola-wydatkow-aplikacja`), alongside siblings `best-apps` and `bank-import` — each of the 9 language files links up to the expenses pillar and sideways to both, using absolute `/blog/<lang>/<slug>/` links (never relative).
- Formula names are given as the universal `SUMIF` with a one-line, per-language hedge that the exact localized name (e.g. `SUMA.JEŻELI` in Polish Excel, `SUMMEWENN` in German, `SOMME.SI` in French, `SUMAR.SI` in Spanish, `SOM.ALS` in Dutch, `СУММЕСЛИ` in Russian) can differ depending on the spreadsheet's language setting, rather than asserting one as universally correct.
- `excel-budget` was added to `CLUSTERS["expenses"]` in `build_blog.py` as part of authoring this topic (the "no follow-up needed" pattern from Waves 7-10, not the Wave 6 gap) — `build_pillar_links.py` picks it up on the next run with no further edits needed.
- A phrasing fix landed shortly after publish: the "friction" transition sentence in all 9 languages originally embedded the whole claim clause as link anchor text and used a "that's why: [non-sequitur general claim]" structure — flagged on the RU version, found repeated in all 9 (the same template had been used across languages), fixed to a short link anchor (just the "friction" word) plus a direct "that's why budgets fail: X, not Y" structure. Worth re-checking on any future topic drafted by the same pattern.

Wave 5 notes (`free-app`, topic 29):
- A genuinely different angle from `best-apps` on purpose: `best-apps` compares app *types* (bank-native, spreadsheet, envelope, AI-first) by what matters when choosing one; `free-app` is specifically about what the word "free" hides — four different business models (free trial with a deadline, free-forever-with-a-ceiling, ad-supported, "not really a separate business" like a bank's built-in tracker) — and a checklist of what to verify before trusting a "free" claim, landing on AI Budget Assistant's own free tier as one honest example (free-forever-with-a-ceiling: no card required, AI capture/bank import/shared accounts included free, a monthly AI-chat limit and a few deeper AI surfaces reserved for the paid tier), not a hard sell.
- Positioning constraint (binding in all 9 languages, matching this project's established discipline): no invented percentage of apps that use dark-pattern trials, no named competitor accused of a specific practice, no fabricated statistic — the four-model breakdown and the checklist stay generic and verifiable by the reader themselves, exactly like this project's other honest-comparison pieces.
- Cluster: `expenses` (pillar `expense-tracker`/`kontrola-wydatkow-aplikacja`), alongside siblings `best-apps` and `excel-budget` (a spreadsheet is framed as "the most literally free option there is, if zero cost and zero company behind it is what matters most") — each of the 9 language files links up to the expenses pillar and sideways to both, using absolute `/blog/<lang>/<slug>/` links.
- The excel-budget "friction" phrasing fix (above) was checked against this topic's own "why is this free / why do apps cost money" transition sentence in all 9 languages before publish — no link-as-clause-anchor and no "that's why: [non-sequitur]" pattern; the sentence is a plain "X hides: not A, but B" apposition with no link attached to it at all.
- `free-app` was added to `CLUSTERS["expenses"]` in `build_blog.py` as part of authoring this topic — `build_pillar_links.py` picks it up on the next run with no further edits needed.
- Blog now at 29 topics / 261 articles once this topic ships (was 28 topics / 252 articles after `excel-budget`). `irregular-income` and `multi-currency` remain not started.

Wave 5 notes (`irregular-income`, topic 30):
- A different cluster from its two Wave 5 siblings on purpose: `excel-budget`/`free-app` are both `expenses`-cluster comparison/how-to pieces about *which tool* to use; `irregular-income` is about *how to structure a budget* when there is no fixed monthly paycheck to divide in the first place, which is a `budget`-cluster question (same family as `rule-503020`, `envelope`, `shared-budget`) — the topic is fundamentally a budgeting-method piece, not a tool comparison. Cluster: `budget` (pillar `how-to-budget`/`jak-prowadzic-budzet-domowy`), alongside siblings `rule-503020` (contrast: a well-known percentage rule that silently assumes you know the number you're taking percentages of) and `ai-budget` (complement: the AI-driven capture that removes the manual-update burden that hurts most when income keeps changing). `irregular-income` was added to `CLUSTERS["budget"]` in `build_blog.py` as part of authoring this topic (the "no follow-up needed" pattern from Waves 7-10) — `build_pillar_links.py` picked it up on the next run with no further edits needed.
- Structured as a genuinely useful reframe rather than a generic "tips for freelancers" listicle: (1) name why the standard rules (50/30/20, envelopes, pay-yourself-first) don't even get started without a known monthly figure, (2) the one real technique — build fixed expenses around your worst realistic month from the last 6-12 months, not the average, so a good month's surplus becomes buffer/savings rather than a bigger spending plan, (3) smooth income into a personal "salary" via a buffer account (with a brief, accurate mention of the app's own account-transfers feature for readers running two accounts this way), (4) tie to **Safe-to-Spend** — the home-screen daily number computed from real wallet balance, expected income, and upcoming obligations, divided by days remaining, which is the direct functional inverse of a fixed monthly budget and needs no advance knowledge of what you'll earn, (5) tie to the **Scenario Simulator** — dragging the income slider down to model a slow quarter and see the 3/6/12-month savings effect before it happens, both described only as far as CLAUDE.md documents them (free tier, no invented capabilities).
- Positioning constraint (binding in all 9 languages, matching this project's established discipline): no invented freelancer-income-volatility statistics, no cited study, no fabricated percentage of "how much" income can drop — the qualitative framing ("as much as a slow quarter could realistically cost you") stays undefined by design, since the whole point is that the reader supplies their own real worst month rather than a generic industry figure.
- Both prior Wave 5 topics (`excel-budget`, `free-app`) and the RU/DE fix commits (`7d99eb1c1`, `b900c034c`) were read in full across all 9 languages before drafting, specifically to check for the "whole-clause-as-link-anchor" + "that's why: [non-sequitur]" pattern those commits fixed. This topic's own draft was written avoiding that pattern from the start (short 2-4-word link anchors throughout, no "therefore [general claim]" construction) rather than fixed after the fact; two links per language that initially came out at 5-7 words (the pillar and `ai-budget` links in EN/ES/FR/RU/UA/BE/NL) were tightened to 4 words or fewer in a same-session pass before commit. The French draft additionally needed trimming from 1406 to 1300 words (Romance-language expansion of the same English-length content) via targeted sentence tightening rather than content cuts.
- Blog now at 30 topics / 270 articles once this topic ships (was 29 topics / 261 articles after `free-app`). `multi-currency` remains not started.

Wave 5 notes (`multi-currency`, topic 31):
- The one Wave 5 topic content-plan flagged in advance as needing a genuinely different treatment per market, not a translated one: for en/pl/de/es/fr/nl the framing is the standard cross-border earner (freelancing for foreign clients, a remote job paid in a different currency than you live in, or a cross-border commuter — DE/FR additionally lean on the concrete, market-real Grenzgänger/frontalier CHF-EUR commuting example alongside the general remote-work framing); for ru/ua/be the framing is deliberately different and specific to that audience's real search intent — relocation and the recurring cross-border remittances that come with it (income now arriving in a foreign currency while family support still moves in rubles/hryvnia/Belarusian rubles, or the reverse), never the generic "digital nomad" angle translated three more times. All 9 keep the same feature ties and the same honesty constraints; only the opening scenario, the concrete examples, and (for ru/ua/be) an extra explicit clarification that the app does not itself send money across borders differ in substance.
- Cluster: `saving` (pillar `how-to-save-money`/`jak-oszczedzac-pieniadze`), not `expenses` (which is about *which tool*) or `budget` (which is about *budgeting method*) — this topic is about protecting money that already crosses a currency boundary, the same underlying "act on your own numbers instead of quietly losing value" theme as its chosen siblings `rate-alert` (the exact feature this topic ties into, watching one currency pair) and `inflation` (the parallel case of a currency's own value eroding while you hold it, most relevant to the ru/ua/be framing's volatile-home-currency angle). `multi-currency` was added to `CLUSTERS["saving"]` in `build_blog.py` as part of authoring this topic (the "no follow-up needed" pattern from Waves 7-10) — `build_pillar_links.py` picked it up on the next run with no further edits needed.
- Two feature ties, both drawn only from what CLAUDE.md documents, matching the topic's own two-feature brief: (1) the multi-currency wallet — a balance card appears automatically for every currency an account actually holds money in, no manual per-currency setup, plus one converted total in a user-chosen display currency (flagged approximate when a rate is briefly unavailable) and a Currency Exchange screen to record an actual conversion so both balances reflect reality; (2) the **exchange rate alert** (ABA-474/`rate-alert`, topic 27) — a personal, per-user watch on one currency pair, checked hourly against an external rate provider, one-shot (fires once, never repeats), up to 20 active alerts, explicitly no AI/predictive claim and no live/real-time claim, mirroring every positioning constraint topic 27 established.
- An honesty guardrail specific to this topic, binding in all 9 languages and stated explicitly in-body (not just implied): the app does not send or receive real money across borders — it tracks balances, converts totals for display, and lets the user record what actually happened when they convert through their own bank/exchange/transfer service. This matters most for the ru/ua/be framing (remittances), where the natural reading of "track money moving between two countries" could otherwise be mistaken for a payment feature the app does not have; a dedicated FAQ question makes this explicit in every language, not only ru/ua/be.
- Register per language follows each language's own established Wave 5 convention rather than a single rule imposed here: PL/DE/ES/NL informal (ty/du/tú/je), FR/RU/BE formal (vous/вы/вы), UA informal (ти) — matching topics 28-30's per-language choices, not re-litigated for this topic.
- The link-anchor discipline from the excel-budget/free-app fix commits (`7d99eb1c1`, `b900c034c`) and irregular-income's own preventive pass was checked programmatically across all 9 languages before commit (a word-count-per-anchor script over every in-body link, not eyeballing): two 5-word anchors were found and fixed (ES `alerta de tipo de cambio` → `alerta` with the rest of the phrase left as plain text outside the link, FR `alerte de taux de change` → `alerte` the same way), and the ru/ua/be drafts were initially missing their pillar and second-sibling in-body links entirely (only the rate-alert sibling and the product CTA were linked in the first pass) — a short pillar-link sentence and a short inflation-link sentence were added to all three before commit, bringing every language to the same 3-in-body-link (pillar + 2 siblings, all ≤4-word anchors) plus full-title footer-line shape.
- Blog now at 31 topics / 279 articles once this topic ships (was 30 topics / 270 articles after `irregular-income`). **Wave 5 is complete: all 4 topics (`excel-budget`, `free-app`, `irregular-income`, `multi-currency`) are live in all 9 languages — 36 articles total.**

## Wave 12 — SEO/GEO/AEO pass (2026-10-07)

| # | Pair | Languages | Angle |
|---|---|---|---|
| 34 | `vs-monefy` | 9 | Monefy vs AI Budget Assistant — comparison table first; links to `switch-apps` for the move |
| 35 | `vs-wallet` | 9 | Wallet by BudgetBakers vs AI Budget Assistant |
| 36 | `vs-ynab` | 9 | YNAB vs/alternative — YNAB is not covered by `switch-apps`, so "alternative" is safe here |
| 37 | `vs-moneymanager` | 9 | Money Manager vs AI Budget Assistant — "vs", never "alternative" (that query belongs to `switch-apps`) |
| 38 | `import-revolut` | 9 | How to import a Revolut statement |
| 39–45 | `import-mbank` … `import-erste` | pl only | One guide per Polish bank parser; export steps generic where the bank's own help could not be fetched |
| 46 | `tax-refund` | 9 | What to do with a tax refund; per-market deadlines only where an official source confirmed them (DE has none) |
| 47 | `live-on-2000` | pl only | "Jak przeżyć za 2000 zł miesięcznie (2026)" — GSC query at position 7.5 with no dedicated page; ranges, no sourced statistics |

Wave 12 notes:
- **Comparison pages and cannibalisation.** Topic 24 (`switch-apps`) ranks for "<app> alternative" and answers *how to move*. The `vs-*` pages answer *which fits me*, lead with a table, and link to topic 24 for the move instead of repeating it. Re-measure topic 24 four weeks after publication; if it drops, merge rather than keep both.
- **Competitor facts are dated.** Every competitor claim was checked on the competitor's own site on 2026-10-07; prices are labelled with the store they came from. Re-check before any edit.
- **AEO restructure of existing pillars and clusters** (01–03, 06, 08, 09 in 9 languages): question-shaped H2s, each opening with a 40–60-word self-contained answer, one data table per article, FAQ extended to six. Titles, slugs and dates unchanged.
- **Calculators** sit inside topics 06 and 08 via a `<!-- calculator:503020 -->` / `<!-- calculator:emergency -->` line (rendered by `calc_html` in `build_blog.py`), not on separate `/tools/` URLs that would compete for the same query.
- **Topic 28** links a real `.xlsx` (`assets/<lang>/budget-template.xlsx`, written by `build_excel_template.py`, copied into the site by `build_blog.py`).

## Wave 13 — Portuguese locales (pt-PT, pt-BR), 2026-11-14

- Two new blog languages, `pt` (European Portuguese, hreflang `pt-PT`) and `br` (Brazilian Portuguese, hreflang `pt-BR`), shipped with 6 starter topics each, localized per market (not translated from each other): `budget` (pillar, 01), `expenses` (pillar, 02), `shared-budget` (04), `ai-budget` (15), `receipts` (20), `ai-bank-import` (22). 12 articles, all dated 2026-11-14, same `pair` as the other 9 languages so hreflang alternates cluster all 11 languages.
- The pt/br file counts are intentionally lower than the other 9 languages until the remaining topics are localized; the "all languages or none" rule applies to the original 9, and pt/br are a staged rollout. Pillar down-links in pt/br list only the children that exist in that language (`build_pillar_links.py` reports the rest as MISSING, which is expected).
- `ai-bank-import` is a child of `expenses` in no `CLUSTERS` list (pre-existing gap, left as is); it was added to the landing `FROM_BLOG_PAIRS`.
- Blog total: 33 topics in 9 languages (297 articles) plus 12 pt/br articles = 309.

## Wave 14 — search growth pass (ABA-814, 2026-11-18)

| # | Pair | Languages | Angle |
|---|---|---|---|
| 45 | `import-erste` (rewritten) | pl only | Erste is the former Santander Bank Polska: verified eWyciąg paths (web and app) and the CSV history export from the bank's own help, replacing the "menu not confirmed" paragraph; title and FAQ name the old brand |
| 48 | `import-velobank` | pl only | VeloBank history PDF ("Drukuj historię"), also for former Citi Handlowy retail clients; no parser, so it goes through auto-detect and the Pro AI PDF reading, stated plainly |
| 57 | `car-costs` | pl only (intentional) | "Ile kosztuje utrzymanie samochodu": answer-first range, cost table; fuel (Monitor Polski max prices 2026-12-02), OC/AC (Rankomat quotes), przegląd 98 zł (Dz.U. 2023 poz. 1070) sourced, the rest labelled "przykładowo"; ties to the vehicle fuel log / ownership costs |
| 58 | `pet-costs` | pl only (intentional) | "Ile kosztuje utrzymanie psa i kota": only the rabies-vaccination rule (GIW) is sourced, every price is a labelled illustrative range; ties to pet costs (`/help/pl/pet-costs/`) |
| 59 | `deposit-system` | pl only (intentional) | "System kaucyjny w Polsce": amounts, packaging, return points, voucher rule from gov.pl (Ministerstwo Klimatu i Środowiska); app copy says deposits ALREADY PAID, never refundable |
| 60 | `child-costs` | pl only (intentional) | "Ile kosztuje wychowanie dziecka": 800+ amount from gov.pl, all other figures labelled illustrative; ties to child costs and the 800+ coverage figure |
| 61 | `ai-assistant-mcp` | pl + en only | "Connect your budget to Claude or ChatGPT via MCP": connector `https://api.ai-budget.pl/mcp`, read-only unless the user turns on Allow changes, consent page + Connected apps disconnect, tier-2 encrypted accounts not connectable; help link `/help/<lang>/connected-apps/`. Dated 2026-12-02. Not counted in the multi-locale article total (2 languages, per Wave 14 rule; other locales only on Search Console demand). Needs adding to `FROM_BLOG_PAIRS` (done by another agent) and a pair-wide hreflang is pl<->en only |
| 62 | `import-bnp-paribas` | pl only (intentional) | BNP Paribas history in GOonline (XLS/PDF, no CSV documented; no statement download described for GOmobile), from the bank's GOonline guide (2022 PDF) and GOmobile history page, checked December 2026; no parser, so auto-detect. In `FROM_BLOG_PAIRS`. Not counted in the multi-locale article total. Dated 2026-12-23 |
| 63 | `student-budget` | pl only (intentional) | "Budżet studenta: ile potrzeba na miesiąc": akademik / rented room / living with parents table, every amount an illustrative example, no statistics; pillar `budget`, links with `live-on-2000`. In `FROM_BLOG_PAIRS`. Not counted in the multi-locale article total. Dated 2027-01-04 (January publication, before the summer semester) |

Wave 14 life-situation notes (2026-12-02, topics 57-60): life-situation pages are the only page type with CTR 2.5-3.2% (model: 47). Numbered 57-60, after the highest NN in any language (de/56), so no prefix is shared. No calculator (`calc_html` has only `503020` and `emergency`). These four are not counted in the multi-locale article total; track them with the other pl-only topics. All four are in `FROM_BLOG_PAIRS` (ABA-889).


Wave 14 rules:
- **New topics go out in PL (and EN when the topic travels), not in nine languages at once.** Translate further only when Search Console shows demand in that market: `blog/be` and `blog/ua` drew 1 and 16 impressions a week, "Discovered – not indexed" doubled while waves landed, and the EN/FR drops coincided with spam updates.
- **A bank page needs export steps verified on the bank's own site**, with the month of the check in the text. No verified steps, no page: Credit Agricole, BNP Paribas and Nest Bank were researched on 2026-11-18 and skipped, because the retail menu paths could not be confirmed (BNP Paribas was confirmed on 2026-12-23 from the bank's GOonline guide, row 62). A bank without a parser is written as "download, then auto-detect", never as a row in the import picker (`scripts/check-blog-bank-claims.py` enforces it).
- **Definitions for answer engines** live inside the pillars, not on glossary pages: a question H2 ("Czym jest …?"), then a 40–55-word paragraph that opens with the term, and a `term:` frontmatter key that makes `build_blog.py` emit `DefinedTerm` JSON-LD (03, 05, 06, 08, 11, 12, 16). Two terms in one article: `term: "A | B"`. No glossary page: decided in ABA-814, confirmed in ABA-1080.

## Wave 15 — Germany and Austria (ABA-815, 2026-11-18)

| # | Pair | Languages | Angle |
|---|---|---|---|
| 49 | `no-bank-link` | de only | "Haushaltsbuch-App ohne Bankverbindung": what works without account linking and what does not, plus a dated comparison with Finanzguru, Outbank and MoneyMoney from their own sites. It replaces separate `vs-finanzguru`/`vs-outbank` pages, which would have been thin |
| 50 | `import-n26` | de only | N26 account-activity CSV (web banking) → auto-detect; steps from N26's help, English menu names flagged as such |
| 51-56 | `import-sparkasse`, `import-volksbank`, `import-dkb`, `import-ing-de`, `import-comdirect`, `import-commerzbank` | de only (intentional) | German bank CSV pages (ABA-843, 2026-11-26), each on its own parser; export menu steps could not be verified on the banks' help pages, so the text is general and says so. N26 (50) rewritten: own parser, no AI step |
| 19, 20, 46 | `auto-capture`, `receipts`, `tax-refund` | de edits | DACH bank-app table for notification capture; Austrian Belegerteilungspflicht and the e-Beleg since 2026-10-01; Arbeitnehmerveranlagung (five years, FinanzOnline, antragslos) |

Wave 15 notes:
- **Austria is served inside the German pages**, not by `de-AT` copies, which would be near-duplicates.
- **Skipped for lack of verified export steps on the banks' own sites (2026-11-18):** Sparkasse (each Sparkasse is its own institute), DKB (only PDF export confirmed), ING Deutschland, George (only George Business documents the CSV dialog). Re-check before writing any of them.
- **Competitor facts are dated and vendor-sourced.** Finanzguru's site does not describe manual bookings, and its Plus price varies by user; never write "Finanzguru needs a bank connection" as a fact.
- The German landing title and H1 lead with "ohne Bankverbindung", and `/de/about/#impressum` is linked from every German footer.

## Article conventions (per piece)
- Frontmatter: `title` (<=60, keyword), `meta_description` (<=155), `target_keyword`, `slug`, `pair`, `lang`, **`date`** (`YYYY-MM-DD`).
- **`date` is REQUIRED on every new file and is the publication date** (ABA-394). It drives the newest-first order of the blog index, the visible date on each card, and `datePublished` in the article's JSON-LD. It is deliberately NOT derived from git: `git_date()` is the *last-commit* date, so a later edit to an old article would silently promote it to the top of the index and rewrite its publication date. Use the same `date` in all 9 language files of a topic.
- One H1, several H2/H3, a 3-4 question **FAQ** (auto-emits FAQPage schema).
- How-to topics: structured as numbered steps (no `HowTo` JSON-LD: deprecated by Google in 2023).
- 900-1300 words, natural transcreation per language (NOT machine translation), correct diacritics.
- Internal links: up to the pillar + 1-2 siblings in the same cluster (use `/blog/<lang>/<slug>/`).
- Mention AI Budget Assistant 2-3x with a soft CTA (ai-budget.pl / Google Play); avoid ad tone, emojis, em-dashes.

## Language rollout
- Each topic → all 9 languages (hreflang parity). Source written in EN, transcreated to pl + 7 others (same pipeline as the first 3 articles).
- After publishing: regenerate the blog (`build_blog.py`) + landing sitemap, deploy. The new URLs auto-enter the sitemap.

## Suggested execution
- **Batch A (start):** Wave 1 topics 1-3 (shared budget, envelope, 50/30/20) in all 9 languages = 27 articles. These are the highest-volume budgeting-basics + the USP topic.
- **Batch B:** Wave 1 topics 4-6 (best apps, emergency fund, subscriptions) = 27 articles.
- **Batch C:** Wave 2 (6 topics) = 54 articles.
- Alternatively, to validate first: write **PL + EN only** for Batch A (6 articles), check quality/indexing, then translate to the other 7.

## After each batch
- Edit the 3 pillar articles to add "Related guides" links down to the new cluster articles.
- Add a "From the blog" section on the landing linking the top new articles (internal links + discovery).
- **IndexNow needs no manual step** — `.github/workflows/web-deploy.yml` runs `scripts/indexnow-ping.sh` after every deploy, which diffs the pushed commit range, maps changed `site/**/index.html` files to their live URLs and POSTs them (verified accepted, HTTP 200, on the Wave-4 deploy). Do not re-add "ping IndexNow" as a manual follow-up.

Seasonal backlog with publish windows: `new-year` (late Dec). (`christmas` and `black-friday` shipped in Wave 11 above.) (`year-review`, originally slotted here for early Dec, shipped early as Wave 8's `wrapped` topic instead — see above.)
