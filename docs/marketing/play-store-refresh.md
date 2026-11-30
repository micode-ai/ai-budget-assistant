# Google Play listing refresh — screenshots and promo video

The "unique features" set: the same story and order as the homepage feature deck
(`landing/deck_copy.py`), for all 11 store listings. Everything is generated from the repo;
nothing here needs editing by hand.

## What is ready

| Asset | Where | Built by |
|---|---|---|
| Phone screenshots, 1080×1920 PNG, 7 per language (8 once the Android auto-capture shot exists) | `feature_graphics/play/<lang>/01-…png` … | `scripts/build_play_screens.py` |
| Promo video, 1920×1080 MP4, ~44 s, silent | `feature_graphics/play/video/promo-<lang>.mp4` | `scripts/build_play_video.py` |

Order: receipt split by category → safe to spend today → personal inflation → AI chat command →
group settle-up → family feed / purchase voting → bank statement import. The source phone shots
are `feature_graphics/by-language/<lang>/08-…14-…jpg` (web build, seeded demo data, light theme).

Rebuild after changing copy or shots (repo root):

```bash
python docs/marketing/scripts/build_play_screens.py   # all 11, or: ... pl en
python docs/marketing/scripts/build_play_video.py     # all 11, ~35 s per language
```

Language folder → Play listing: `en` en-US (default), `pl` pl-PL, `de` de-DE, `es` es-ES,
`fr` fr-FR, `ru` ru-RU, `ua` uk-UA, `be` be, `nl` nl-NL, `pt` pt-PT, `br` pt-BR.

## Uploading (owner, or a local Claude Code session with the Chrome extension)

The cloud session that built these has no access to Play Console or YouTube.

1. **YouTube** — upload each `promo-<lang>.mp4` (unlisted is enough; Play only needs the link).
   Requirements Play checks: embeddable, not age-restricted, no ads/monetization, not a playlist
   or channel link. Title e.g. `AI Budget Assistant — <deck title in that language>`.
2. **Play Console** → AI Budget Assistant → *Grow users → Store presence → Main store listing*
   (and each *Translations* language):
   - *Video*: paste that language's YouTube URL.
   - *Phone screenshots*: delete the old set (01-home … 07-subscriptions, June 2026), upload
     `feature_graphics/play/<lang>/*.png` in file-name order.
   - Save → *Send for review*. Listing changes go through review like a release.
3. Afterwards record the YouTube URLs here, so the next refresh replaces rather than duplicates.

## Still open

- **Android auto-capture shot.** The web build cannot show it. A real capture from an Android
  phone (an expense created from a bank push) saved as `feature_graphics/by-language/<lang>/00-autocapture.jpg`
  is picked up automatically as screenshot 01 by `build_play_screens.py`.
- The video has no sound on purpose: Play autoplays the preview muted.

## YouTube links

| Listing | URL |
|---|---|
| (none yet) | |
