# Help content pipeline

*Hub: [mobile-app](../mobile-app.md)*

## What this is

One set of markdown files, `user_docs/<lang>/NN-slug.md`, feeds two consumers: the in-app help
screen and the public help center at `ai-budget.pl/help`. Neither is written by hand — both are
generated, and the generated artifacts are committed.

## Entry points

- `user_docs/<lang>/NN-slug.md` — the source, eleven languages
- `scripts/generate-help-content.js` — builds the in-app bundle; its `SECTIONS` array
- `apps/mobile/src/help/sections.ts` — the in-app section registry
- `apps/mobile/src/help/content.ts` and `apps/mobile/src/help/content/<lang>.ts` — **generated**; never edit. `content.ts` holds only the types and `loadHelpContent(lang)`; each language's sections are their own module, read through `src/help/useHelpContent.ts`
- `apps/mobile/src/help/helpSearch.ts` — pure in-app search ranking (ABA-606)
- `apps/mobile/app/help/index.tsx`, `app/help/[id].tsx` — the in-app screens
- `docs/marketing/help/build_help.py` — builds the public site; its own `SECTIONS` list

## Key concepts

**Two generators, one source.** `npm run generate:help` produces the in-app `content.ts`;
`python docs/marketing/help/build_help.py` produces the public pages. The public build imports
`build_blog` and reuses its chrome, so help pages inherit the blog's header, footer, CSS and
language switcher for free.

**Public help center shape.** Pages live at `/help/<lang>/<slug>/` with a per-language index and a
`noindex` JS dispatcher at `/help/`. The slug is identical across languages, so hreflang pairs by
slug. Thin pages (under ~250 words) are emitted `noindex, follow` and dropped from the help sitemap.
Cross-document links written as `./NN-slug.md` become real `/help/<lang>/<slug>/` links.

**Extending an existing section needs no registration at all** — edit its nine markdown files and
re-run both generators. The registration dance below applies only to a brand-new section.
Mistaking the two is how a feature ships with no user documentation at all.

**In-app search (ABA-606).** `app/help/index.tsx` filters/ranks `helpContent[lang]` through
`searchHelpSections` — pure, no store, no API call, since the whole corpus is already in memory
for the detail screen. Three tiers, checked in order per section: title match, else description
match, else body match (which also renders a short matched-text snippet in place of the normal
description line). An empty/whitespace query returns every section unranked in its original
order — this is what makes clearing the search box restore the exact pre-search list with no
special-casing in the screen. Scoped to the current UI language only (`helpContent[lang]`, the
same set the screen already resolves) — no fallback to English hits, since every locale is a full
translation of the same section set, not a thinner one. Matching is plain case-insensitive
substring, deliberately not fuzzy — the corpus is small and local. Zero matches
renders an empty state with a button into the AI chat tab, since the app can usually answer the
same question conversationally.

## Invariants

**Help text is loaded per language, on demand.** One `content.ts` holding all eleven languages was ~8 MB of the web bundle, parsed on every cold start (perf audit, ABA-906). The loader's `import()` calls are what Metro splits into per-language web chunks — never import a `content/<lang>.ts` module statically from app code, or that language is back in the main bundle.

**Never edit `apps/mobile/src/help/content.ts` by hand.** It is overwritten on every
`npm run generate:help`.

**A NEW section must be registered in THREE places**, not two:
1. `scripts/generate-help-content.js` `SECTIONS`
2. `apps/mobile/src/help/sections.ts`
3. `docs/marketing/help/build_help.py`'s own hardcoded `SECTIONS`

Missing the third silently omits the section from the public site while the app shows it — that is
how `38-shopping-list` drifted out of sync until it was backfilled much later.

**Do not create `app/help.tsx`.** The route is served by `app/help/index.tsx`; a sibling file
shadows it.

**Edit all eleven locales.** `en`, `de`, `es`, `fr`, `pl`, `ru`, `ua`, `be`, `nl`, `pt` (Portugal), `br` (Brazil). Visible text uses
each language's real orthography — only slugs are ASCII. Nine German articles once shipped with
ASCII transliterations (`fuer`, `groesste`) in exactly the two fields Google renders.

**Re-run the landing build with its production environment after touching help**, because the apex
sitemap merges the help URLs:

```bash
npm run generate:help
python docs/marketing/help/build_help.py
LANDING_BASE= ROBOTS="index,follow,max-image-preview:large" python docs/marketing/landing/build_landing.py
```

The env-less default builds a `noindex` preview that will silently overwrite the committed
production site with the wrong robots directive and base path.

**`docs/marketing` is gitignored.** A newly generated file needs `git add -f` or it 404s in
production while looking fine locally. Force-add the generated files by path, never a whole
directory: `-f` overrides every ignore rule, so `git add -f docs/marketing/help` also tracks the
`__pycache__/*.pyc` the build leaves behind.

**CSS is inlined per page**, so editing it re-touches every committed HTML file on regenerate —
expect a large, boring diff and check it is only that.

## Chat help index (ABA-844)

`generate-help-content.js` also writes `apps/api/src/modules/ai/help/help-index.json`, the chunked plain-text copy read by the chat's `search_help` tool (see `chat-architecture.md`). It is regenerated by the same `npm run generate:help`; commit it with the user docs.

The chunker splits each article on its `##`/`###` headings, and it must split lines on `/\r?\n/`: `user_docs/` is checked out with CRLF on Windows, and a plain `'\n'` split left a `\r` on every line, so the heading regex never matched and every article shipped as one heading-less chunk. The tool returns at most ~700 characters of the best chunk, so the model saw only each article's intro, never the steps. `help-search.util.spec.ts` now asserts the committed index has heading chunks and no `\r`.

## Known gaps

- The three `SECTIONS` lists are parallel arrays that must be kept in sync by hand; nothing checks
  them against each other.
- Regenerating the public site picks up any markdown committed since the last build, so a help
  commit can carry unrelated content that was never rebuilt. Worth saying so in the commit message.

## History

ABA-284 (the public help center) · ABA-288 (mobile rendering: portrait screenshots overflow without
the shared `article img` constraint) · ABA-342 (help↔blog internal linking, real `lastmod` dates) ·
ABA-366 (PageSpeed and contrast pass) · ABA-606 (in-app search bar over the article list —
in-app only, public help center search deferred as a separate idea).
