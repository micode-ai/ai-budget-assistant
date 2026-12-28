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

Uploaded 2026-11-30 to the MiCode channel, unlisted, "not made for kids", titled
`AI Budget Assistant — <deck title>`. Set as each listing's *Video* and sent for review together
with the new screenshots the same day (18 changes: 9 listings × video + phone screenshots).
Managed publishing is on, so after approval the owner published them by hand in *Publishing
overview* — they do not go live on their own.

| Listing | File | URL |
|---|---|---|
| en-US (default) | promo-en.mp4 | https://www.youtube.com/watch?v=lzA4AXdBxDY |
| pl-PL | promo-pl.mp4 | https://www.youtube.com/watch?v=wko0zl0Y6tk |
| de-DE | promo-de.mp4 | https://www.youtube.com/watch?v=n_t6GQdI7Qo |
| es-ES | promo-es.mp4 | https://www.youtube.com/watch?v=pDFm2HC66I0 |
| fr-FR | promo-fr.mp4 | https://www.youtube.com/watch?v=y_0VLC_tTXY |
| ru-RU | promo-ru.mp4 | https://www.youtube.com/watch?v=Vfv1DGqjDkg |
| uk | promo-ua.mp4 | https://www.youtube.com/watch?v=NmG-8-xfb9o |
| be | promo-be.mp4 | https://www.youtube.com/watch?v=wJ89nofGZ6w |
| nl-NL | promo-nl.mp4 | https://www.youtube.com/watch?v=bO_ny_byKqQ |
| pt-PT | promo-pt.mp4 | https://www.youtube.com/watch?v=1yXDRirrEhY — uploaded, but Play has no pt-PT listing yet |
| pt-BR | promo-br.mp4 | not uploaded: YouTube's daily limit (10 videos for an unverified channel) |

Things learned doing it, for the next refresh:

- **Play has no pt-PT or pt-BR translation.** The listing languages are en-US, be, nl-NL, fr-FR,
  de-DE, pl-PL, ru-RU, es-ES, uk. Adding Portuguese means adding the translation (texts) first.
- **Before this refresh, translations had no screenshots of their own** — they inherited the
  en-US set (shown greyed out in the editor). Each now has its own localized set.
- **Upload screenshots one file at a time, and wait until each appears in the listing.** A
  multi-file upload lands in completion order, not file-name order; and a file sent while the
  previous one is still processing can be silently dropped.
- **The asset library is shared by every language** and the files have the same names in each,
  so never pick screenshots from the library by name — upload them from the language's folder.
- Each translation also has a *Spatial XR video* field with the same placeholder as *Video*;
  a URL in the XR field fails validation ("Video must be 360°, 180° or 3D").
- **Managed publishing is on:** after Google approves a change it waits in *Publishing overview* until someone
  presses Publish. DE_Listing covers Germany, Austria and Liechtenstein, not Switzerland: on 2026-12-29
  hl=de&gl=CH showed the English name, so a German reader there does not get the German text. Same for Luxembourg and Belgium.
  Those three belong to FR_Listing (Belgium, France, Luxembourg, Monaco, Switzerland), so German was added there
  on 2026-12-29 with the same text, screenshots and video (live the same day in all three). Change German in all three places.
- The review step asks for an *AI asset declaration*; answered "Don't label assets" (real app
  screenshots composed by scripts, no generated imagery).
- **Custom store listings override the main listing by COUNTRY, whatever the device language.**
  Eight exist (RU ×5 countries, PL, UA, SP, FR ×5, DE ×3, BY, NL). They were missed on
  2026-11-30, so anyone in Poland kept seeing the June screenshots and no video. Updated
  2026-12-02 (16 language versions × screenshots + video, 32 changes sent for review). RU_Listing
  has only an en-US slot holding Russian text, so it carries the `ru` set; the others carry `en`
  in en-US plus their own language. A refresh must update the main listing, its translations AND
  every custom listing. Check from outside with
  `play.google.com/store/apps/details?id=com.budget.assistant&hl=<lang>&gl=<country>`.
