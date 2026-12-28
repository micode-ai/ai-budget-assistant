# -*- coding: utf-8 -*-
"""
Build static, crawlable, MULTILINGUAL HTML blog pages from the SEO markdown.

ai-budget.pl apex is a static landing; this blog lives at /blog and shares the
landing's header (brand + language dropdown + Log in -> app.ai-budget.pl) and
footer (MiCode Sp. z o.o. logo).

SEO-safe i18n: each language at /blog/<lang>/<slug>/ + /blog/<lang>/; hreflang
pairs articles by the `pair` frontmatter key (x-default = en); sitemap lists every
language URL; /blog/ is a noindex JS dispatcher (navigator.language) NOT in sitemap.

Sources: docs/marketing/seo/*.md (pl) + docs/marketing/seo/<lang>/*.md (en/de/...);
lang/pair/slug come from frontmatter. Run: python build_blog.py
"""
import os, re, json, html, glob, shutil, subprocess, urllib.parse
import markdown as md_lib
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "site")
SITE = "https://ai-budget.pl"
APP = "https://app.ai-budget.pl"
PLAY = "https://play.google.com/store/apps/details?id=com.budget.assistant"
COMPANY = "MiCode Sp. z o.o."  # as mi-code.pl and Wikidata Q141551004 spell it (ABA-674)
COMPANY_URL = "https://mi-code.pl/"
YEAR = "2026"
# Startup Fame "Featured" badge (verification requires a link to https://startupfa.me).
# The image is SELF-HOSTED (docs/marketing/landing/assets/, copied to /assets/ by copy_assets)
# because startupfa.me does not serve it to a cross-origin <img> from our pages: the request
# HANGS rather than erroring (measured: Image() timeout, fetch "Failed to fetch", and curl
# exit 000 unless a full browser header set is sent -- their bot protection catching the
# hotlink), so the badge was silently blank in production while the other four loaded fine.
# Only their VERIFICATION link matters, and that is the href, so rehosting the artwork is safe.
# The other four stay remote on purpose: PeerPush's changes with launch status and Fazier's is
# API-generated, so self-hosting those would freeze a badge that is meant to update.
# Root-relative like build_blog.py's own /assets/mi_code_logo.svg, so one string works from all
# three sites on the apex; it deliberately ignores LANDING_BASE (only the local preview build
# sets that, and there the file 404s rather than being wrong).
# Every directory badge carries rel="nofollow noopener" (ABA-687): a badge given in exchange for a
# listing is a reciprocal link under Google's link-spam policy, and these sit in the footer of every
# page. The listing's link to us is what we want; ours back to them must not pass ranking signals.
STARTUP_FAME_BADGE = (
    '<a href="https://startupfa.me/s/ai-budget?utm_source=ai-budget.pl" target="_blank" rel="nofollow noopener">'
    '<img class="b-sf" src="/assets/startup-fame-badge.webp" '
    'alt="AI Budget - Featured on Startup Fame" width="108" height="34" loading="lazy"></a>'
)
PEERPUSH_BADGE = (
    '<a href="https://peerpush.com/p/ai-budget-assistant" target="_blank" rel="nofollow noopener">'
    '<img class="b-pp" src="https://peerpush.com/p/ai-budget-assistant/badge.png" '
    'alt="AI Budget Assistant on PeerPush" width="120" height="34" loading="lazy"></a>'
)
# Best AI Brands "Featured On" badge -- their own "Copy Light Badge" markup, verbatim apart
# from rel="noopener" (the href is what the directory verifies, so do not tag it). Light
# variant because our footer is #fafafb; self-contained inline CSS, so no extra image request
# and no CLS, and it renders exactly 54px tall under the global *{box-sizing:border-box},
# matching the Startup Fame badge beside it. Their third option, the "image badge", is a
# 512x512 square app icon at width=250 -- a logo, not a badge -- so it is deliberately unused.
BEST_AI_BRANDS_BADGE = (
    '<a href="https://bestaibrands.com/ai-budget-assistant" target="_blank" rel="nofollow noopener" '
    'style="text-decoration:none;">'
    '<div style="display:inline-flex;flex-direction:column;align-items:center;background:#fff;'
    'border:1px solid #eee;border-radius:12px;padding:8px 32px;height:54px;'
    'justify-content:center;font-family:sans-serif;'
    'box-shadow:0 10px 15px -3px rgba(0,0,0,0.1);">'
    '<div style="font-size:8px;color:#999;font-weight:bold;text-transform:uppercase;'
    'letter-spacing:0.2em;line-height:1;margin-bottom:4px;white-space:nowrap;">Featured On</div>'
    '<div style="font-size:14px;font-weight:bold;color:#000;letter-spacing:-0.01em;'
    'line-height:1;white-space:nowrap;">bestaibrands.com</div></div></a>'
)
# Firsto "Find us on Firsto" badge. href + src verbatim from their snippet (the href is what
# the directory verifies); presentation follows this row's conventions rather than their inline
# style -- a scoped .b-fo class, rel="noopener", loading="lazy", and no title duplicating alt.
# 111x43, NOT the 111x42 their snippet states: the SVG's own viewBox is 0 0 111 43, so 42 would
# squash it by a pixel. Do not "correct" it back.
FIRSTO_BADGE = (
    '<a href="https://firsto.co/projects/ai-budget-assistant" target="_blank" rel="nofollow noopener">'
    '<img class="b-fo" src="https://firsto.co/images/badges/find-us-on-firsto.svg" '
    'alt="AI Budget Assistant | Firsto Launch" width="88" height="34" loading="lazy"></a>'
)
# Fazier "Featured on Fazier" badge. Their API renders whichever badge_type you ask for, and
# they offer two for one launch URL -- badge_type=launched (103x44) and =featured (182x43); we
# show only the FEATURED one, since both link to the same page so a second badge adds nothing
# to the verification and only doubles the Fazier row. theme=light because the footer ground is
# #fafafb. href + src verbatim, INCLUDING the double slash in /api/v1//public that their own
# snippet emits (checked: the single-slash URL returns a byte-identical SVG, so this is only
# fidelity, not a dependency) -- but the query separator is written &amp; because this string is
# emitted into HTML. 182x43 is the SVG's own viewBox; their snippet's bare width=250 upscales it
# to 250x59 and states no height at all, so it would also shift layout while loading.
FAZIER_BADGE = (
    '<a href="https://fazier.com/launches/ai-budget.pl" target="_blank" rel="nofollow noopener">'
    '<img class="b-fz" src="https://fazier.com/api/v1//public/badges/launch_badges.svg'
    '?badge_type=featured&amp;theme=light" '
    'alt="AI Budget Assistant on Fazier" width="144" height="34" loading="lazy"></a>'
)
# Launchstag "Featured on Launchstag" badge. The href is their LISTING url, taken from the
# snippet in their own dashboard -- their listing path scheme is /p/tool-<epoch-ms>, which is
# unguessable, and every other path on that host (including a deliberately invented one) is a
# soft-404 serving the generic homepage, so it can only ever come from the dashboard. Their
# "Verify badge" step looks for this snippet on a public page of ours, so the bare domain we
# first shipped (ABA-526, copied from a pre-claim snippet) would not have satisfied it.
# 198x62 is their stated size and matches the viewBox exactly -- the file declares width=396
# height=124, i.e. a clean 2x of viewBox 0 0 198 62, so 198x62 is the 1x logical size; it is
# then rendered at the row's uniform height by .b-ls (see the .f-badge CSS).
# badge-light.svg because the footer ground is #fafafb; a badge-dark.svg exists too.
LAUNCHSTAG_BADGE = (
    '<a href="https://launchstag.com/p/tool-1789044587266" target="_blank" rel="nofollow noopener">'
    '<img class="b-ls" src="https://launchstag.com/badge-light.svg" '
    'alt="AI Budget Assistant - Featured on Launchstag" width="109" height="34" '
    'loading="lazy"></a>'
)
# Uneed "Launching Soon" badge. Temporary by nature -- it stops being true once the
# launch happens, unlike the six "featured on" badges around it, so it is the first
# candidate to remove when the row next needs room.
# The two files Uneed offers are named for the SITE theme they suit, not for their own
# colour: EMBED3.png is a WHITE badge for a dark site, EMBED3B.png is a DARK badge for a
# light one (measured: dominant fill luma 256 vs 24). Our footer ground is #fafafb, so
# EMBED3B is the one. Their snippet ships an inline style="width:250px" with no height,
# which is dropped here for a scoped class plus real width/height attributes, the same
# treatment every other badge in this row gets (no CLS, no inline style).
# 582x152 native, rendered at the row's uniform height by .b-un.
UNEED_BADGE = (
    '<a href="https://www.uneed.best/tool/ai-budget-assistant" target="_blank" rel="nofollow noopener">'
    '<img class="b-un" src="https://www.uneed.best/EMBED3B.png" '
    'alt="AI Budget Assistant - Launching Soon on Uneed" width="130" height="34" '
    'loading="lazy"></a>'
)

# tools.cafe "Featured on tools.cafe" badge. href verbatim from their snippet (the href is what
# the directory verifies); presentation follows this row's conventions rather than their inline
# width/height -- a scoped .b-tc class, rel="noopener", loading="lazy", no title duplicating alt.
# 256x80 is the SVG's OWN viewBox (aspect 3.2); their snippet states 180x54, i.e. aspect 3.333,
# which would stretch it by ~4px of width at our height. Do not "correct" it back to 180x54.
# light.svg because the footer ground is #fafafb -- the file's own plate is #FBF8F4. Unlike
# Startup Fame it serves fine cross-origin under a plain request, so it stays remotely hosted
# and needs no test -f deploy guard.
# !! UNVERIFIED LISTING (ABA-543): at the time of writing this href returns HTTP 404, byte-for-byte
# the same 11.4KB shell as a deliberately invented tool id, and our product is absent from all 336
# URLs of their sitemap -- in which EVERY public listing uses a NAME slug (/p/frame) rather than the
# /p/tool-<epoch-ms> form their dashboard emits, so the published URL is likely to differ. A real
# listing (/p/frame) answers 200/69KB, so this is not merely their shell 404ing. Confirm the live
# URL before this reaches production: a badge linking to a 404 is worse than no badge (the ABA-487
# rule that deleted the placeholder App Store link).
TOOLS_CAFE_BADGE = (
    '<a href="https://tools.cafe/p/tool-1789322958894" target="_blank" rel="nofollow noopener">'
    '<img class="b-tc" src="https://tools.cafe/b/light.svg" '
    'alt="AI Budget Assistant - Featured on tools.cafe" width="109" height="34" '
    'loading="lazy"></a>'
)

# Sell With Boost "Listed on SWB" badge. Their snippet's href is their BARE DOMAIN, not a listing
# URL -- unusually, that is all they give: their listings are name-slugged (/scrappier answers 200,
# an invented slug 404s) but we are in none of their 1590 sitemap URLs and no slug of ours resolves,
# so there is no per-listing URL to point at yet. Kept verbatim because the href is what a directory
# verifies; unlike the tools.cafe href it is at least a live 200 page rather than a 404.
# rel is OUR "noopener", not their "noopener noreferrer": every other badge in this row uses it, and
# noreferrer would hide from SWB that the click came from ai-budget.pl -- which is the one signal
# that might get us listed. alt and sizing follow this row's conventions over their inline style.
# 160x40 native. NOTE it carries NO viewBox, so the usual expectation is that it will not scale and
# will clip when CSS-sized -- MEASURED IN CHROME AND THAT IS WRONG: an <img> applies the default
# sizing algorithm and scales it cleanly at 34px (and at 29px). Do not "fix" this by self-hosting a
# viewBox-patched copy; nothing is broken.
SELL_WITH_BOOST_BADGE = (
    '<a href="https://sellwithboost.com" target="_blank" rel="nofollow noopener">'
    '<img class="b-swb" src="https://sellwithboost.com/badge/listing.svg" '
    'alt="AI Budget Assistant - Listed on Sell With Boost" width="136" height="34" '
    'loading="lazy"></a>'
)
# Lifto "Featured on Lifto" badge. The vendor ships featured-dark.svg and
# featured-light.svg, and unlike Uneed — whose file names describe the SITE theme —
# these describe the badge's OWN artwork: -dark is a #09090B card, -light a #FFFFFF
# one (checked, they differ only in that one fill). The footer ground is #fafafb, so
# the DARK file is the legible one; the light card on near-white would read as nothing
# but its orange 1.5px stroke. Their snippet says rel="noopener noreferrer" and
# width=200 height=54; this row drops noreferrer (so Lifto can see the click came from
# ai-budget.pl, which is what gets a listing verified) and scales to the row's uniform
# 34px — 126px is 200/54 at that height, and the file carries a matching viewBox.
LIFTO_BADGE = (
    '<a href="https://liftoapp.com/product/ai-budget-assistant" target="_blank" rel="nofollow noopener">'
    '<img class="b-lf" src="https://liftoapp.com/badges/featured-dark.svg" '
    'alt="AI Budget Assistant - Featured on Lifto" width="126" height="34" '
    'loading="lazy"></a>'
)
# AlphaShot "Featured on AlphaShot" badge. href verbatim from their snippet, UTM tags included
# (the href is what the directory verifies); '&' written '&amp;' because this is emitted into HTML.
# Presentation follows this row's conventions over their inline width/height: a scoped .b-as
# class, loading="lazy". 207x54 matches the SVG's own viewBox, so 130px is 207/54 at 34px. The
# image is API-generated (it renders a live upvote count) and is served with
# Access-Control-Allow-Origin: *, so it stays remotely hosted -- self-hosting would freeze it.
ALPHASHOT_BADGE = (
    '<a href="https://alphashot.com/products/ai-budget-assistant?utm_source=alphashot'
    '&amp;utm_medium=badge&amp;utm_campaign=embed" target="_blank" rel="nofollow noopener">'
    '<img class="b-as" src="https://alphashot.com/badge/ai-budget-assistant.svg" '
    'alt="AI Budget Assistant - Featured on AlphaShot" width="130" height="34" '
    'loading="lazy"></a>'
)

# Two entities, two sets of profiles. The app's own channels identify the SoftwareApplication;
# the company is identified by its own site and GitHub org. Mixing them made the Organization
# node claim the app's Telegram channels, and gave AI engines no way to tie it to the MiCode
# described on mi-code.pl (which spells the name "MiCode Sp. z o.o.").
APP_SAMEAS = [
    "https://www.facebook.com/profile.php?id=61570771625318",
    "https://t.me/aibudgetassistant",
    "https://t.me/aibudgetassistantEn",
    "https://t.me/aibudgetassistantBy",
    "https://play.google.com/store/apps/details?id=com.budget.assistant",
    "https://www.wikidata.org/wiki/Q141551014",
]
ORG_SAMEAS = ["https://mi-code.pl/", "https://github.com/micode-ai",
              "https://www.instagram.com/micode.development/",
              "https://www.wikidata.org/wiki/Q141551004"]
ORG_ALT_NAMES = ["MICODE sp. z o.o.", "MiCode"]
ORG_TAX_ID = "5833510147"  # NIP, as published on mi-code.pl
GA_ID = "G-WMEFHYETVX"
CONSENT = {
 "en": ("We use cookies to measure traffic and improve the site.", "Accept", "Decline"),
 "pl": ("Używamy plików cookie do analizy ruchu i ulepszania strony.", "Akceptuję", "Odrzuć"),
 "de": ("Wir verwenden Cookies, um den Traffic zu messen und die Seite zu verbessern.", "Akzeptieren", "Ablehnen"),
 "es": ("Usamos cookies para medir el tráfico y mejorar el sitio.", "Aceptar", "Rechazar"),
 "fr": ("Nous utilisons des cookies pour mesurer le trafic et améliorer le site.", "Accepter", "Refuser"),
 "ru": ("Мы используем файлы cookie для анализа трафика и улучшения сайта.", "Принять", "Отклонить"),
 "ua": ("Ми використовуємо файли cookie для аналізу трафіку та покращення сайту.", "Прийняти", "Відхилити"),
 "be": ("Мы выкарыстоўваем файлы cookie для аналізу трафіку і паляпшэння сайта.", "Прыняць", "Адхіліць"),
 "nl": ("We gebruiken cookies om verkeer te meten en de site te verbeteren.", "Accepteren", "Weigeren"),
 "pt": ("Utilizamos cookies para medir o tráfego e melhorar o site.", "Aceitar", "Recusar"),
 "br": ("Usamos cookies para medir o tráfego e melhorar o site.", "Aceitar", "Recusar"),
}
MORE = {"en": "Learn more", "pl": "Więcej", "de": "Mehr", "es": "Más", "fr": "En savoir plus",
        "ru": "Подробнее", "ua": "Докладніше", "be": "Падрабязней", "nl": "Meer",
        "pt": "Saber mais", "br": "Saiba mais"}
LEGAL_BASE = "https://micode-ai.github.io/ai-budget-assistant"
LEGAL_LABELS = {
 "en": ("Privacy", "Terms", "Cookies"), "pl": ("Prywatność", "Regulamin", "Cookie"),
 "de": ("Datenschutz", "AGB", "Cookies"), "es": ("Privacidad", "Términos", "Cookies"),
 "fr": ("Confidentialité", "Conditions", "Cookies"), "ru": ("Конфиденциальность", "Условия", "Cookie"),
 "ua": ("Конфіденційність", "Умови", "Cookie"), "be": ("Прыватнасць", "Умовы", "Cookie"),
 "nl": ("Privacy", "Voorwaarden", "Cookies"),
 "pt": ("Privacidade", "Termos", "Cookies"), "br": ("Privacidade", "Termos", "Cookies")}
def priv_url(lang):
    return "/privacy/" if lang == "pl" else "/en/privacy/"
def terms_url(lang):
    return "/terms/" if lang == "pl" else "/en/terms/"
def cookies_url(lang):
    return "/cookies/" if lang == "pl" else "/en/cookies/"
def about_url(lang):
    return "/about/" if lang == "pl" else f"/{lang}/about/"
def dev_url(lang):
    # the "API for developers" page (ABA-710), generated by build_landing.py
    return "/developers/" if lang == "pl" else f"/{lang}/developers/"
DEV_LABELS = {"en": "API for developers", "pl": "API dla deweloperów", "de": "API für Entwickler",
              "es": "API para desarrolladores", "fr": "API pour développeurs",
              "ru": "API для разработчиков", "ua": "API для розробників",
              "be": "API для распрацоўшчыкаў", "nl": "API voor ontwikkelaars",
              "pt": "API para programadores", "br": "API para desenvolvedores"}
def home_url(lang):
    # language-matched landing home: pl at apex /, others at /<lang>/ (mirrors landing lp())
    return "/" if lang == "pl" else f"/{lang}/"
def blog_url(lang):
    """The blog index for a language. A language with no articles yet (pt, br) gets no
    /blog/<lang>/ page at all, so every link to it from the landing, help and llms files goes
    to the English blog (x-default) instead of a 404. It switches over by itself as soon as
    the first article in that language exists."""
    return f"/blog/{lang}/" if blog_has_lang(lang) else f"/blog/{DEFAULT_LANG}/"
def blog_has_lang(lang):
    return any(l == lang for l, _ in blog_index())
ABOUT_LABELS = {"en": "About", "pl": "O nas", "de": "Über uns", "es": "Acerca de", "fr": "À propos",
                "ru": "О нас", "ua": "Про нас", "be": "Пра нас", "nl": "Over ons",
                "pt": "Sobre nós", "br": "Sobre nós"}
HELP_LABELS = {"en": "Help", "pl": "Pomoc", "de": "Hilfe", "es": "Ayuda", "fr": "Aide",
               "ru": "Помощь", "ua": "Довідка", "be": "Дапамога", "nl": "Help",
               "pt": "Ajuda", "br": "Ajuda"}
PUBLISH_DATE = "2026-06-19"
DEFAULT_LANG = "en"  # x-default
LOCALE = {"pl": "pl_PL", "en": "en_US", "de": "de_DE", "es": "es_ES", "fr": "fr_FR",
          "ru": "ru_RU", "ua": "uk_UA", "be": "be_BY", "nl": "nl_NL",
          "pt": "pt_PT", "br": "pt_BR"}
LANG_NAMES = {"pl": "Polski", "en": "English", "de": "Deutsch", "es": "Español", "fr": "Français",
              "ru": "Русский", "ua": "Українська", "be": "Беларуская", "nl": "Nederlands",
              "pt": "Português (Portugal)", "br": "Português (Brasil)"}

# "ua" is our internal key + URL segment, but it is a COUNTRY code; the valid ISO 639-1
# language tag for Ukrainian is "uk". Emit bcp47(lang) for <html lang>, hreflang and
# JSON-LD inLanguage only — never for dict lookups or URL paths (which stay /ua/).
# Same for the two Portuguese variants: internal `pt`/`br` (paths /pt/, /br/), tags pt-PT/pt-BR.
# A bare "br" must never reach a lang/hreflang attribute — it is the tag for Breton.
BCP47 = {"ua": "uk", "pt": "pt-PT", "br": "pt-BR"}
def bcp47(l):
    return BCP47.get(l, l)

# visible "Updated <date>" byline label per language
UPDATED = {"en": "Updated", "pl": "Zaktualizowano", "de": "Aktualisiert", "es": "Actualizado",
           "fr": "Mis à jour", "ru": "Обновлено", "ua": "Оновлено", "be": "Абноўлена", "nl": "Bijgewerkt",
           "pt": "Atualizado", "br": "Atualizado"}

_date_cache = {}
def git_date(path, fallback=PUBLISH_DATE):
    """Last git commit date (YYYY-MM-DD) of a source file, for accurate sitemap <lastmod>
    and Article dateModified. Falls back to PUBLISH_DATE if git is unavailable / untracked.
    Deterministic (no wall-clock), so regenerating without content changes is a no-op diff."""
    if not path:
        return fallback
    if path in _date_cache:
        return _date_cache[path]
    d = fallback
    try:
        r = subprocess.run(["git", "log", "-1", "--format=%cs", "--", path],
                           cwd=os.path.dirname(os.path.abspath(path)) or ".",
                           capture_output=True, text=True, timeout=5)
        s = (r.stdout or "").strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
            d = s
    except Exception:
        pass
    _date_cache[path] = d
    return d

# The person who writes the guides: a named author is an E-E-A-T signal Google and answer
# engines weigh on money topics, where "author: Organization" reads as anonymous. One stable
# @id, referenced from every article and described once on the about page (build_landing.py
# renders AUTHOR_BIO there under #author).
AUTHOR = {"name": "Mikhail Peraviortkin", "jobTitle": "Founder",
          "sameAs": ["https://www.linkedin.com/in/mikhailperaviortkin/", "https://github.com/micode-ai"]}
AUTHOR_ID = f"{SITE}/#author"
def author_url(lang):
    return f"{SITE}{about_url(lang)}#author"
AUTHOR_BIO = {
    "en": "Mikhail Peraviortkin is the founder of MiCode Sp. z o.o., the company behind AI Budget Assistant, and writes the guides on this blog.",
    "pl": "Mikhail Peraviortkin jest założycielem MiCode Sp. z o.o., firmy, która tworzy AI Budget Assistant, i autorem poradników na tym blogu.",
    "de": "Mikhail Peraviortkin ist Gründer von MiCode Sp. z o.o., dem Unternehmen hinter AI Budget Assistant, und schreibt die Ratgeber in diesem Blog.",
    "es": "Mikhail Peraviortkin es el fundador de MiCode Sp. z o.o., la empresa que desarrolla AI Budget Assistant, y escribe las guías de este blog.",
    "fr": "Mikhail Peraviortkin est le fondateur de MiCode Sp. z o.o., la société qui développe AI Budget Assistant, et rédige les guides de ce blog.",
    "ru": "Mikhail Peraviortkin — основатель MiCode Sp. z o.o., компании, которая создаёт AI Budget Assistant, и автор руководств в этом блоге.",
    "ua": "Mikhail Peraviortkin — засновник MiCode Sp. z o.o., компанії, що створює AI Budget Assistant, і автор посібників у цьому блозі.",
    "be": "Mikhail Peraviortkin — заснавальнік MiCode Sp. z o.o., кампаніі, якая стварае AI Budget Assistant, і аўтар дапаможнікаў у гэтым блогу.",
    "nl": "Mikhail Peraviortkin is de oprichter van MiCode Sp. z o.o., het bedrijf achter AI Budget Assistant, en schrijft de gidsen op deze blog.",
    "pt": "Mikhail Peraviortkin é o fundador da MiCode Sp. z o.o., a empresa que desenvolve o AI Budget Assistant, e escreve os guias deste blog.",
    "br": "Mikhail Peraviortkin é o fundador da MiCode Sp. z o.o., a empresa que desenvolve o AI Budget Assistant, e escreve os guias deste blog.",
}
AUTHOR_LABEL = {"en": "Author", "pl": "Autor", "de": "Autor", "es": "Autor", "fr": "Auteur",
                "ru": "Автор", "ua": "Автор", "be": "Аўтар", "nl": "Auteur",
                "pt": "Autor", "br": "Autor"}
def author_node(lang="en"):
    return {"@type": "Person", "@id": AUTHOR_ID, "name": AUTHOR["name"],
            "url": author_url(lang), "jobTitle": AUTHOR["jobTitle"], "sameAs": AUTHOR["sameAs"],
            "description": AUTHOR_BIO.get(lang, AUTHOR_BIO["en"]),
            "worksFor": {"@id": f"{SITE}/#organization"}}

def org_node():
    """Shared Organization entity with a stable @id so every page references one node
    (better Knowledge-Graph / AI-engine entity consolidation than ~500 inline duplicates)."""
    return {"@type": "Organization", "@id": f"{SITE}/#organization", "name": COMPANY,
            "alternateName": ORG_ALT_NAMES, "taxID": ORG_TAX_ID,
            "founder": {"@id": f"{SITE}/#author"},
            "url": COMPANY_URL, "sameAs": ORG_SAMEAS,
            "logo": {"@type": "ImageObject", "url": f"{SITE}/assets/mi_code_logo.svg",
                     "width": 512, "height": 512}}

# Cross-link blog <-> help so deep help pages gain inbound internal links (helps the
# "Crawled - currently not indexed" cohort: give low-authority pages more internal PageRank).
# blog article (by `pair`) -> the primary help section slug it maps to:
PAIR_TO_HELP = {
    "budget": "budgets", "expenses": "expenses-and-income", "saving": "savings-goals",
    "shared-budget": "accounts", "envelope": "budgets", "rule-503020": "budgets",
    "best-apps": "getting-started", "emergency-fund": "savings-goals",
    "subscriptions": "subscription-manager", "groceries": "shopping-list",
    "categories": "reference-data", "debt": "debts-and-loans", "bank-import": "bank-import",
    "family": "family-feed", "ai-budget": "ai-chat", "inflation": "personal-inflation-index",
    "expense-map": "expense-map", "split-bill": "receipt-split", "receipts": "voice-and-receipt",
    "auto-capture": "expenses-and-income", "school": "budgets",
    "tax-refund": "savings-goals", "student-budget": "budgets",
    **{f"import-{b}": "bank-import" for b in ("revolut", "mbank", "pko", "ing", "millennium", "pekao", "alior", "erste", "velobank", "bnp-paribas", "n26",
                                               "sparkasse", "volksbank", "dkb", "ing-de", "comdirect", "commerzbank")},
}

# Pillar -> its cluster children. Single source of truth for BOTH the generated pillar
# down-links (build_pillar_links.py imports this) and the blog index category filter.
# A `pair` missing from every list gets no category chip and no pillar down-link, so add
# new topics here.
CLUSTERS = {
    "budget": ["shared-budget", "envelope", "rule-503020", "categories", "family", "ai-budget", "school", "irregular-income", "student-budget"],
    "expenses": ["bank-import", "best-apps", "expense-map", "auto-capture", "receipts", "split-bill", "app-abandonment", "switch-apps", "excel-budget", "free-app",
                 "vs-monefy", "vs-wallet", "vs-ynab", "vs-moneymanager",
                 "import-revolut", "import-mbank", "import-pko", "import-ing", "import-millennium", "import-pekao", "import-alior", "import-erste", "import-velobank", "import-bnp-paribas", "import-n26",
                 "import-sparkasse", "import-volksbank", "import-dkb", "import-ing-de", "import-comdirect", "import-commerzbank",
                 "no-bank-link"],
    "saving": ["groceries", "emergency-fund", "subscriptions", "debt", "inflation", "wrapped", "inflation-shield", "rate-alert", "multi-currency", "christmas", "black-friday", "tax-refund", "live-on-2000"],
}
def category_of(pair):
    """The pillar a topic belongs to; a pillar is its own category."""
    if pair in CLUSTERS:
        return pair
    for pillar, children in CLUSTERS.items():
        if pair in children:
            return pillar
    return None

# Blog index listing labels (mirrors the mi-code blog listing: date, reading time, filter chips).
READ_MIN = {"en": "{n} min read", "pl": "{n} min czytania", "de": "{n} Min. Lesezeit",
            "es": "{n} min de lectura", "fr": "{n} min de lecture", "ru": "{n} мин чтения",
            "ua": "{n} хв читання", "be": "{n} хв чытання", "nl": "{n} min leestijd",
            "pt": "{n} min de leitura", "br": "{n} min de leitura"}
READ_ARTICLE = {"en": "Read the article", "pl": "Czytaj artykuł", "de": "Artikel lesen",
                "es": "Leer el artículo", "fr": "Lire l'article", "ru": "Читать статью",
                "ua": "Читати статтю", "be": "Чытаць артыкул", "nl": "Lees het artikel",
                "pt": "Ler o artigo", "br": "Ler o artigo"}
CAT_ALL = {"en": "All", "pl": "Wszystkie", "de": "Alle", "es": "Todos", "fr": "Tous",
           "ru": "Все", "ua": "Усі", "be": "Усе", "nl": "Alle", "pt": "Todos", "br": "Todos"}
CAT_LABELS = {
    "budget": {"en": "Budgeting", "pl": "Budżet", "de": "Budget", "es": "Presupuesto",
               "fr": "Budget", "ru": "Бюджет", "ua": "Бюджет", "be": "Бюджэт", "nl": "Budget",
               "pt": "Orçamento", "br": "Orçamento"},
    "expenses": {"en": "Expenses", "pl": "Wydatki", "de": "Ausgaben", "es": "Gastos",
                 "fr": "Dépenses", "ru": "Расходы", "ua": "Витрати", "be": "Выдаткі", "nl": "Uitgaven",
                 "pt": "Despesas", "br": "Gastos"},
    "saving": {"en": "Saving", "pl": "Oszczędzanie", "de": "Sparen", "es": "Ahorro",
               "fr": "Épargne", "ru": "Сбережения", "ua": "Заощадження", "be": "Ашчаджэнне",
               "nl": "Sparen", "pt": "Poupança", "br": "Economia"},
}
HELP_CTA = {"en": "Step-by-step guide in the Help center", "pl": "Poradnik krok po kroku w Centrum pomocy",
            "de": "Schritt-für-Schritt-Anleitung im Hilfebereich", "es": "Guía paso a paso en el Centro de ayuda",
            "fr": "Guide pas à pas dans le centre d'aide", "ru": "Пошаговая инструкция в Справке",
            "ua": "Покрокова інструкція в Довідці", "be": "Пакрокавая інструкцыя ў Даведцы",
            "nl": "Stapsgewijze gids in het Helpcentrum",
            "pt": "Guia passo a passo no Centro de ajuda", "br": "Guia passo a passo na Central de ajuda"}

I18N = {
 "en": {"home": "Home", "blog": "Blog", "login": "Log in",
   "blogTitle": "Personal finance blog | AI Budget Assistant",
   "blogDesc": "Practical guides on budgeting, expense tracking and saving money with an AI assistant.",
   "blogH1": "Personal Finance Blog", "blogIntro": "Guides on personal finance, budgeting and saving money.",
   "related": "Related articles", "ctaTitle": "Manage your money with AI",
   "ctaText": "Add expenses by voice or a photo of a receipt, track budgets and savings, together with your family. Start free.",
   "btnWeb": "Open the app", "btnPlay": "Get it on Google Play",
   "footer": "AI Budget Assistant - all-in-one finance app with an AI assistant.", "rights": "All rights reserved."},
 "pl": {"home": "Strona główna", "blog": "Blog", "login": "Zaloguj się",
   "blogTitle": "Blog o budżecie domowym i oszczędzaniu | AI Budget Assistant",
   "blogDesc": "Praktyczne poradniki: jak prowadzić budżet domowy, kontrolować wydatki i oszczędzać pieniądze.",
   "blogH1": "Blog o budżecie domowym i oszczędzaniu", "blogIntro": "Poradniki o finansach osobistych, budżecie domowym i oszczędzaniu.",
   "related": "Powiązane artykuły", "ctaTitle": "Prowadź budżet domowy z AI",
   "ctaText": "Dodawaj wydatki głosem lub zdjęciem paragonu, śledź budżety i oszczędności, wspólnie z rodziną. Zacznij za darmo.",
   "btnWeb": "Otwórz aplikację", "btnPlay": "Pobierz z Google Play",
   "footer": "AI Budget Assistant - aplikacja do budżetu domowego z asystentem AI.", "rights": "Wszelkie prawa zastrzeżone."},
 "de": {"home": "Startseite", "blog": "Blog", "login": "Anmelden",
   "blogTitle": "Blog über Haushaltsbuch und Sparen | AI Budget Assistant",
   "blogDesc": "Praktische Ratgeber: Haushaltsbuch führen, Ausgaben tracken und Geld sparen mit einem KI-Assistenten.",
   "blogH1": "Blog über Haushaltsbuch und Sparen", "blogIntro": "Ratgeber zu persönlichen Finanzen, Haushaltsbuch und Sparen.",
   "related": "Ähnliche Artikel", "ctaTitle": "Verwalte dein Geld mit KI",
   "ctaText": "Erfasse Ausgaben per Sprache oder Beleg-Foto, behalte Budgets und Sparen im Blick, gemeinsam mit der Familie. Kostenlos starten.",
   "btnWeb": "App öffnen", "btnPlay": "Bei Google Play laden",
   "footer": "AI Budget Assistant - All-in-one Finanz-App mit KI-Assistent.", "rights": "Alle Rechte vorbehalten."},
 "es": {"home": "Inicio", "blog": "Blog", "login": "Iniciar sesión",
   "blogTitle": "Blog sobre presupuesto y ahorro | AI Budget Assistant",
   "blogDesc": "Guías prácticas: cómo hacer un presupuesto, controlar gastos y ahorrar dinero con un asistente de IA.",
   "blogH1": "Blog sobre presupuesto y ahorro", "blogIntro": "Guías sobre finanzas personales, presupuesto y ahorro.",
   "related": "Artículos relacionados", "ctaTitle": "Gestiona tu dinero con IA",
   "ctaText": "Añade gastos por voz o foto del recibo, controla presupuestos y ahorro, en familia. Empieza gratis.",
   "btnWeb": "Abrir la app", "btnPlay": "Descargar en Google Play",
   "footer": "AI Budget Assistant - app de finanzas todo en uno con asistente de IA.", "rights": "Todos los derechos reservados."},
 "fr": {"home": "Accueil", "blog": "Blog", "login": "Se connecter",
   "blogTitle": "Blog sur le budget et l'épargne | AI Budget Assistant",
   "blogDesc": "Guides pratiques : faire un budget, suivre ses dépenses et économiser avec un assistant IA.",
   "blogH1": "Blog sur le budget et l'épargne", "blogIntro": "Guides sur les finances personnelles, le budget et l'épargne.",
   "related": "Articles similaires", "ctaTitle": "Gérez votre argent avec l'IA",
   "ctaText": "Ajoutez des dépenses à la voix ou par photo de reçu, suivez budgets et épargne, en famille. Commencez gratuitement.",
   "btnWeb": "Ouvrir l'appli", "btnPlay": "Télécharger sur Google Play",
   "footer": "AI Budget Assistant - appli de finances tout-en-un avec assistant IA.", "rights": "Tous droits réservés."},
 "ru": {"home": "Главная", "blog": "Блог", "login": "Войти",
   "blogTitle": "Блог о бюджете и экономии | AI Budget Assistant",
   "blogDesc": "Практические гайды: как вести бюджет, учитывать расходы и экономить деньги с ИИ-ассистентом.",
   "blogH1": "Блог о бюджете и экономии", "blogIntro": "Гайды о личных финансах, бюджете и экономии.",
   "related": "Похожие статьи", "ctaTitle": "Управляйте деньгами с ИИ",
   "ctaText": "Добавляйте расходы голосом или фото чека, следите за бюджетами и накоплениями, вместе с семьёй. Начните бесплатно.",
   "btnWeb": "Открыть приложение", "btnPlay": "Скачать в Google Play",
   "footer": "AI Budget Assistant - всё-в-одном приложение для финансов с ИИ-ассистентом.", "rights": "Все права защищены."},
 "ua": {"home": "Головна", "blog": "Блог", "login": "Увійти",
   "blogTitle": "Блог про бюджет та заощадження | AI Budget Assistant",
   "blogDesc": "Практичні гайди: як вести бюджет, обліковувати витрати та заощаджувати з ШІ-асистентом.",
   "blogH1": "Блог про бюджет та заощадження", "blogIntro": "Гайди про особисті фінанси, бюджет та заощадження.",
   "related": "Схожі статті", "ctaTitle": "Керуйте грошима з ШІ",
   "ctaText": "Додавайте витрати голосом або фото чека, стежте за бюджетами та заощадженнями, разом із родиною. Почніть безкоштовно.",
   "btnWeb": "Відкрити застосунок", "btnPlay": "Завантажити в Google Play",
   "footer": "AI Budget Assistant - все-в-одному застосунок для фінансів із ШІ-асистентом.", "rights": "Усі права захищено."},
 "be": {"home": "Галоўная", "blog": "Блог", "login": "Увайсці",
   "blogTitle": "Блог пра бюджэт і эканомію | AI Budget Assistant",
   "blogDesc": "Практычныя гайды: як весці бюджэт, улічваць выдаткі і эканоміць з ШІ-памочнікам.",
   "blogH1": "Блог пра бюджэт і эканомію", "blogIntro": "Гайды пра асабістыя фінансы, бюджэт і эканомію.",
   "related": "Падобныя артыкулы", "ctaTitle": "Кіруйце грашыма з ШІ",
   "ctaText": "Дадавайце выдаткі голасам або фота чэка, сачыце за бюджэтамі і зберажэннямі, разам з сям'ёй. Пачніце бясплатна.",
   "btnWeb": "Адкрыць дадатак", "btnPlay": "Спампаваць у Google Play",
   "footer": "AI Budget Assistant - усё-ў-адным дадатак для фінансаў з ШІ-памочнікам.", "rights": "Усе правы абаронены."},
 "nl": {"home": "Home", "blog": "Blog", "login": "Inloggen",
   "blogTitle": "Blog over budget en sparen | AI Budget Assistant",
   "blogDesc": "Praktische gidsen: een budget maken, uitgaven bijhouden en geld besparen met een AI-assistent.",
   "blogH1": "Blog over budget en sparen", "blogIntro": "Gidsen over persoonlijke financiën, budget en sparen.",
   "related": "Gerelateerde artikelen", "ctaTitle": "Beheer je geld met AI",
   "ctaText": "Voeg uitgaven toe met spraak of een bonfoto, volg budgetten en sparen, samen met je gezin. Gratis te starten.",
   "btnWeb": "App openen", "btnPlay": "Download in Google Play",
   "footer": "AI Budget Assistant - alles-in-één finance-app met een AI-assistent.", "rights": "Alle rechten voorbehouden."},
 "pt": {"home": "Início", "blog": "Blog", "login": "Iniciar sessão",
   "blogTitle": "Blog sobre orçamento e poupança | AI Budget Assistant",
   "blogDesc": "Guias práticos: como fazer um orçamento familiar, controlar despesas e poupar dinheiro com um assistente de IA.",
   "blogH1": "Blog sobre orçamento e poupança", "blogIntro": "Guias sobre finanças pessoais, orçamento familiar e poupança.",
   "related": "Artigos relacionados", "ctaTitle": "Controle o seu dinheiro com IA",
   "ctaText": "Registe despesas por voz ou com uma fotografia do talão, acompanhe orçamentos e poupanças, em família. Comece grátis.",
   "btnWeb": "Abrir a aplicação", "btnPlay": "Disponível no Google Play",
   "footer": "AI Budget Assistant - aplicação de finanças tudo-em-um com assistente de IA.", "rights": "Todos os direitos reservados."},
 "br": {"home": "Início", "blog": "Blog", "login": "Entrar",
   "blogTitle": "Blog sobre orçamento e economia | AI Budget Assistant",
   "blogDesc": "Guias práticos: como montar um orçamento, controlar gastos e economizar dinheiro com um assistente de IA.",
   "blogH1": "Blog sobre orçamento e economia", "blogIntro": "Guias sobre finanças pessoais, orçamento e economia.",
   "related": "Artigos relacionados", "ctaTitle": "Organize seu dinheiro com IA",
   "ctaText": "Registre despesas por voz ou com uma foto do recibo, acompanhe orçamentos e economias, junto com a família. Comece grátis.",
   "btnWeb": "Abrir o app", "btnPlay": "Disponível no Google Play",
   "footer": "AI Budget Assistant - app de finanças completo com assistente de IA.", "rights": "Todos os direitos reservados."},
}
OG_TEXT = {
    "en": ("Budget with an", "AI assistant", "Expenses, budgets, savings - with your family"),
    "pl": ("Budżet domowy", "z asystentem AI", "Wydatki, budżety, oszczędności - z rodziną"),
}

CSS = """
:root{--o:#B45309;--ink:#1a1a1d;--mut:#5b5b66;--line:#ececf0;--bg:#fff}
*{box-sizing:border-box}
html,body{overflow-x:hidden}
body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:var(--ink);background:var(--bg);line-height:1.7}
.wrap{max-width:760px;margin:0 auto;padding:0 22px}
header.site{position:sticky;top:0;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);z-index:10}
header.site .wrap{display:flex;align-items:center;justify-content:space-between;height:60px}
.brand{font-weight:800;color:var(--ink);text-decoration:none;font-size:18px}.brand span{color:var(--o)}
.nav{display:flex;align-items:center;gap:16px}.nav>a{color:var(--mut);font-weight:600;font-size:15px;text-decoration:none}
.btn-login{color:#fff!important;background:var(--o);padding:8px 14px;border-radius:8px}
.langmenu{position:relative}.langmenu>summary{list-style:none;cursor:pointer;color:var(--mut);font-weight:600;font-size:15px}
.langmenu>summary::-webkit-details-marker{display:none}
.langlist{position:absolute;top:150%;right:0;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.12);padding:6px;min-width:170px;z-index:20}
.langlist a{display:block;padding:9px 12px;border-radius:8px;color:#3a3a42;font-size:14px;font-weight:600;text-decoration:none}
.langlist a:hover{background:#fff3e6}.langlist a.active{color:var(--o)}
nav.crumb{font-size:13px;color:var(--mut);padding:16px 0}nav.crumb a{color:var(--mut)}
article h1{font-size:32px;line-height:1.25;margin:8px 0 16px}
article h2{font-size:23px;margin:34px 0 10px}article h3{font-size:18px;margin:24px 0 8px}
article p,article li{font-size:17px;color:#27272e}article a{color:var(--o)}article ul{padding-left:22px}
article .byline{color:var(--mut);font-size:14px;margin:-6px 0 20px}
article img{display:block;width:100%;max-width:320px;height:auto;margin:20px auto;border-radius:14px;border:1px solid var(--line)}
hr{border:0;border-top:1px solid var(--line);margin:32px 0}
.tablewrap{overflow-x:auto;margin:18px 0}
article table{border-collapse:collapse;width:100%;font-size:15px}
article th,article td{border:1px solid var(--line);padding:9px 12px;text-align:left;vertical-align:top}
article th{background:#faf6f1;font-weight:700}
article tbody tr:nth-child(even) td{background:#fafafb}
.cta{margin:36px 0;padding:22px;border:1px solid var(--line);border-radius:14px;background:#fffaf4}
.cta h3{margin:0 0 6px}.cta p{margin:0 0 14px;color:var(--mut);font-size:15px}
.btn{display:inline-block;margin:4px 8px 4px 0;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px}
.btn.p{background:var(--o);color:#fff}.btn.s{background:#fff;color:var(--ink);border:1px solid #e3e3e8}
.related{margin:36px 0}.related h2{font-size:20px}
.related a{display:block;padding:12px 0;border-bottom:1px solid var(--line);text-decoration:none;color:var(--ink);font-weight:600}
.card{display:block;padding:18px 0;border-bottom:1px solid var(--line);text-decoration:none}
.card h2{margin:0 0 6px;font-size:21px;color:var(--ink)}.card p{margin:0;color:var(--mut);font-size:15px}
.cmeta{font-size:13px;color:var(--mut);margin:0 0 4px!important}
.cfoot{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px!important}
.ccat{background:#f1f1f4;color:#3a3a42;border-radius:4px;padding:2px 8px;font-size:12px}
.more{color:var(--o);font-weight:600;font-size:14px}
.card:hover h2{text-decoration:underline}
.blogfilter>input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 4px}
.chip{background:#f1f1f4;color:#3a3a42;border-radius:999px;padding:5px 13px;font-size:13px;cursor:pointer;user-select:none}
.chip:hover{background:#e4e4ea}
#bc-all:checked~.chips label[for=bc-all],#bc-budget:checked~.chips label[for=bc-budget],
#bc-expenses:checked~.chips label[for=bc-expenses],#bc-saving:checked~.chips label[for=bc-saving]{background:var(--o);color:#fff}
#bc-budget:checked~.cards>.card:not(.cat-budget),
#bc-expenses:checked~.cards>.card:not(.cat-expenses),
#bc-saving:checked~.cards>.card:not(.cat-saving){display:none}
.blogfilter>input:focus-visible~.chips label{outline:2px solid var(--o);outline-offset:2px}
footer.site{border-top:1px solid var(--line);background:#fafafb;color:#63636b;font-size:14px;text-align:center;margin-top:48px}
footer.site .wrap{padding:30px 22px;display:flex;flex-direction:column;align-items:center;gap:16px}
.f-links{display:flex;gap:18px;flex-wrap:wrap;justify-content:center}.f-links a{color:var(--mut);font-weight:600;text-decoration:none}
.f-co{display:flex;align-items:center;justify-content:center;gap:12px;border-top:1px solid var(--line);padding-top:16px;width:100%}
.f-co img{height:30px;width:30px}
.f-badge{display:flex;justify-content:center;align-items:center;gap:16px;flex-wrap:wrap}.f-badge .b-sf{height:34px;width:108px}.f-badge .b-pp{height:34px;width:120px}.f-badge .b-fo{height:34px;width:88px}.f-badge .b-fz{height:34px;width:144px}.f-badge .b-ls{height:34px;width:109px}.f-badge .b-un{height:34px;width:130px}.f-badge .b-tc{height:34px;width:109px}.f-badge .b-swb{height:34px;width:136px}.f-badge .b-lf{height:34px;width:126px}.f-badge .b-as{height:34px;width:130px}
.cc{position:fixed;left:16px;right:16px;bottom:16px;max-width:560px;margin:0 auto;background:#1a1a1d;color:#fff;border-radius:14px;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.35);z-index:60;font-size:14px;display:none}
.cc.show{display:block}.cc p{margin:0 0 12px;line-height:1.5}
.cc .row{display:flex;gap:10px;justify-content:flex-end}
.cc button{cursor:pointer;border:0;border-radius:8px;padding:9px 16px;font-weight:700;font-size:14px}
.cc .ok{background:var(--o);color:#fff}.cc .no{background:#2e2e33;color:#cfcfd6}
.lang-short{display:none}
@media(max-width:760px){header.site .wrap{padding:0 16px}.brand{font-size:16px;white-space:nowrap}.nav{gap:10px}.btn-login{padding:8px 12px}}
@media(max-width:480px){.lang-full{display:none}.lang-short{display:inline}}
"""

def parse(path):
    raw = open(path, encoding="utf-8").read()
    meta, body = {}, raw
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, re.S)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip().strip('"').strip("'")
        body = m.group(2)
    return meta, body

# In-article calculators, placed by a `<!-- calculator:<kind> -->` line in the markdown. They sit
# on the article that already ranks for the topic rather than on a separate /tools/ URL, which
# would compete with it for the same query. Plain inline JS, no dependency, no tracking; the
# page reads the same without it.
CALC_I18N = {
    "en": ("Calculator", "Monthly net income", "Needs (50%)", "Wants (30%)", "Savings and debt (20%)",
           "Essential monthly expenses", "Months of cover", "Target fund", "Saving per month", "Months to reach it"),
    "pl": ("Kalkulator", "Miesięczny dochód netto", "Potrzeby (50%)", "Zachcianki (30%)", "Oszczędności i długi (20%)",
           "Niezbędne wydatki miesięczne", "Ile miesięcy", "Docelowa poduszka", "Odkładasz miesięcznie", "Miesięcy do celu"),
    "de": ("Rechner", "Monatliches Nettoeinkommen", "Bedürfnisse (50 %)", "Wünsche (30 %)", "Sparen und Schulden (20 %)",
           "Notwendige Monatsausgaben", "Monate Puffer", "Ziel-Notgroschen", "Sparrate pro Monat", "Monate bis zum Ziel"),
    "es": ("Calculadora", "Ingreso neto mensual", "Necesidades (50 %)", "Deseos (30 %)", "Ahorro y deudas (20 %)",
           "Gastos esenciales al mes", "Meses de cobertura", "Fondo objetivo", "Ahorro al mes", "Meses para lograrlo"),
    "fr": ("Calculateur", "Revenu net mensuel", "Besoins (50 %)", "Envies (30 %)", "Épargne et dettes (20 %)",
           "Dépenses essentielles par mois", "Mois de couverture", "Épargne visée", "Épargne par mois", "Mois pour y arriver"),
    "nl": ("Rekenhulp", "Netto-inkomen per maand", "Behoeften (50%)", "Wensen (30%)", "Sparen en schulden (20%)",
           "Noodzakelijke maanduitgaven", "Maanden buffer", "Doelbedrag", "Sparen per maand", "Maanden tot het doel"),
    "ru": ("Калькулятор", "Чистый доход в месяц", "Нужды (50%)", "Желания (30%)", "Накопления и долги (20%)",
           "Обязательные расходы в месяц", "Сколько месяцев", "Целевая подушка", "Откладываете в месяц", "Месяцев до цели"),
    "ua": ("Калькулятор", "Чистий дохід на місяць", "Потреби (50%)", "Бажання (30%)", "Заощадження і борги (20%)",
           "Обов’язкові витрати на місяць", "Скільки місяців", "Цільова подушка", "Відкладаєте щомісяця", "Місяців до мети"),
    "be": ("Калькулятар", "Чысты даход за месяц", "Патрэбы (50%)", "Жаданні (30%)", "Зберажэнні і даўгі (20%)",
           "Абавязковыя выдаткі за месяц", "Колькі месяцаў", "Мэтавая падушка", "Адкладаеце штомесяц", "Месяцаў да мэты"),
    "pt": ("Calculadora", "Rendimento líquido mensal", "Necessidades (50%)", "Desejos (30%)", "Poupança e dívidas (20%)",
           "Despesas essenciais por mês", "Meses de cobertura", "Fundo de emergência", "Poupança por mês", "Meses até ao objetivo"),
    "br": ("Calculadora", "Renda líquida mensal", "Necessidades (50%)", "Desejos (30%)", "Economia e dívidas (20%)",
           "Despesas essenciais por mês", "Meses de cobertura", "Reserva de emergência", "Economia por mês", "Meses até a meta"),
}
CALC_CSS = (".calc{border:1px solid #e5e5ea;border-radius:12px;padding:16px 18px;margin:20px 0}"
            ".calc h3{margin:0 0 10px}.calc label{display:block;margin:10px 0 4px;font-weight:600}"
            ".calc input,.calc select{width:100%;max-width:260px;padding:8px;font-size:16px;border-radius:8px;border:1px solid #ccc}"
            ".calc output{display:block;font-size:18px;font-weight:700}")
CSS += CALC_CSS  # inlined per page with the rest; shared by build_help via `bb.CSS`
_CALC_FMT = "function f(n){return isFinite(n)&&n>0?Math.round(n).toLocaleString(document.documentElement.lang):'-'}"

def calc_html(kind, lang):
    t = CALC_I18N.get(lang, CALC_I18N["en"])
    if kind == "503020":
        return ('<div class="calc" id="calc-503020"><h3>' + t[0] + ': 50/30/20</h3>'
                '<label for="c5i">' + t[1] + '</label><input id="c5i" type="number" inputmode="decimal" min="0" step="100">'
                '<label>' + t[2] + '</label><output id="c5n">-</output>'
                '<label>' + t[3] + '</label><output id="c5w">-</output>'
                '<label>' + t[4] + '</label><output id="c5s">-</output></div>'
                '<script>(function(){' + _CALC_FMT + ';var i=document.getElementById("c5i");'
                'i.addEventListener("input",function(){var v=parseFloat(i.value);'
                'document.getElementById("c5n").textContent=f(v*.5);'
                'document.getElementById("c5w").textContent=f(v*.3);'
                'document.getElementById("c5s").textContent=f(v*.2)})})()</script>')
    if kind == "emergency":
        opts = "".join('<option value="%d"%s>%d</option>' % (m, " selected" if m == 6 else "", m) for m in (3, 6, 9, 12))
        return ('<div class="calc" id="calc-emergency"><h3>' + t[0] + '</h3>'
                '<label for="cee">' + t[5] + '</label><input id="cee" type="number" inputmode="decimal" min="0" step="100">'
                '<label for="cem">' + t[6] + '</label><select id="cem">' + opts + '</select>'
                '<label>' + t[7] + '</label><output id="cet">-</output>'
                '<label for="ces">' + t[8] + '</label><input id="ces" type="number" inputmode="decimal" min="0" step="50">'
                '<label>' + t[9] + '</label><output id="cen">-</output></div>'
                '<script>(function(){' + _CALC_FMT + ';function g(id){return parseFloat(document.getElementById(id).value)}'
                'function u(){var t=g("cee")*g("cem");document.getElementById("cet").textContent=f(t);'
                'document.getElementById("cen").textContent=f(Math.ceil(t/g("ces")))}'
                '["cee","cem","ces"].forEach(function(id){document.getElementById(id).addEventListener("input",u)})})()</script>')
    raise ValueError("unknown calculator %r" % kind)

_CALC_RE = re.compile(r"(?:<p>)?<!--\s*calculator:([a-z0-9]+)\s*-->(?:</p>)?")

# An ad film for the article's feature, set by frontmatter `video: "<YouTube id>"` plus
# `video_title` and `video_date` (the upload date, which VideoObject requires). Rendered as a
# click-to-load facade above the first section: a plain link to the Short with its thumbnail,
# so the page loads nothing from YouTube until the reader asks for it, and reads (and crawls)
# as a link without JS. The film must be in the article's own language - a Polish article
# gets the Polish cut, never the English one.
VIDEO_LABEL = {"en": "Watch the film", "pl": "Obejrzyj film", "de": "Film ansehen", "es": "Ver el vídeo",
               "fr": "Voir le film", "ru": "Смотреть фильм", "ua": "Дивитися фільм", "be": "Глядзець фільм",
               "nl": "Bekijk de film", "pt": "Ver o filme", "br": "Assistir ao filme"}
VIDEO_CSS = (".vid{margin:24px auto;max-width:300px}"
             ".vid a{position:relative;display:block;aspect-ratio:9/16;border-radius:12px;overflow:hidden;background:#000}"
             ".vid img{width:100%;height:100%;object-fit:cover;display:block}"
             ".vid-btn{position:absolute;inset:0;margin:auto;width:64px;height:64px;border-radius:50%;"
             "background:rgba(0,0,0,.62);color:#fff;font-size:26px;display:flex;align-items:center;justify-content:center}"
             ".vid iframe{display:block;width:100%;aspect-ratio:9/16;border:0;border-radius:12px}"
             ".vid figcaption{font-size:14px;color:#666;text-align:center;margin-top:8px}")
CSS += VIDEO_CSS
_YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
VIDEO_JS = ('<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[data-yt]");'
            'if(!a)return;e.preventDefault();var f=document.createElement("iframe");'
            'f.src="https://www.youtube-nocookie.com/embed/"+a.getAttribute("data-yt")+"?autoplay=1&playsinline=1&rel=0";'
            'f.title=a.getAttribute("aria-label");f.allow="autoplay; encrypted-media; picture-in-picture";'
            'f.setAttribute("allowfullscreen","");a.replaceWith(f)})</script>')

def video_meta(m, path):
    vid = m.get("video", "").strip()
    if not vid:
        return None
    if not _YT_ID.match(vid) or not m.get("video_title") or not m.get("video_date"):
        raise ValueError(f"{path}: `video` needs an 11-char YouTube id plus video_title and video_date")
    return vid, m["video_title"], video_upload_datetime(str(m["video_date"]).strip(), path)

_DATE_ONLY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_DATETIME_TZ = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$")

def video_upload_datetime(value, path):
    # Search Console flags VideoObject.uploadDate without a time and timezone ("Invalid datetime
    # value", "missing a timezone"). Frontmatter keeps the readable YYYY-MM-DD; a bare date is
    # emitted as midnight UTC. A full datetime is accepted only when it carries its offset.
    if _DATE_ONLY.match(value):
        return value + "T00:00:00+00:00"
    if _DATETIME_TZ.match(value):
        return value
    raise ValueError(f"{path}: video_date must be YYYY-MM-DD or an ISO 8601 datetime with a timezone")

def video_html(v, lang):
    vid, title, _ = v
    t = html.escape(title)
    label = html.escape(VIDEO_LABEL.get(lang, VIDEO_LABEL["en"]) + ": " + title)
    return (f'<figure class="vid"><a href="https://www.youtube.com/shorts/{vid}" data-yt="{vid}" aria-label="{label}">'
            f'<img src="https://i.ytimg.com/vi/{vid}/hqdefault.jpg" alt="" width="300" height="533" loading="lazy">'
            f'<span class="vid-btn" aria-hidden="true">&#9654;</span></a><figcaption>{t}</figcaption></figure>' + VIDEO_JS)

def video_jsonld(v, lang, desc):
    vid, title, date = v
    return {"@type": "VideoObject", "name": title, "description": desc or title, "inLanguage": bcp47(lang),
            "thumbnailUrl": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg", "uploadDate": date,
            "contentUrl": f"https://www.youtube.com/shorts/{vid}", "embedUrl": f"https://www.youtube.com/embed/{vid}"}

def to_html(body, lang=None, src="blog"):
    out = md_lib.markdown(body, extensions=["extra", "sane_lists", "smarty"])
    out = _CALC_RE.sub(lambda m: calc_html(m.group(1), lang or "en"), out)
    # wrap tables so wide ones scroll horizontally on mobile (CSS .tablewrap)
    out = re.sub(r"<table>(.*?)</table>", r'<div class="tablewrap"><table>\1</table></div>',
                 out, flags=re.S)
    # promote a standalone bold question (**...?**) to a semantic <h3> so FAQ questions
    # are headings in the rendered DOM (a11y + extractability for crawlers / AI engines)
    out = re.sub(r"<p><strong>([^<]+\?)</strong></p>", r"<h3>\1</h3>", out)
    # Send in-body apex links to the language-matched landing. The markdown writes them as
    # the bare https://ai-budget.pl, which IS the Polish homepage - so every non-pl article
    # was handing its readers and its internal link equity to a page in a language they
    # don't read, and /en/, /fr/, /nl/ got no in-body inbound links at all. Same defect
    # class as ABA-280's cross-site language preservation, one level down in the body.
    # Only the bare apex is rewritten; a deep link (/pricing/, /blog/...) keeps its path.
    #
    # Same reasoning, one level down again (ABA-553): 191 articles write the bare Play
    # listing link in prose ("[Google Play](https://play.google.com/store/apps/details?
    # id=com.budget.assistant)"). Left as-is, an install from one of those pages arrives
    # wearing Play's own organic referrer, indistinguishable from someone who found us by
    # searching the Store - on the one channel this whole feature was built to measure.
    # Rewritten here, at render time, so a newly written article gets it for free, exactly
    # like the apex rewrite above. Only the EXACT bare href is matched (nothing after
    # ?id=com.budget.assistant inside the quotes) - a link that already carries its own
    # query string is left untouched rather than risk double-tagging or corrupting it.
    # `play_url` already returns its `&` as `&amp;` for this exact HTML-attribute context,
    # so this is a plain string substitution, not a second escaping pass.
    if lang:
        out = re.sub(r'href="https://ai-budget\.pl/?"', f'href="{home_url(lang)}"', out)
        out = re.sub(rf'href="{re.escape(PLAY)}"', f'href="{play_url("body", lang, src)}"', out)
    return out

_QLINE = re.compile(r"^\*\*(.+\?)\*\*\s*$")

def _plain(t):
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)  # strip markdown links -> text
    return t.replace("**", "").replace("*", "").strip()

def extract_definition(body, term, path):
    """The answer-first definition of an article's `term` (frontmatter), for DefinedTerm JSON-LD.

    It is the first paragraph that opens with the term itself ("Metoda kopertowa to ..."),
    placed directly under a question H2, so the same 40-55 words serve the featured snippet,
    People-also-ask and answer engines. A missing or overlong paragraph only warns.
    """
    if not term:
        return None
    for para in re.split(r"\n\s*\n", body):
        text = re.sub(r"[*_`]", "", para.strip())
        if text.lower().startswith(term.lower()) and not text.startswith("#"):
            words = len(text.split())
            if not 30 <= words <= 70:
                print(f"WARNING: {path}: definition of '{term}' is {words} words (aim for 40-55)")
            return text
    print(f"WARNING: {path}: frontmatter term '{term}' has no paragraph opening with it")
    return None


def extract_faq(body):
    """Pull Q&A from the FAQ section (the H2 section with the most bold-question lines)."""
    sections, cur = [], []
    for ln in body.split("\n"):
        if ln.startswith("## "):
            if cur:
                sections.append(cur)
            cur = [ln]
        else:
            cur.append(ln)
    if cur:
        sections.append(cur)
    best, best_n = None, 1
    for sec in sections:
        n = sum(1 for ln in sec if _QLINE.match(ln.strip()))
        if n >= best_n:
            best, best_n = sec, n
    if not best:
        return []
    pairs, q, ans = [], None, []
    for ln in best:
        s = ln.strip()
        m = _QLINE.match(s)
        if m:
            if q and ans:
                pairs.append((_plain(q), _plain(" ".join(ans))))
            q, ans = m.group(1), []
        elif s.startswith("##") or s.startswith("---") or s.lower().startswith("*related") or s.lower().startswith("_related"):
            if q and ans:
                pairs.append((_plain(q), _plain(" ".join(ans))))
            q, ans = None, []
        elif s and q:
            ans.append(s)
    if q and ans:
        pairs.append((_plain(q), _plain(" ".join(ans))))
    return [(q, a) for q, a in pairs if q and a]

_CONSENT_TPL = ('<div class="cc" id="cc"><p>__TXT__</p><div class="row">'
                '<button class="no" id="cc-no">__NO__</button>'
                '<button class="ok" id="cc-ok">__OK__</button></div></div>\n'
                '<script>(function(){var ID="__GA__",K="cc-consent";'
                'function L(){var s=document.createElement("script");s.async=1;'
                's.src="https://www.googletagmanager.com/gtag/js?id="+ID;document.head.appendChild(s);'
                'window.dataLayer=window.dataLayer||[];function g(){dataLayer.push(arguments);}'
                'window.gtag=g;g("js",new Date());g("config",ID);}'
                'var v=localStorage.getItem(K),b=document.getElementById("cc");'
                'if(v==="granted"){L();}else if(!v&&b){b.classList.add("show");'
                'document.getElementById("cc-ok").onclick=function(){localStorage.setItem(K,"granted");b.classList.remove("show");L();};'
                'document.getElementById("cc-no").onclick=function(){localStorage.setItem(K,"denied");b.classList.remove("show");};}'
                '})();</script>')

def consent_html(lang):
    txt, ok, no = CONSENT.get(lang, CONSENT["en"])
    txt_html = (html.escape(txt) + f' <a href="{cookies_url(lang)}" style="color:#F58320;text-decoration:underline">'
                f'{html.escape(MORE.get(lang, MORE["en"]))}</a>')
    return (_CONSENT_TPL.replace("__TXT__", txt_html).replace("__OK__", html.escape(ok))
            .replace("__NO__", html.escape(no)).replace("__GA__", GA_ID))

def lang_menu(lang, alt_map, langs):
    links = "".join(
        f'<a class="{"active" if l == lang else ""}" href="{alt_map.get(l, f"/blog/{l}/")}">{LANG_NAMES[l]}</a>'
        for l in langs)
    return (f'<details class="langmenu"><summary><span class="lang-full">{LANG_NAMES[lang]}</span><span class="lang-short">{lang.upper()}</span> &#9662;</summary>'
            f'<div class="langlist">{links}</div></details>')

def app_url(loc, lang, src="blog"):
    """Link into the web app, tagged so a registration can be traced back to what produced
    it. `src` distinguishes the blog from the help centre: both render through this same
    chrome (build_help imports it), so without the parameter every help page would report
    itself as blog traffic. `loc` uses the same vocabulary as the landing tracker's loc()."""
    # `&amp;`, not a bare `&`: these land inside an HTML attribute, and `lang` is a real
    # named character reference. HTML5 happens not to decode `&lang=` (the entity needs its
    # semicolon, and an `=` after an unterminated reference is left alone "for historical
    # reasons"), but relying on that is a trap for the next param someone adds. getAttribute()
    # hands the tracker the decoded value either way, so cta_click detection is unaffected.
    return f"{APP}?src={src}&amp;loc={loc}&amp;lang={bcp47(lang)}"

def play_url(loc, lang, src="blog"):
    """Link to the Play listing, tagged so an INSTALL can be traced back the way a web
    signup already is. Two schemes on purpose: our own src/loc/lang is what
    parseAcquisition prefers and is the only one carrying the language, while the utm
    pair is what Play Console's own acquisition reports read. A referrer is written
    once, at install, and can never be re-tagged afterwards, so emitting both now is
    cheaper than discovering later that the breakdown we want was never recorded.

    The bare PLAY prefix must stay first: build_landing's GA4 tracker detects a store
    click with indexOf(PLAY) === 0. And `&amp;`, not `&`, for the same reason as
    app_url — this lands inside an HTML attribute."""
    ref = urllib.parse.urlencode({
        "src": src, "loc": loc, "lang": bcp47(lang),
        "utm_source": src, "utm_medium": loc,
    })
    return f"{PLAY}&amp;referrer={urllib.parse.quote(ref, safe='')}"

# Site icon: the files are generated by build_landing.py's write_favicons() from the app's launcher
# icon. Root-relative on purpose, like the badges: one string serves landing, blog and help on the
# apex. build_landing.py uses this same constant, so there is one definition.
ICON_LINKS = ('<link rel="icon" href="/favicon.ico" sizes="48x48">'
              '<link rel="icon" type="image/png" sizes="192x192" href="/assets/icon-192.png">'
              '<link rel="apple-touch-icon" href="/apple-touch-icon.png">')

def head(lang, title, desc, url, jsonld, alternates, og_path, langmenu, og_type="article",
         robots="index,follow,max-image-preview:large", src="blog"):
    alt_tags = "\n".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alternates)
    t = I18N[lang]
    return f"""<!DOCTYPE html>
<html lang="{bcp47(lang)}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}"><meta name="robots" content="{robots}">{ICON_LINKS}
<meta property="og:type" content="{og_type}"><meta property="og:site_name" content="AI Budget Assistant">
<meta property="og:locale" content="{LOCALE[lang]}"><meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}{og_path}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{html.escape(title)}">
<meta name="twitter:description" content="{html.escape(desc)}"><meta name="twitter:image" content="{SITE}{og_path}">
{alt_tags}
<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>
<style>{CSS}</style></head><body>
<header class="site"><div class="wrap"><a class="brand" href="{home_url(lang)}">AI <span>Budget</span> Assistant</a>
<nav class="nav">{langmenu}<a href="{blog_url(lang)}">{t['blog']}</a><a class="btn-login" href="{app_url('nav', lang, src)}">{t['login']}</a></nav></div></header>
"""

def foot(lang, src="blog"):
    t = I18N[lang]
    return (f'<footer class="site"><div class="wrap">'
            f'<div class="f-links"><a href="{blog_url(lang)}">{t["blog"]}</a>'
            f'<a href="/help/{lang}/">{HELP_LABELS[lang]}</a>'
            f'<a href="{about_url(lang)}">{ABOUT_LABELS[lang]}</a>'
            + (f'<a href="{about_url(lang)}#impressum">Impressum</a>' if lang == "de" else '') +
            f'<a href="{dev_url(lang)}">{DEV_LABELS[lang]}</a>'
            f'<a href="{priv_url(lang)}">{LEGAL_LABELS[lang][0]}</a>'
            f'<a href="{terms_url(lang)}">{LEGAL_LABELS[lang][1]}</a>'
            f'<a href="{cookies_url(lang)}">{LEGAL_LABELS[lang][2]}</a>'
            f'<a href="{app_url("footer", lang, src)}">{t["login"]}</a><a href="{play_url("footer", lang, src)}">Google Play</a></div>'
            f'<div class="f-badge">{STARTUP_FAME_BADGE}{PEERPUSH_BADGE}{BEST_AI_BRANDS_BADGE}{FIRSTO_BADGE}{LIFTO_BADGE}</div>'
            f'<div class="f-badge">{FAZIER_BADGE}{LAUNCHSTAG_BADGE}{UNEED_BADGE}{TOOLS_CAFE_BADGE}{SELL_WITH_BOOST_BADGE}{ALPHASHOT_BADGE}</div>'
            f'<div class="f-co"><a href="{COMPANY_URL}" target="_blank" rel="noopener"><img src="/assets/mi_code_logo.svg" alt="{COMPANY}" width="30" height="30"></a>'
            f'<span>&copy; {YEAR} AI Budget Assistant &mdash; <a href="{COMPANY_URL}" target="_blank" rel="noopener" style="color:inherit">{COMPANY}</a>. {html.escape(t["rights"])}</span></div>'
            f'</div></footer>\n' + consent_html(lang) + '</body></html>')

def cta_block(lang, src="blog"):
    t = I18N[lang]
    return (f'<aside class="cta"><h3>{t["ctaTitle"]}</h3><p>{t["ctaText"]}</p>'
            f'<a class="btn p" href="{app_url("cta", lang, src)}">{t["btnWeb"]}</a>'
            f'<a class="btn s" href="{play_url("cta", lang, src)}">{t["btnPlay"]}</a></aside>')

def article_jsonld(lang, title, desc, url, og_path, src_path=None, pub=None):
    t = I18N[lang]
    return {"@context": "https://schema.org", "@graph": [
        org_node(),
        author_node(lang),
        {"@type": "Article", "headline": title, "description": desc, "inLanguage": bcp47(lang),
         "datePublished": pub or PUBLISH_DATE, "dateModified": git_date(src_path),
         "mainEntityOfPage": {"@type": "WebPage", "@id": url},
         "author": {"@id": AUTHOR_ID},
         "publisher": {"@id": f"{SITE}/#organization"},
         "image": f"{SITE}{og_path}"},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": t["home"], "item": f"{SITE}/"},
            {"@type": "ListItem", "position": 2, "name": t["blog"], "item": f"{SITE}/blog/{lang}/"},
            {"@type": "ListItem", "position": 3, "name": title, "item": url}]}]}

def _wrap(d, text, font, width, max_lines):
    """Greedy word wrap by rendered width; the last line is ellipsised if text overflows."""
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if d.textlength(trial, font=font) <= width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        while lines[-1] and d.textlength(lines[-1] + "…", font=font) > width:
            lines[-1] = lines[-1][:-1]
        lines[-1] = lines[-1].rstrip() + "…"
    return lines

def build_og(path, lang, title=None):
    """The share card. With `title` it is the article's own card (its headline set large), so a
    link shared to a chat, a social feed or Discover shows what the page is about rather than the
    same generic slogan on all ~450 articles; without it, the per-language default."""
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (24, 16, 9))
    d = ImageDraw.Draw(img)
    for y in range(H):
        tt = y / H
        d.line([(0, y), (W, y)], fill=(int(40 - 16 * tt), int(26 - 12 * tt), int(14 - 6 * tt)))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([700, -150, 1400, 480], fill=(245, 131, 42, 150))
    img = Image.alpha_composite(img.convert("RGBA"), glow.filter(ImageFilter.GaussianBlur(160))).convert("RGB")
    d = ImageDraw.Draw(img)
    try:
        bold = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 70)
        reg = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 34)
        brand = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 30)
    except OSError:
        bold = reg = brand = ImageFont.load_default()
    l1, l2, sub = OG_TEXT.get(lang, OG_TEXT["en"])
    d.rounded_rectangle([80, 70, 170, 80], radius=5, fill=(245, 131, 42))
    d.text((80, 110), "AI Budget Assistant", font=brand, fill=(245, 131, 42))
    if title:
        try:
            tfont = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 64)
        except OSError:
            tfont = bold
        for i, line in enumerate(_wrap(d, title, tfont, W - 160, 3)):
            d.text((80, 200 + i * 82), line, font=tfont, fill=(250, 250, 252))
        d.text((80, 520), f"ai-budget.pl/blog/{lang}", font=reg, fill=(205, 205, 212))
    else:
        d.text((80, 250), l1, font=bold, fill=(250, 250, 252))
        d.text((80, 330), l2, font=bold, fill=(250, 250, 252))
        d.text((80, 470), sub, font=reg, fill=(205, 205, 212))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if path.endswith(".jpg"):
        img.save(path, "JPEG", quality=85, optimize=True)
    else:
        img.save(path, "PNG")

def read_articles():
    arts = []
    paths = glob.glob(os.path.join(ROOT, "*.md")) + glob.glob(os.path.join(ROOT, "*", "*.md"))
    for path in sorted(paths):
        if os.sep + "site" + os.sep in path:
            continue
        meta, body = parse(path)
        if not meta.get("slug") or not meta.get("lang") or not meta.get("pair"):
            continue
        # `date` is the PUBLICATION date and is authored in frontmatter, deliberately not derived
        # from git: git_date() is the LAST-commit date, so editing an old article would silently
        # promote it to the top of the index and rewrite its datePublished. Falls back to the
        # git date only for a file that predates the field.
        pub = meta.get("date") or git_date(path)
        arts.append({"m": meta, "body": body, "lang": meta["lang"], "path": path, "date": pub})
    return arts

def lint_meta(arts, limit=12):
    """Warn about frontmatter that breaks content-plan.md's length budgets.

    Deliberately non-fatal. 15 of the 22 topics published before this check
    existed overflow meta_description in at least one language, so failing the
    build on legacy copy would block every future article for a reason the
    author of that article cannot fix. A warning is enough because the article
    pipeline runs this script as its verify step and shows the output at the
    publish gate — which is where a new overflow gets caught, before it ships.
    Google truncates the description around this length, so an overflow costs
    the tail of the sentence, not the indexing.
    """
    over = []
    for a in sorted(arts, key=lambda x: x["path"], reverse=True):
        m, rel = a["m"], os.path.relpath(a["path"], ROOT)
        if len(m.get("title", "")) > 60:
            over.append(f"  title            {len(m['title']):4}/60   {rel}")
        if len(m.get("meta_description", "")) > 155:
            over.append(
                f"  meta_description {len(m['meta_description']):4}/155  {rel}")
    if not over:
        return
    print(f"WARNING: {len(over)} frontmatter length overflow(s) "
          f"(content-plan.md: title <=60, meta_description <=155)")
    for line in over[:limit]:
        print(line)
    if len(over) > limit:
        print(f"  ... and {len(over) - limit} more")

def reading_minutes(body):
    """Rounded reading time at 200 wpm, floored at 1 - mirrors the mi-code blog listing."""
    return max(1, round(len(body.split()) / 200))

_blog_index_cache = None
def blog_index():
    """{(lang, pair): (slug, title)} — lets build_help link help pages to the matching
    blog article (the reverse of PAIR_TO_HELP). Memoized; reads the same markdown sources."""
    global _blog_index_cache
    if _blog_index_cache is None:
        _blog_index_cache = {(a["lang"], a["m"]["pair"]): (a["m"]["slug"], a["m"].get("title", ""))
                             for a in read_articles()}
    return _blog_index_cache

def url_for(a):
    return f"{SITE}/blog/{a['lang']}/{a['m']['slug']}/"

def alternates_for_pair(by_pair, pair):
    alts = [(a["lang"], url_for(a)) for a in by_pair.get(pair, [])]
    xdef = next((u for l, u in alts if l == DEFAULT_LANG), alts[0][1] if alts else f"{SITE}/blog/")
    return alts + [("x-default", xdef)]

def build():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    arts = read_articles()
    langs = [l for l in LANG_NAMES if any(a["lang"] == l for a in arts)]  # ordered, present only
    by_pair = {}
    for a in arts:
        by_pair.setdefault(a["m"]["pair"], []).append(a)

    for lang in langs:
        build_og(os.path.join(OUT, "blog", lang, "assets", "og-default.png"), lang)
        # Hand-made downloads (build_excel_template.py) live in the source tree, because
        # OUT is wiped on every build.
        src_assets = os.path.join(ROOT, "assets", lang)
        if os.path.isdir(src_assets):
            shutil.copytree(src_assets, os.path.join(OUT, "blog", lang, "assets"), dirs_exist_ok=True)

    # article pages
    for a in arts:
        lang, m = a["lang"], a["m"]
        url = url_for(a)
        title, desc = m.get("title", m["slug"]), m.get("meta_description", "")
        og = f"/blog/{lang}/{m['slug']}/og.jpg"
        build_og(os.path.join(OUT, "blog", lang, m["slug"], "og.jpg"), lang, title)
        alts = alternates_for_pair(by_pair, m["pair"])
        alt_map = {l: u for l, u in alts if l != "x-default"}
        menu = lang_menu(lang, alt_map, langs)
        siblings = [x for x in arts if x["lang"] == lang and x is not a]
        rel = "".join(f'<a href="/blog/{lang}/{s["m"]["slug"]}/">{html.escape(s["m"].get("title", ""))}</a>'
                      for s in siblings)
        # cross-link to the matching help section (inbound internal link for deep help pages)
        help_slug = PAIR_TO_HELP.get(m["pair"])
        if help_slug:
            rel = f'<a href="/help/{lang}/{help_slug}/">{HELP_CTA[lang]} &rarr;</a>' + rel
        t = I18N[lang]
        ld = article_jsonld(lang, title, desc, url, og, a["path"], a["date"])
        faq = extract_faq(a["body"])
        if len(faq) >= 2:
            ld["@graph"].append({"@type": "FAQPage", "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": ans}} for q, ans in faq]})
        # `term:` may name several terms ("A | B"); each needs its own definition paragraph.
        for name in [n.strip() for n in m.get("term", "").split("|") if n.strip()]:
            definition = extract_definition(a["body"], name, a["path"])
            if definition:
                ld["@graph"].append({"@type": "DefinedTerm", "name": name, "description": definition,
                                     "inLanguage": m["lang"], "url": url})
        # A "best apps" roundup names its apps in frontmatter `itemlist:` ("A | B | C", article
        # order), emitted as an ItemList so search and answer engines read the list as a list.
        # Names only: a ListItem url would claim each entry has its own page on this site.
        items = [n.strip() for n in m.get("itemlist", "").split("|") if n.strip()]
        if items:
            ld["@graph"].append({"@type": "ItemList", "name": title, "numberOfItems": len(items),
                                 "itemListElement": [{"@type": "ListItem", "position": i, "name": n}
                                                     for i, n in enumerate(items, 1)]})
        body_html = to_html(a["body"], lang)
        v = video_meta(m, a["path"])
        if v:
            ld["@graph"].append(video_jsonld(v, lang, desc))
            fig = video_html(v, lang)
            body_html = (body_html.replace("<h2", fig + "<h2", 1) if "<h2" in body_html else body_html + fig)
        # Lead with the publication date and add "Updated" only when the file really changed
        # later. git_date() is the last-commit date, so a repo-wide frontmatter edit would
        # otherwise stamp every article as updated today and bury when it was actually published.
        mod = git_date(a["path"])
        byline = (f'<p class="byline">{AUTHOR_LABEL[lang]}: <a href="{about_url(lang)}#author" rel="author">'
                  f'{AUTHOR["name"]}</a> &middot; <time datetime="{a["date"]}">{a["date"]}</time>'
                  + (f' &middot; {UPDATED[lang]} {mod}' if mod != a["date"] else "") + '</p>')
        body_html = (body_html.replace("</h1>", "</h1>" + byline, 1)
                     if "</h1>" in body_html else byline + body_html)
        page = (head(lang, title, desc, url, ld, alts, og, menu)
                + f'<main class="wrap"><nav class="crumb"><a href="{home_url(lang)}">{t["home"]}</a> / <a href="/blog/{lang}/">{t["blog"]}</a> / <span>{html.escape(title)}</span></nav>'
                + f'<article>{body_html}</article>{cta_block(lang)}'
                + f'<section class="related"><h2>{t["related"]}</h2>{rel}</section></main>' + foot(lang))
        d = os.path.join(OUT, "blog", lang, m["slug"])
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(page)

    # per-language index
    for lang in langs:
        t = I18N[lang]
        # Newest first. Tie-break on path so same-day topics land in a stable, reverse
        # file-number order rather than whatever glob returned.
        items = sorted((a for a in arts if a["lang"] == lang),
                       key=lambda a: (a["date"], a["path"]), reverse=True)
        cats = [c for c in CLUSTERS if any(category_of(a["m"]["pair"]) == c for a in items)]
        counts = {c: sum(1 for a in items if category_of(a["m"]["pair"]) == c) for c in cats}
        # Pure-CSS category filter: radios first, then the chips and cards as their siblings
        # (same `:checked` + sibling-selector trick as the landing lightbox / pricing toggle).
        # No JS, so every card stays in the HTML for crawlers even when a filter is applied.
        radios = '<input type="radio" name="blogcat" id="bc-all" checked>' + "".join(
            f'<input type="radio" name="blogcat" id="bc-{c}">' for c in cats)
        chips = (f'<div class="chips"><label class="chip" for="bc-all">{CAT_ALL[lang]} ({len(items)})</label>'
                 + "".join(f'<label class="chip" for="bc-{c}">{html.escape(CAT_LABELS[c][lang])} ({counts[c]})</label>'
                           for c in cats) + '</div>')
        cards = []
        for a in items:
            cat = category_of(a["m"]["pair"])
            mins = READ_MIN[lang].format(n=reading_minutes(a["body"]))
            cat_chip = (f'<span class="ccat">{html.escape(CAT_LABELS[cat][lang])}</span>' if cat else "")
            # The whole card is one <a>, so the category here is a plain label, not a second
            # clickable filter (nesting interactive elements inside a link is invalid HTML) —
            # filtering lives in the chip row above.
            cards.append(
                f'<a class="card{" cat-" + cat if cat else ""}" href="/blog/{lang}/{a["m"]["slug"]}/">'
                f'<p class="cmeta"><time datetime="{a["date"]}">{a["date"]}</time>'
                f'<span class="sep"> &middot; </span>{mins}</p>'
                f'<h2>{html.escape(a["m"].get("title", ""))}</h2>'
                f'<p>{html.escape(a["m"].get("meta_description", ""))}</p>'
                f'<p class="cfoot">{cat_chip}<span class="more">{READ_ARTICLE[lang]} &rarr;</span></p></a>')
        cards = f'<div class="blogfilter">{radios}{chips}<div class="cards">' + "".join(cards) + '</div></div>'
        url = f"{SITE}/blog/{lang}/"
        alts = [(l, f"{SITE}/blog/{l}/") for l in langs] + [("x-default", f"{SITE}/blog/{DEFAULT_LANG}/")]
        alt_map = {l: f"/blog/{l}/" for l in langs}
        menu = lang_menu(lang, alt_map, langs)
        ld = {"@context": "https://schema.org", "@type": "Blog", "name": t["blogTitle"],
              "description": t["blogDesc"], "inLanguage": bcp47(lang), "url": url,
              "publisher": {"@id": f"{SITE}/#organization"},
              "blogPost": [{"@type": "BlogPosting", "headline": a["m"].get("title", ""),
                            "url": f"{SITE}/blog/{lang}/{a['m']['slug']}/", "datePublished": a["date"],
                            "dateModified": git_date(a["path"]),
                            "inLanguage": bcp47(lang)} for a in items]}
        page = (head(lang, t["blogTitle"], t["blogDesc"], url, ld, alts, f"/blog/{lang}/assets/og-default.png", menu, og_type="website")
                + f'<main class="wrap"><nav class="crumb"><a href="{home_url(lang)}">{t["home"]}</a> / {t["blog"]}</nav>'
                + f'<h1>{t["blogH1"]}</h1><p>{t["blogIntro"]}</p>{cards}{cta_block(lang)}</main>' + foot(lang))
        open(os.path.join(OUT, "blog", lang, "index.html"), "w", encoding="utf-8", newline="\n").write(page)

    # /blog/ language dispatcher (noindex, not in sitemap)
    langs_js = json.dumps(langs)
    disp = f"""<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,follow">
<title>Blog - AI Budget Assistant</title>
<link rel="canonical" href="{SITE}/blog/{DEFAULT_LANG}/">
<script>(function(){{var L={langs_js};var m={{uk:'ua'}};
var n=(navigator.language||'en').slice(0,2).toLowerCase();n=m[n]||n;
location.replace(L.indexOf(n)>=0?'/blog/'+n+'/':'/blog/{DEFAULT_LANG}/');}})();</script>
</head><body>
<p>Continue to the blog: <a href="/blog/en/">English</a> | <a href="/blog/pl/">Polski</a></p>
</body></html>"""
    os.makedirs(os.path.join(OUT, "blog"), exist_ok=True)
    open(os.path.join(OUT, "blog", "index.html"), "w", encoding="utf-8", newline="\n").write(disp)

    # sitemap (NOT the dispatcher) + robots. lastmod = real git commit date of each
    # article's source .md; the /blog/<lang>/ index inherits its newest article's date.
    urls = [(f"{SITE}/", "weekly", "1.0", PUBLISH_DATE)]
    for lang in langs:
        lang_arts = [a for a in arts if a["lang"] == lang]
        idx_date = max((git_date(a["path"]) for a in lang_arts), default=PUBLISH_DATE)
        urls.append((f"{SITE}/blog/{lang}/", "weekly", "0.8", idx_date))
    for a in arts:
        urls.append((url_for(a), "monthly", "0.7", git_date(a["path"])))
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, cf, pr, lm in urls:
        sm.append(f"<url><loc>{u}</loc><lastmod>{lm}</lastmod><changefreq>{cf}</changefreq><priority>{pr}</priority></url>")
    sm.append("</urlset>")
    open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8", newline="\n").write("\n".join(sm))
    open(os.path.join(OUT, "robots.txt"), "w", encoding="utf-8", newline="\n").write(
        f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")

    lint_meta(arts)
    print(f"built {len(arts)} articles in {len(langs)} langs ({','.join(langs)}) -> {OUT}")

if __name__ == "__main__":
    build()
