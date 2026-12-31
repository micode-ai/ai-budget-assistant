# -*- coding: utf-8 -*-
"""
Build the static, SEO-optimized multi-language marketing landing for ai-budget.pl.

apex = this static landing (Polish default; others at /<lang>/). The Expo app
moves to https://app.ai-budget.pl. Blog stays at /blog.

Features:
- SEO: keyword-rich title/H1/intro per market, hreflang (+x-default=en), JSON-LD
  @graph (WebSite + Organization + SoftwareApplication + FAQPage), heading
  hierarchy, internal link to blog, static HTML + inline CSS.
- Clickable feature cards -> pure-CSS (:target) lightbox showing the per-language
  app screenshot (from feature_graphics/marketing/<lang>/, resized for web).
- Footer with the MiCode Sp. z o.o. company logo + copyright (like eksiegowyai.pl).

BASE/ROBOTS gate the noindex /preview build vs the apex cutover:
  preview: LANDING_BASE=preview ROBOTS="noindex,follow"
  cutover: LANDING_BASE=""      ROBOTS="index,follow,max-image-preview:large"
"""
import os, re, json, html, glob, shutil, sys, urllib.parse
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "site")

# reuse the blog/help generators: git_date + org_node + read_articles (blog markdown)
# and build_help SECTIONS/DOCS (help markdown) for the llms-full.txt content mirror.
sys.path.insert(0, os.path.join(ROOT, "..", "help"))
sys.path.insert(0, os.path.join(ROOT, "..", "seo"))
import build_blog as bb  # noqa: E402  (importing does not run build(); guarded by __main__)
import build_help as bh  # noqa: E402
sys.path.insert(0, ROOT)
from deck_copy import DECK, SLIDE_KEYS, SLIDE_VISUALS, SLIDE_MORE  # noqa: E402  homepage feature deck
from mcp_copy import MCP_PAGE, MCP_URL  # noqa: E402  the /mcp/ connector page
bcp47 = bb.bcp47
git_date = bb.git_date
FEAT = os.path.join(ROOT, "..", "feature_graphics", "by-language")  # clean raw screenshots (no headline plaque)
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
FROM_BLOG_TITLE = {"en": "From the blog", "pl": "Z bloga", "de": "Aus dem Blog", "es": "Del blog",
                   "fr": "Du blog", "ru": "Из блога", "ua": "З блогу", "be": "З блога", "nl": "Uit de blog",
                   "pt": "Do blog", "br": "Do blog"}
LEGAL_BASE = "https://micode-ai.github.io/ai-budget-assistant"
SUPPORT_EMAIL = "perevertkinma@gmail.com"
LEGAL_LABELS = {  # (privacy, terms, cookies)
 "en": ("Privacy", "Terms", "Cookies"), "pl": ("Prywatność", "Regulamin", "Cookie"),
 "de": ("Datenschutz", "AGB", "Cookies"), "es": ("Privacidad", "Términos", "Cookies"),
 "fr": ("Confidentialité", "Conditions", "Cookies"), "ru": ("Конфиденциальность", "Условия", "Cookie"),
 "ua": ("Конфіденційність", "Умови", "Cookie"), "be": ("Прыватнасць", "Умовы", "Cookie"),
 "nl": ("Privacy", "Voorwaarden", "Cookies"),
 "pt": ("Privacidade", "Termos", "Cookies"), "br": ("Privacidade", "Termos", "Cookies")}
# Cookie Policy page content (pl + en; other langs link to the en page)
COOKIES = {
 "en": ("Cookie Policy - AI Budget Assistant",
        "How ai-budget.pl uses cookies and Google Analytics, and how to manage your consent.",
        "Cookie Policy",
        "<h2>What cookies we use</h2><p>This website uses <strong>Google Analytics 4</strong> to measure traffic and improve the site. "
        "GA4 sets analytics cookies (such as <code>_ga</code>) to count visits and understand how pages are used. We do not use advertising or cross-site tracking cookies.</p>"
        "<h2>Your consent</h2><p>Analytics is off by default. GA4 loads <strong>only after you click Accept</strong> on the cookie banner. "
        "If you Decline, no analytics cookies are set. To change your choice, clear this site's data in your browser and the banner will appear again.</p>"
        "<h2>What is collected</h2><p>Besides page views we record anonymous interactions with the page - which buttons and links you click, a language switch, and the monthly/yearly pricing toggle - so we can see which parts of the site are useful. Analytics data is aggregated and does not identify you. This website does not collect your name, email or financial data.</p>"
        "<h2>More information</h2><p>For how the AI Budget Assistant app handles your account and financial data, see the full "
        "<a href=\"__PRIV__\">Privacy Policy</a> and <a href=\"__TERMS__\">Terms of Service</a>. "
        "Data controller: MICODE Sp. z o.o. Contact: <a href=\"mailto:__MAIL__\">__MAIL__</a>.</p><p><em>Last updated: August 2026.</em></p>"),
 "pl": ("Polityka cookie - AI Budget Assistant",
        "Jak ai-budget.pl używa plików cookie i Google Analytics oraz jak zarządzać zgodą.",
        "Polityka cookie",
        "<h2>Jakie pliki cookie wykorzystujemy</h2><p>Ta strona używa <strong>Google Analytics 4</strong> do analizy ruchu i ulepszania serwisu. "
        "GA4 ustawia pliki cookie analityczne (np. <code>_ga</code>), aby liczyć wizyty i rozumieć, jak korzystasz ze stron. Nie używamy plików cookie reklamowych ani śledzących między witrynami.</p>"
        "<h2>Twoja zgoda</h2><p>Analityka jest domyślnie wyłączona. GA4 ładuje się <strong>dopiero po kliknięciu Akceptuję</strong> w banerze cookie. "
        "Jeśli klikniesz Odrzuć, żadne pliki cookie analityczne nie zostaną ustawione. Aby zmienić wybór, wyczyść dane tej strony w przeglądarce, a baner pojawi się ponownie.</p>"
        "<h2>Co zbieramy</h2><p>Oprócz odsłon stron zapisujemy anonimowe interakcje ze stroną - które przyciski i linki klikasz, zmianę języka oraz przełącznik cennika miesięcznie/rocznie - aby wiedzieć, które części serwisu są przydatne. Dane analityczne są zagregowane i nie identyfikują Ciebie. Ta strona nie zbiera imienia, adresu e-mail ani danych finansowych.</p>"
        "<h2>Więcej informacji</h2><p>Jak aplikacja AI Budget Assistant przetwarza dane konta i finansowe, opisuje pełna "
        "<a href=\"__PRIV__\">Polityka prywatności</a> i <a href=\"__TERMS__\">Regulamin</a>. "
        "Administrator danych: MICODE Sp. z o.o. Kontakt: <a href=\"mailto:__MAIL__\">__MAIL__</a>.</p><p><em>Ostatnia aktualizacja: sierpień 2026.</em></p>"),
}

def legal_lang(lang):
    return "pl" if lang == "pl" else "en"

def priv_url(lang):
    return "/privacy/" if lang == "pl" else "/en/privacy/"

def terms_url(lang):
    return "/terms/" if lang == "pl" else "/en/terms/"

def cookies_url(lang):
    return "/cookies/" if lang == "pl" else "/en/cookies/"

LEGAL_DIR = os.path.join(ROOT, "legal")
LEGAL_TITLES = {
 "privacy": {"en": "Privacy Policy - AI Budget Assistant", "pl": "Polityka prywatności - AI Budget Assistant"},
 "terms": {"en": "Terms of Service - AI Budget Assistant", "pl": "Regulamin - AI Budget Assistant"}}
LEGAL_DESC = {
 "privacy": {"en": "Privacy Policy for AI Budget Assistant by MiCode Sp. z o.o.",
             "pl": "Polityka prywatności AI Budget Assistant, MiCode Sp. z o.o."},
 "terms": {"en": "Terms of Service for AI Budget Assistant by MiCode Sp. z o.o.",
           "pl": "Regulamin AI Budget Assistant, MiCode Sp. z o.o."}}

def about_url(lang):
    return "/about/" if lang == "pl" else f"/{lang}/about/"

ABOUT_LABELS = {"en": "About", "pl": "O nas", "de": "Über uns", "es": "Acerca de", "fr": "À propos",
                "ru": "О нас", "ua": "Про нас", "be": "Пра нас", "nl": "Over ons",
                "pt": "Sobre nós", "br": "Sobre nós"}
HELP_LABELS = {"en": "Help", "pl": "Pomoc", "de": "Hilfe", "es": "Ayuda", "fr": "Aide",
               "ru": "Помощь", "ua": "Довідка", "be": "Дапамога", "nl": "Help",
               "pt": "Ajuda", "br": "Ajuda"}

# Pricing (ABA landing pricing page): single source of truth is
# apps/api/src/modules/subscriptions/pricing-data.json (tech-debt
# pricing-table-triple-copy) — the SAME file subscriptions.service.ts and
# setup-stripe-products.ts import directly. Its amounts are ints in minor
# units (cents/groszy/kopecks); convert to float major units for display.
_PRICING_JSON_PATH = os.path.join(
    ROOT, "..", "..", "..", "apps", "api", "src", "modules", "subscriptions", "pricing-data.json"
)
with open(_PRICING_JSON_PATH, encoding="utf-8") as _f:
    _pricing_raw = json.load(_f)["currencies"]
CURRENCY_PRICING = {
    code: {
        "symbol": v["symbol"],
        "pro_m": v["pro_monthly"] / 100,
        "pro_y": v["pro_yearly"] / 100,
        "biz_m": v["biz_monthly"] / 100,
        "biz_y": v["biz_yearly"] / 100,
    }
    for code, v in _pricing_raw.items()
}
# be (Belarusian) has no BYN in CURRENCY_PRICING and no Stripe price for it,
# so it falls back to USD display (confirmed intended behavior, not a bug).
# br (pt-BR) shows BRL (its own row in pricing-data.json and its own Stripe prices,
# STRIPE_*_PRICE_ID_BRL). pt (pt-PT) is a eurozone market like de/es/fr/nl and shows the
# existing EUR price.
LANG_CURRENCY = {
    "en": "USD", "pl": "PLN", "de": "EUR", "es": "EUR", "fr": "EUR",
    "ru": "RUB", "ua": "UAH", "be": "USD", "nl": "EUR", "pt": "EUR", "br": "BRL",
}
TIER_KEYS = ["free", "pro", "business"]
TIER_NAMES = {"free": "Free", "pro": "Pro", "business": "Business"}

def tier_amounts(lang, tier):
    """Return (monthly, yearly) float amounts in the language's display currency."""
    if tier == "free":
        return 0.0, 0.0
    cur = CURRENCY_PRICING[LANG_CURRENCY[lang]]
    prefix = "pro" if tier == "pro" else "biz"
    return cur[f"{prefix}_m"], cur[f"{prefix}_y"]

# per-currency display convention: symbol position + decimal separator. USD is the only
# prefix+dot market; EUR/PLN/RUB/UAH put the symbol after the amount with a comma decimal.
# BRL is prefix+comma with no space ("R$14,90"), matching the app's formatCurrency.
# (display only — the JSON-LD Offer price stays a machine-readable dot-decimal number.)
CURRENCY_FORMAT = {
    "USD": ("pre", "."), "EUR": ("post", ","), "PLN": ("post", ","),
    "RUB": ("post", ","), "UAH": ("post", ","), "BRL": ("pre", ","),
}
def fmt_price(cur, amount):
    pos, dec = CURRENCY_FORMAT.get(cur, ("pre", "."))
    sym = CURRENCY_PRICING[cur]["symbol"]
    num = f"{amount:.2f}".replace(".", dec)
    return f"{num} {sym}" if pos == "post" else f"{sym}{num}"

def tier_price_display(lang, tier):
    """Return (monthly, yearly) price strings in the market's convention, e.g.
    ('$4.99', '$29.99') for USD or ('14,99 zł', '89,99 zł') for PLN."""
    cur = LANG_CURRENCY[lang]
    m, y = tier_amounts(lang, tier)
    return fmt_price(cur, m), fmt_price(cur, y)

def app_url(loc, lang, plan=None):
    """Link into the web app, tagged so a registration can be traced back to the page,
    the section and the language that produced it. `loc` MUST use the same vocabulary as
    the GA4 tracker's loc() (nav/hero/band/pricing_card/footer/...) - the click is
    reported by the tracker and the signup by the API, and if the two disagree on the
    section name the funnel silently splits in half. Only first touch is kept client-side,
    so these params say where a visit started, never that a later signup is attributable
    across sessions."""
    # `&amp;`, not a bare `&`: these land inside an HTML attribute, and `lang` is a real
    # named character reference. HTML5 happens not to decode `&lang=` (the entity needs its
    # semicolon, and an `=` after an unterminated reference is left alone "for historical
    # reasons"), but relying on that is a trap for the next param someone adds. getAttribute()
    # hands the tracker the decoded value either way, so cta_click detection is unaffected.
    q = f"src=landing&amp;loc={loc}&amp;lang={bcp47(lang)}"
    if plan:
        q += f"&amp;plan={plan}"
    return f"{APP}?{q}"

def play_url(loc, lang):
    """Link to the Play listing, tagged so an INSTALL can be traced back the way a web
    signup already is. Two schemes on purpose: our own src/loc/lang is what
    parseAcquisition prefers and is the only one carrying the language, while the utm
    pair is what Play Console's own acquisition reports read. A referrer is written
    once, at install, and can never be re-tagged afterwards, so emitting both now is
    cheaper than discovering later that the breakdown we want was never recorded.
    `src` is always "landing" here - unlike app_url, this file has only one traffic
    source for the Play link.

    The bare PLAY prefix must stay first: this file's own GA4 tracker detects a store
    click with indexOf(PLAY) === 0. And `&amp;`, not `&`, for the same reason as
    app_url — this lands inside an HTML attribute."""
    ref = urllib.parse.urlencode({
        "src": "landing", "loc": loc, "lang": bcp47(lang),
        "utm_source": "landing", "utm_medium": loc,
    })
    return f"{PLAY}&amp;referrer={urllib.parse.quote(ref, safe='')}"

def pricing_url(lang):
    return "/pricing/" if lang == "pl" else f"/{lang}/pricing/"

PRICING_LABELS = {
    "en": "Pricing", "pl": "Cennik", "de": "Preise", "es": "Precios", "fr": "Tarifs",
    "ru": "Тарифы", "ua": "Тарифи", "be": "Тарыфы", "nl": "Prijzen", "pt": "Preços", "br": "Preços",
}

PRICING = {
 "en": {
   "title": "Pricing - AI Budget Assistant",
   "meta": "Simple, transparent pricing for AI Budget Assistant. Free forever, or upgrade to Pro or Business for more AI requests, accounts and analytics.",
   "h1": "Simple, transparent pricing",
   "sub": "Start free. Pro and Business come with a 7-day free trial — cancel before it ends and you pay nothing.",
   "toggle_monthly": "Monthly", "toggle_yearly": "Yearly", "toggle_save": "Save with yearly",
   "popular": "POPULAR", "cta_free": "Open the app", "cta_paid": "Start free trial",
   "per_month": "/month", "per_year": "/year",
   "tier_free_subtitle": "Everything you need to start budgeting",
   "tier_free_features": ["Full expense & budget tracking", "Voice and receipt capture", "Bank statement import",
                            "Telegram, WhatsApp & Slack bots", "Up to 3 accounts", "2 members per account", "50 AI requests/month"],
   "tier_pro_subtitle": "For power users and small families", "tier_pro_intro": "Everything in Free, plus:",
   "tier_pro_features": ["300 AI requests/month", "Up to 5 accounts", "Up to 5 members per account",
                           "AI spending stories and savings tips", "AI import of PDF bank statements", "Basket price comparison between stores"],
   "tier_biz_subtitle": "For larger households and teams", "tier_biz_intro": "Everything in Pro, plus:",
   "tier_biz_features": ["Unlimited AI requests", "Unlimited accounts", "Unlimited members", "Weekly report by email"],
   "faq_title": "Pricing questions",
   "faq": [
     ("Is the app free?", "Yes, the core features are free forever. Pro and Business unlock higher AI limits, more accounts and advanced analytics."),
     ("Can I cancel anytime?", "Yes. Cancel anytime from Settings — you'll keep access until the end of your current billing period."),
     ("What happens after the free trial?", "If you don't cancel, your card is charged automatically at the end of the 7-day trial. You'll get a reminder before the trial ends."),
     ("Which currencies can I pay in?", "Prices are shown in your local currency automatically (USD, EUR, PLN, GBP, UAH, RUB or BRL) when you upgrade in the app."),
   ],
 },
 "pl": {
   "title": "Cennik - AI Budget Assistant",
   "meta": "Proste, przejrzyste ceny AI Budget Assistant. Darmowy na zawsze, albo przejdź na Pro lub Business po więcej zapytań AI, kont i analiz.",
   "h1": "Proste, przejrzyste ceny",
   "sub": "Zacznij za darmo. Plany Pro i Business mają 7-dniowy bezpłatny okres próbny — anuluj przed jego końcem, a nic nie zapłacisz.",
   "toggle_monthly": "Miesięcznie", "toggle_yearly": "Rocznie", "toggle_save": "Oszczędzaj rocznie",
   "popular": "POPULARNY", "cta_free": "Otwórz aplikację", "cta_paid": "Rozpocznij okres próbny",
   "per_month": "/miesiąc", "per_year": "/rok",
   "tier_free_subtitle": "Wszystko, czego potrzebujesz, aby zacząć budżetować",
   "tier_free_features": ["Pełne śledzenie wydatków i budżetów", "Dodawanie głosem i skan paragonów", "Import wyciągów bankowych",
                            "Boty Telegram, WhatsApp i Slack", "Do 3 kont", "2 członków na konto", "50 zapytań AI miesięcznie"],
   "tier_pro_subtitle": "Dla zaawansowanych użytkowników i mniejszych rodzin", "tier_pro_intro": "Wszystko z Free, plus:",
   "tier_pro_features": ["300 zapytań AI miesięcznie", "Do 5 kont", "Do 5 członków na konto",
                           "Podsumowania wydatków i porady oszczędzania od AI", "Import wyciągów PDF przez AI", "Porównanie cen koszyka między sklepami"],
   "tier_biz_subtitle": "Dla większych gospodarstw domowych i zespołów", "tier_biz_intro": "Wszystko z Pro, plus:",
   "tier_biz_features": ["Nielimitowane zapytania AI", "Nielimitowane konta", "Nielimitowani członkowie", "Cotygodniowy raport e-mailem"],
   "faq_title": "Pytania o ceny",
   "faq": [
     ("Czy aplikacja jest darmowa?", "Tak, podstawowe funkcje są darmowe na zawsze. Pro i Business odblokowują wyższe limity AI, więcej kont i zaawansowane analizy."),
     ("Czy mogę zrezygnować w dowolnym momencie?", "Tak. Zrezygnuj w dowolnym momencie w Ustawieniach — zachowasz dostęp do końca opłaconego okresu."),
     ("Co się dzieje po okresie próbnym?", "Jeśli nie zrezygnujesz, karta zostanie obciążona automatycznie po zakończeniu 7-dniowego okresu próbnego. Przypomnimy Ci przed jego końcem."),
     ("W jakiej walucie płacę?", "Ceny są pokazywane automatycznie w Twojej lokalnej walucie (USD, EUR, PLN, GBP, UAH, RUB lub BRL) podczas ulepszania planu w aplikacji."),
   ],
 },
 "de": {
   "title": "Preise - AI Budget Assistant",
   "meta": "Einfache, transparente Preise für AI Budget Assistant. Für immer kostenlos, oder upgrade auf Pro oder Business für mehr KI-Anfragen, Konten und Analysen.",
   "h1": "Einfache, transparente Preise",
   "sub": "Kostenlos starten. Pro und Business haben eine 7-tägige kostenlose Testphase — kündigst du vor ihrem Ende, zahlst du nichts.",
   "toggle_monthly": "Monatlich", "toggle_yearly": "Jährlich", "toggle_save": "Jährlich sparen",
   "popular": "BELIEBT", "cta_free": "App öffnen", "cta_paid": "Testphase starten",
   "per_month": "/Monat", "per_year": "/Jahr",
   "tier_free_subtitle": "Alles, was du zum Budgetieren brauchst",
   "tier_free_features": ["Vollständige Ausgaben- und Budgetverfolgung", "Erfassung per Sprache und Beleg-Scan", "Bankauszug-Import",
                            "Telegram-, WhatsApp- und Slack-Bots", "Bis zu 3 Konten", "2 Mitglieder pro Konto", "50 KI-Anfragen pro Monat"],
   "tier_pro_subtitle": "Für Power-User und kleinere Familien", "tier_pro_intro": "Alles aus Free, plus:",
   "tier_pro_features": ["300 KI-Anfragen pro Monat", "Bis zu 5 Konten", "Bis zu 5 Mitglieder pro Konto",
                           "KI-Ausgabenberichte und Spartipps", "KI-Import von PDF-Kontoauszügen", "Warenkorb-Preisvergleich zwischen Geschäften"],
   "tier_biz_subtitle": "Für größere Haushalte und Teams", "tier_biz_intro": "Alles aus Pro, plus:",
   "tier_biz_features": ["Unbegrenzte KI-Anfragen", "Unbegrenzte Konten", "Unbegrenzte Mitglieder", "Wöchentlicher Bericht per E-Mail"],
   "faq_title": "Fragen zu den Preisen",
   "faq": [
     ("Ist die App kostenlos?", "Ja, die Kernfunktionen sind für immer kostenlos. Pro und Business schalten höhere KI-Limits, mehr Konten und erweiterte Analysen frei."),
     ("Kann ich jederzeit kündigen?", "Ja. Kündige jederzeit in den Einstellungen — du behältst den Zugriff bis zum Ende deines aktuellen Abrechnungszeitraums."),
     ("Was passiert nach der Testphase?", "Wenn du nicht kündigst, wird deine Karte am Ende der 7-tägigen Testphase automatisch belastet. Du bekommst vorher eine Erinnerung."),
     ("In welcher Währung zahle ich?", "Die Preise werden beim Upgrade in der App automatisch in deiner lokalen Währung angezeigt (USD, EUR, PLN, GBP, UAH, RUB oder BRL)."),
   ],
 },
 "es": {
   "title": "Precios - AI Budget Assistant",
   "meta": "Precios simples y transparentes de AI Budget Assistant. Gratis para siempre, o actualiza a Pro o Business para más solicitudes de IA, cuentas y análisis.",
   "h1": "Precios simples y transparentes",
   "sub": "Empieza gratis. Pro y Business incluyen una prueba gratuita de 7 días: si cancelas antes de que termine, no pagas nada.",
   "toggle_monthly": "Mensual", "toggle_yearly": "Anual", "toggle_save": "Ahorra en anual",
   "popular": "POPULAR", "cta_free": "Abrir la app", "cta_paid": "Iniciar prueba gratis",
   "per_month": "/mes", "per_year": "/año",
   "tier_free_subtitle": "Todo lo que necesitas para empezar a presupuestar",
   "tier_free_features": ["Seguimiento completo de gastos y presupuestos", "Captura por voz y escaneo de recibos", "Importación de extractos bancarios",
                            "Bots de Telegram, WhatsApp y Slack", "Hasta 3 cuentas", "2 miembros por cuenta", "50 solicitudes de IA al mes"],
   "tier_pro_subtitle": "Para usuarios avanzados y familias pequeñas", "tier_pro_intro": "Todo lo de Free, más:",
   "tier_pro_features": ["300 solicitudes de IA al mes", "Hasta 5 cuentas", "Hasta 5 miembros por cuenta",
                           "Resúmenes de gastos y consejos de ahorro con IA", "Importación con IA de extractos bancarios en PDF", "Comparación del precio de la cesta entre tiendas"],
   "tier_biz_subtitle": "Para hogares y equipos más grandes", "tier_biz_intro": "Todo lo de Pro, más:",
   "tier_biz_features": ["Solicitudes de IA ilimitadas", "Cuentas ilimitadas", "Miembros ilimitados", "Informe semanal por correo"],
   "faq_title": "Preguntas sobre precios",
   "faq": [
     ("¿La app es gratis?", "Sí, las funciones básicas son gratis para siempre. Pro y Business desbloquean más límites de IA, más cuentas y análisis avanzados."),
     ("¿Puedo cancelar cuando quiera?", "Sí. Cancela cuando quieras desde Ajustes — mantendrás el acceso hasta el final del periodo de facturación actual."),
     ("¿Qué pasa después de la prueba gratuita?", "Si no cancelas, tu tarjeta se cobrará automáticamente al terminar los 7 días de prueba. Te avisaremos antes de que empiece el cobro."),
     ("¿En qué moneda pago?", "Los precios se muestran automáticamente en tu moneda local (USD, EUR, PLN, GBP, UAH, RUB o BRL) al mejorar tu plan en la app."),
   ],
 },
 "fr": {
   "title": "Tarifs - AI Budget Assistant",
   "meta": "Tarifs simples et transparents pour AI Budget Assistant. Gratuit pour toujours, ou passez à Pro ou Business pour plus de requêtes IA, comptes et analyses.",
   "h1": "Des tarifs simples et transparents",
   "sub": "Commencez gratuitement. Pro et Business incluent un essai gratuit de 7 jours : annulez avant la fin et vous ne payez rien.",
   "toggle_monthly": "Mensuel", "toggle_yearly": "Annuel", "toggle_save": "Économisez en annuel",
   "popular": "POPULAIRE", "cta_free": "Ouvrir l'appli", "cta_paid": "Démarrer l'essai gratuit",
   "per_month": "/mois", "per_year": "/an",
   "tier_free_subtitle": "Tout ce qu'il faut pour commencer à budgétiser",
   "tier_free_features": ["Suivi complet des dépenses et budgets", "Saisie vocale et scan de reçus", "Import des relevés bancaires",
                            "Bots Telegram, WhatsApp et Slack", "Jusqu'à 3 comptes", "2 membres par compte", "50 requêtes IA par mois"],
   "tier_pro_subtitle": "Pour les utilisateurs avancés et les petites familles", "tier_pro_intro": "Tout ce qui est dans Free, plus :",
   "tier_pro_features": ["300 requêtes IA par mois", "Jusqu'à 5 comptes", "Jusqu'à 5 membres par compte",
                           "Récits de dépenses et conseils d'économies par IA", "Import par IA des relevés bancaires PDF", "Comparaison du prix du panier entre magasins"],
   "tier_biz_subtitle": "Pour les foyers et équipes plus grands", "tier_biz_intro": "Tout ce qui est dans Pro, plus :",
   "tier_biz_features": ["Requêtes IA illimitées", "Comptes illimités", "Membres illimités", "Rapport hebdomadaire par e-mail"],
   "faq_title": "Questions sur les tarifs",
   "faq": [
     ("L'appli est-elle gratuite ?", "Oui, les fonctions de base sont gratuites pour toujours. Pro et Business débloquent plus de requêtes IA, plus de comptes et des analyses avancées."),
     ("Puis-je annuler à tout moment ?", "Oui. Annulez à tout moment depuis les Paramètres — vous gardez l'accès jusqu'à la fin de la période de facturation en cours."),
     ("Que se passe-t-il après l'essai gratuit ?", "Si vous n'annulez pas, votre carte est débitée automatiquement à la fin des 7 jours d'essai. Vous recevrez un rappel avant le début du prélèvement."),
     ("Dans quelle devise vais-je payer ?", "Les prix s'affichent automatiquement dans votre devise locale (USD, EUR, PLN, GBP, UAH, RUB ou BRL) lors de la mise à niveau dans l'appli."),
   ],
 },
 "ru": {
   "title": "Тарифы - AI Budget Assistant",
   "meta": "Простые и понятные тарифы AI Budget Assistant. Бесплатно навсегда, либо перейдите на Pro или Business — больше ИИ-запросов, счетов и аналитики.",
   "h1": "Простые и понятные тарифы",
   "sub": "Начните бесплатно. В Pro и Business есть 7-дневный бесплатный пробный период — отмените до его окончания, и платить ничего не придётся.",
   "toggle_monthly": "Помесячно", "toggle_yearly": "Ежегодно", "toggle_save": "Выгоднее за год",
   "popular": "ПОПУЛЯРНЫЙ", "cta_free": "Открыть приложение", "cta_paid": "Начать бесплатный период",
   "per_month": "/мес.", "per_year": "/год",
   "tier_free_subtitle": "Всё, что нужно, чтобы начать вести бюджет",
   "tier_free_features": ["Полный учёт расходов и бюджетов", "Добавление голосом и сканирование чеков", "Импорт банковских выписок",
                            "Боты Telegram, WhatsApp и Slack", "До 3 счетов", "2 участника на счёт", "50 ИИ-запросов в месяц"],
   "tier_pro_subtitle": "Для активных пользователей и небольших семей", "tier_pro_intro": "Всё из Free, плюс:",
   "tier_pro_features": ["300 ИИ-запросов в месяц", "До 5 счетов", "До 5 участников на счёт",
                           "ИИ-разборы трат и советы по экономии", "ИИ-импорт банковских выписок в PDF", "Сравнение цен корзины между магазинами"],
   "tier_biz_subtitle": "Для больших семей и команд", "tier_biz_intro": "Всё из Pro, плюс:",
   "tier_biz_features": ["Неограниченные ИИ-запросы", "Неограниченное количество счетов", "Неограниченное количество участников", "Еженедельный отчёт на почту"],
   "faq_title": "Вопросы о тарифах",
   "faq": [
     ("Приложение бесплатное?", "Да, базовые функции бесплатны навсегда. Pro и Business открывают больше лимитов ИИ, счетов и расширенную аналитику."),
     ("Можно отменить подписку в любой момент?", "Да. Отмените в любой момент в Настройках — доступ сохранится до конца оплаченного периода."),
     ("Что будет после пробного периода?", "Если вы не отмените подписку, карта будет списана автоматически по окончании 7-дневного пробного периода. Мы напомним вам заранее."),
     ("В какой валюте я плачу?", "Цены автоматически показываются в вашей локальной валюте (USD, EUR, PLN, GBP, UAH, RUB или BRL) при оформлении подписки в приложении."),
   ],
 },
 "ua": {
   "title": "Тарифи - AI Budget Assistant",
   "meta": "Прості й прозорі тарифи AI Budget Assistant. Безкоштовно назавжди, або перейдіть на Pro чи Business — більше ШІ-запитів, рахунків і аналітики.",
   "h1": "Прості й прозорі тарифи",
   "sub": "Почніть безкоштовно. У Pro та Business є 7-денний безкоштовний пробний період — скасуйте до його завершення, і нічого не заплатите.",
   "toggle_monthly": "Щомісяця", "toggle_yearly": "Щороку", "toggle_save": "Вигідніше за рік",
   "popular": "ПОПУЛЯРНИЙ", "cta_free": "Відкрити застосунок", "cta_paid": "Почати пробний період",
   "per_month": "/міс.", "per_year": "/рік",
   "tier_free_subtitle": "Усе, що потрібно, щоб почати вести бюджет",
   "tier_free_features": ["Повний облік витрат і бюджетів", "Додавання голосом і сканування чеків", "Імпорт банківських виписок",
                            "Боти Telegram, WhatsApp і Slack", "До 3 рахунків", "2 учасники на рахунок", "50 ШІ-запитів на місяць"],
   "tier_pro_subtitle": "Для активних користувачів і невеликих родин", "tier_pro_intro": "Усе з Free, плюс:",
   "tier_pro_features": ["300 ШІ-запитів на місяць", "До 5 рахунків", "До 5 учасників на рахунок",
                           "ШІ-огляди витрат і поради щодо економії", "ШІ-імпорт банківських виписок у PDF", "Порівняння цін кошика між магазинами"],
   "tier_biz_subtitle": "Для більших родин і команд", "tier_biz_intro": "Усе з Pro, плюс:",
   "tier_biz_features": ["Необмежені ШІ-запити", "Необмежена кількість рахунків", "Необмежена кількість учасників", "Щотижневий звіт на пошту"],
   "faq_title": "Питання про тарифи",
   "faq": [
     ("Застосунок безкоштовний?", "Так, базові функції безкоштовні назавжди. Pro та Business відкривають більше лімітів ШІ, рахунків і розширену аналітику."),
     ("Чи можна скасувати підписку в будь-який момент?", "Так. Скасуйте в будь-який момент у Налаштуваннях — доступ збережеться до кінця оплаченого періоду."),
     ("Що станеться після пробного періоду?", "Якщо ви не скасуєте підписку, картку буде автоматично списано після закінчення 7-денного пробного періоду. Ми нагадаємо заздалегідь."),
     ("У якій валюті я плачу?", "Ціни автоматично показуються у вашій локальній валюті (USD, EUR, PLN, GBP, UAH, RUB або BRL) під час оновлення плану в застосунку."),
   ],
 },
 "be": {
   "title": "Тарыфы - AI Budget Assistant",
   "meta": "Простыя і празрыстыя тарыфы AI Budget Assistant. Бясплатна назаўжды, або перайдзіце на Pro ці Business — больш ШІ-запытаў, рахункаў і аналітыкі.",
   "h1": "Простыя і празрыстыя тарыфы",
   "sub": "Пачніце бясплатна. У Pro і Business ёсць 7-дзённы бясплатны пробны перыяд — адмяніце да яго заканчэння, і нічога не заплаціце.",
   "toggle_monthly": "Штомесяц", "toggle_yearly": "Штогод", "toggle_save": "Выгадней за год",
   "popular": "ПАПУЛЯРНЫ", "cta_free": "Адкрыць дадатак", "cta_paid": "Пачаць пробны перыяд",
   "per_month": "/мес.", "per_year": "/год",
   "tier_free_subtitle": "Усё, што трэба, каб пачаць весці бюджэт",
   "tier_free_features": ["Поўны ўлік выдаткаў і бюджэтаў", "Дадаванне голасам і сканаванне чэкаў", "Імпарт банкаўскіх выпісак",
                            "Боты Telegram, WhatsApp і Slack", "Да 3 рахункаў", "2 удзельнікі на рахунак", "50 ШІ-запытаў у месяц"],
   "tier_pro_subtitle": "Для актыўных карыстальнікаў і невялікіх сем'яў", "tier_pro_intro": "Усё з Free, плюс:",
   "tier_pro_features": ["300 ШІ-запытаў у месяц", "Да 5 рахункаў", "Да 5 удзельнікаў на рахунак",
                           "ШІ-агляды выдаткаў і парады па эканоміі", "ШІ-імпарт банкаўскіх выпісак у PDF", "Параўнанне цэн кошыка паміж крамамі"],
   "tier_biz_subtitle": "Для большых сем'яў і каманд", "tier_biz_intro": "Усё з Pro, плюс:",
   "tier_biz_features": ["Неабмежаваныя ШІ-запыты", "Неабмежаваная колькасць рахункаў", "Неабмежаваная колькасць удзельнікаў", "Штотыднёвая справаздача на пошту"],
   "faq_title": "Пытанні пра тарыфы",
   "faq": [
     ("Дадатак бясплатны?", "Так, базавыя функцыі бясплатныя назаўжды. Pro і Business адкрываюць больш лімітаў ШІ, рахункаў і пашыраную аналітыку."),
     ("Ці можна адмяніць падпіску ў любы момант?", "Так. Адмяніце ў любы момант у Налады — доступ захаваецца да канца аплачанага перыяду."),
     ("Што адбудзецца пасля пробнага перыяду?", "Калі вы не адмовіцеся ад падпіскі, картка будзе аўтаматычна спісана пасля заканчэння 7-дзённага пробнага перыяду. Мы нагадаем загадзя."),
     ("У якой валюце я плачу?", "Цэны аўтаматычна паказваюцца ў вашай лакальнай валюце (USD, EUR, PLN, GBP, UAH, RUB або BRL) падчас абнаўлення плана ў дадатку."),
   ],
 },
 "nl": {
   "title": "Prijzen - AI Budget Assistant",
   "meta": "Eenvoudige, transparante prijzen voor AI Budget Assistant. Voor altijd gratis, of upgrade naar Pro of Business voor meer AI-verzoeken, accounts en analyses.",
   "h1": "Eenvoudige, transparante prijzen",
   "sub": "Begin gratis. Pro en Business hebben een gratis proefperiode van 7 dagen — zeg je op vóór het einde, dan betaal je niets.",
   "toggle_monthly": "Maandelijks", "toggle_yearly": "Jaarlijks", "toggle_save": "Bespaar jaarlijks",
   "popular": "POPULAIR", "cta_free": "App openen", "cta_paid": "Start gratis proefperiode",
   "per_month": "/maand", "per_year": "/jaar",
   "tier_free_subtitle": "Alles wat je nodig hebt om te beginnen met budgetteren",
   "tier_free_features": ["Volledig bijhouden van uitgaven en budgetten", "Vastleggen via spraak en bonscan", "Bankafschrift importeren",
                            "Telegram-, WhatsApp- en Slack-bots", "Tot 3 accounts", "2 leden per account", "50 AI-verzoeken per maand"],
   "tier_pro_subtitle": "Voor poweruser en kleinere gezinnen", "tier_pro_intro": "Alles uit Free, plus:",
   "tier_pro_features": ["300 AI-verzoeken per maand", "Tot 5 accounts", "Tot 5 leden per account",
                           "AI-uitgavenverhalen en bespaartips", "AI-import van bankafschriften in PDF", "Prijsvergelijking van je mandje tussen winkels"],
   "tier_biz_subtitle": "Voor grotere huishoudens en teams", "tier_biz_intro": "Alles uit Pro, plus:",
   "tier_biz_features": ["Onbeperkt AI-verzoeken", "Onbeperkt aantal accounts", "Onbeperkt aantal leden", "Wekelijks rapport per e-mail"],
   "faq_title": "Vragen over prijzen",
   "faq": [
     ("Is de app gratis?", "Ja, de kernfuncties zijn voor altijd gratis. Pro en Business ontgrendelen hogere AI-limieten, meer accounts en geavanceerde analyses."),
     ("Kan ik op elk moment opzeggen?", "Ja. Zeg op elk moment op via Instellingen — je houdt toegang tot het einde van je huidige factureringsperiode."),
     ("Wat gebeurt er na de gratis proefperiode?", "Als je niet opzegt, wordt je kaart automatisch belast aan het einde van de proefperiode van 7 dagen. Je krijgt vooraf een herinnering."),
     ("In welke valuta betaal ik?", "Prijzen worden automatisch getoond in je lokale valuta (USD, EUR, PLN, GBP, UAH, RUB of BRL) wanneer je in de app upgradet."),
   ],
 },
 "pt": {
   "title": "Preços - AI Budget Assistant",
   "meta": "Preços simples e transparentes do AI Budget Assistant. Grátis para sempre, ou mude para Pro ou Business para mais pedidos de IA, contas e análises.",
   "h1": "Preços simples e transparentes",
   "sub": "Comece grátis. Os planos Pro e Business têm um período experimental gratuito de 7 dias.",
   "toggle_monthly": "Mensal", "toggle_yearly": "Anual", "toggle_save": "Poupe no plano anual",
   "popular": "POPULAR", "cta_free": "Abrir a aplicação", "cta_paid": "Iniciar período experimental",
   "per_month": "/mês", "per_year": "/ano",
   "tier_free_subtitle": "Tudo o que precisa para começar a fazer o orçamento",
   "tier_free_features": ["Controlo completo de despesas e orçamentos", "Registo por voz e digitalização de talões", "Importação de extratos bancários",
                            "Bots de Telegram, WhatsApp e Slack", "Até 3 contas", "2 membros por conta", "50 pedidos de IA por mês"],
   "tier_pro_subtitle": "Para utilizadores avançados e famílias pequenas", "tier_pro_intro": "Tudo do Free, e ainda:",
   "tier_pro_features": ["300 pedidos de IA por mês", "Até 5 contas", "Até 5 membros por conta",
                           "Resumos de gastos e dicas de poupança com IA", "Importação por IA de extratos bancários em PDF", "Comparação do preço do cesto entre lojas"],
   "tier_biz_subtitle": "Para agregados familiares maiores e equipas", "tier_biz_intro": "Tudo do Pro, e ainda:",
   "tier_biz_features": ["Pedidos de IA ilimitados", "Contas ilimitadas", "Membros ilimitados", "Relatório semanal por e-mail"],
   "faq_title": "Perguntas sobre preços",
   "faq": [
     ("A aplicação é gratuita?", "Sim, as funcionalidades principais são gratuitas para sempre. Pro e Business desbloqueiam limites de IA mais altos, mais contas e análises avançadas."),
     ("Posso cancelar a qualquer momento?", "Sim. Cancele a qualquer momento nas Definições — mantém o acesso até ao fim do período de faturação em curso."),
     ("O que acontece depois do período experimental?", "Se não cancelar, o cartão é cobrado automaticamente no fim do período experimental de 7 dias. Recebe um lembrete antes de a cobrança começar."),
     ("Em que moeda pago?", "Os preços são apresentados automaticamente na sua moeda local (USD, EUR, PLN, GBP, UAH, RUB ou BRL) quando faz o upgrade na aplicação."),
   ],
 },
 "br": {
   "title": "Preços - AI Budget Assistant",
   "meta": "Preços simples e transparentes do AI Budget Assistant. Grátis para sempre, ou passe para Pro ou Business: mais solicitações de IA, contas e análises.",
   "h1": "Preços simples e transparentes",
   "sub": "Comece grátis. Os planos Pro e Business têm 7 dias de teste grátis.",
   "toggle_monthly": "Mensal", "toggle_yearly": "Anual", "toggle_save": "Economize no anual",
   "popular": "POPULAR", "cta_free": "Abrir o app", "cta_paid": "Começar teste grátis",
   "per_month": "/mês", "per_year": "/ano",
   "tier_free_subtitle": "Tudo o que você precisa para começar a organizar seu orçamento",
   "tier_free_features": ["Controle completo de despesas e orçamentos", "Registro por voz e leitura de recibos", "Importação de extratos bancários",
                            "Bots de Telegram, WhatsApp e Slack", "Até 3 contas", "2 membros por conta", "50 solicitações de IA por mês"],
   "tier_pro_subtitle": "Para quem usa bastante e famílias pequenas", "tier_pro_intro": "Tudo do Free, e mais:",
   "tier_pro_features": ["300 solicitações de IA por mês", "Até 5 contas", "Até 5 membros por conta",
                           "Resumos de gastos e dicas de economia com IA", "Importação por IA de extratos bancários em PDF", "Comparação do preço da cesta entre lojas"],
   "tier_biz_subtitle": "Para famílias maiores e equipes", "tier_biz_intro": "Tudo do Pro, e mais:",
   "tier_biz_features": ["Solicitações de IA ilimitadas", "Contas ilimitadas", "Membros ilimitados", "Relatório semanal por e-mail"],
   "faq_title": "Dúvidas sobre preços",
   "faq": [
     ("O app é grátis?", "Sim, os recursos principais são gratuitos para sempre. Pro e Business liberam limites de IA maiores, mais contas e análises avançadas."),
     ("Posso cancelar quando quiser?", "Sim. Cancele quando quiser em Configurações — você mantém o acesso até o fim do período de cobrança atual."),
     ("O que acontece depois do teste grátis?", "Se você não cancelar, o cartão é cobrado automaticamente no fim dos 7 dias de teste. Você recebe um lembrete antes da cobrança."),
     ("Em qual moeda eu pago?", "Os preços seguem a moeda escolhida no app, que pode ser o real (BRL), e você paga na moeda do preço mostrado ao fazer o upgrade. As outras moedas aceitas são USD, EUR, PLN, GBP, UAH e RUB."),
   ],
 },
}

# German-language Impressum (DDG section 5 in Germany, ECG section 5 in Austria). The details are the
# ones already published in the Terms of Service (docs/marketing/landing/legal/*/terms.html).
IMPRESSUM_DE = (
    "<h2 id=\"impressum\">Impressum</h2>"
    "<p><strong>MICODE Sp. z o.o.</strong><br>ul. Jana Heweliusza 11/811<br>80-890 Gdańsk, Polen</p>"
    "<p>Vertretungsberechtigt: Mikhail Peraviortkin</p>"
    "<p>E-Mail: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a></p>"
    "<p>Eingetragen im polnischen Landesgerichtsregister (Krajowy Rejestr Sądowy, KRS) unter der Nummer 0001108050<br>"
    "Steuernummer (NIP): 5833510147<br>REGON: 528740633</p>"
)

ABOUT = {
 "en": ("About - AI Budget Assistant",
        "About AI Budget Assistant, a personal and family finance app with an AI assistant, built by MiCode Sp. z o.o.",
        "About AI Budget Assistant",
        "<h2>What is AI Budget Assistant</h2><p>AI Budget Assistant is a personal and family finance app that brings expenses, budgets, savings goals, debts and bank import into one place, with an AI assistant that does the tedious data entry for you. Add expenses by voice or a photo of a receipt, ask questions in plain language, and share one budget with your family in real time. It works on Android and on the web, in 11 languages.</p>"
        "<h2>Who is behind it</h2><p>The app is built and operated by <strong>MiCode Sp. z o.o.</strong>, a software company based in Poland (see <a href=\"https://mi-code.pl/\">mi-code.pl</a>). We build practical, privacy-respecting tools that help people manage money without spreadsheets.</p>"
        "<h2>Our approach</h2><p>We focus on three things: making data entry effortless with AI, letting families budget together in real time, and keeping your financial data private. The core features are free; advanced tools are available on Pro.</p>"
        f"<h2>Contact</h2><p>Questions or feedback: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Get the app on <a href=\"{play_url('body', 'en')}\">Google Play</a> or open the <a href=\"https://app.ai-budget.pl\">web version</a>. Read our <a href=\"/blog/en/\">blog</a> for budgeting guides.</p>"),
 "pl": ("O nas - AI Budget Assistant",
        "O AI Budget Assistant, aplikacji do finansów osobistych i rodzinnych z asystentem AI, stworzonej przez MiCode Sp. z o.o.",
        "O AI Budget Assistant",
        "<h2>Czym jest AI Budget Assistant</h2><p>AI Budget Assistant to aplikacja do finansów osobistych i rodzinnych, która łączy wydatki, budżety, cele oszczędnościowe, długi i import z banku w jednym miejscu, a asystent AI wykonuje za Ciebie żmudne wpisywanie danych. Dodawaj wydatki głosem lub zdjęciem paragonu, pytaj zwykłym językiem i prowadź wspólny budżet z rodziną na żywo. Działa na Androidzie i w przeglądarce, w 11 językach.</p>"
        "<h2>Kto za tym stoi</h2><p>Aplikację tworzy i prowadzi <strong>MiCode Sp. z o.o.</strong>, polska firma programistyczna (zobacz <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Budujemy praktyczne narzędzia szanujące prywatność, które pomagają zarządzać pieniędzmi bez arkuszy kalkulacyjnych.</p>"
        "<h2>Nasze podejście</h2><p>Skupiamy się na trzech rzeczach: bezwysiłkowym wpisywaniu danych dzięki AI, wspólnym budżecie rodziny na żywo i prywatności Twoich danych finansowych. Podstawowe funkcje są darmowe; zaawansowane narzędzia dostępne są w planie Pro.</p>"
        f"<h2>Kontakt</h2><p>Pytania lub opinie: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Pobierz aplikację z <a href=\"{play_url('body', 'pl')}\">Google Play</a> lub otwórz <a href=\"https://app.ai-budget.pl\">wersję webową</a>. Czytaj nasz <a href=\"/blog/pl/\">blog</a> z poradnikami.</p>"),
 "de": ("Über uns - AI Budget Assistant",
        "Über AI Budget Assistant, eine App für persönliche und Familienfinanzen mit KI-Assistent, von MiCode Sp. z o.o.",
        "Über AI Budget Assistant",
        "<h2>Was ist AI Budget Assistant</h2><p>AI Budget Assistant ist eine App für persönliche und Familienfinanzen, die Ausgaben, Budgets, Sparziele, Schulden und Bankimport an einem Ort vereint, mit einem KI-Assistenten, der die mühsame Dateneingabe für dich übernimmt. Erfasse Ausgaben per Sprache oder Beleg-Foto, stelle Fragen in normaler Sprache und führe ein gemeinsames Budget mit deiner Familie in Echtzeit. Verfügbar auf Android und im Web, in 11 Sprachen.</p>"
        "<h2>Wer dahintersteht</h2><p>Die App wird von <strong>MiCode Sp. z o.o.</strong> entwickelt und betrieben, einem Softwareunternehmen aus Polen (siehe <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Wir bauen praktische, datenschutzfreundliche Werkzeuge, die beim Geldmanagement ohne Tabellen helfen.</p>"
        "<h2>Unser Ansatz</h2><p>Wir konzentrieren uns auf drei Dinge: müheloses Erfassen von Daten mit KI, gemeinsames Budgetieren der Familie in Echtzeit und den Schutz deiner Finanzdaten. Die Kernfunktionen sind kostenlos; erweiterte Werkzeuge gibt es mit Pro.</p>"
        f"<h2>Kontakt</h2><p>Fragen oder Feedback: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Hol dir die App bei <a href=\"{play_url('body', 'de')}\">Google Play</a> oder öffne die <a href=\"https://app.ai-budget.pl\">Web-Version</a>. Lies unseren <a href=\"/blog/de/\">Blog</a> mit Budget-Ratgebern.</p>"
        + IMPRESSUM_DE),
 "es": ("Acerca de - AI Budget Assistant",
        "Acerca de AI Budget Assistant, una app de finanzas personales y familiares con asistente de IA, de MiCode Sp. z o.o.",
        "Acerca de AI Budget Assistant",
        "<h2>Qué es AI Budget Assistant</h2><p>AI Budget Assistant es una app de finanzas personales y familiares que reúne gastos, presupuestos, metas de ahorro, deudas e importación bancaria en un solo lugar, con un asistente de IA que hace por ti el tedioso registro de datos. Añade gastos por voz o con una foto del recibo, pregunta en lenguaje natural y gestiona un presupuesto compartido con tu familia en tiempo real. Funciona en Android y en la web, en 11 idiomas.</p>"
        "<h2>Quién está detrás</h2><p>La app está desarrollada y operada por <strong>MiCode Sp. z o.o.</strong>, una empresa de software de Polonia (ver <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Creamos herramientas prácticas y respetuosas con la privacidad que ayudan a gestionar el dinero sin hojas de cálculo.</p>"
        "<h2>Nuestro enfoque</h2><p>Nos centramos en tres cosas: registrar datos sin esfuerzo con IA, presupuestar en familia en tiempo real y mantener privados tus datos financieros. Las funciones básicas son gratuitas; las herramientas avanzadas están en Pro.</p>"
        f"<h2>Contacto</h2><p>Preguntas o comentarios: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Consigue la app en <a href=\"{play_url('body', 'es')}\">Google Play</a> o abre la <a href=\"https://app.ai-budget.pl\">versión web</a>. Lee nuestro <a href=\"/blog/es/\">blog</a> con guías de presupuesto.</p>"),
 "fr": ("À propos - AI Budget Assistant",
        "À propos d'AI Budget Assistant, une appli de finances personnelles et familiales avec assistant IA, de MiCode Sp. z o.o.",
        "À propos d'AI Budget Assistant",
        "<h2>Qu'est-ce qu'AI Budget Assistant</h2><p>AI Budget Assistant est une appli de finances personnelles et familiales qui réunit dépenses, budgets, objectifs d'épargne, dettes et import bancaire au même endroit, avec un assistant IA qui se charge de la saisie fastidieuse à votre place. Ajoutez des dépenses à la voix ou par photo de reçu, posez des questions en langage courant et gérez un budget partagé avec votre famille en temps réel. Disponible sur Android et sur le web, en 11 langues.</p>"
        "<h2>Qui est derrière</h2><p>L'appli est développée et exploitée par <strong>MiCode Sp. z o.o.</strong>, une société de logiciels basée en Pologne (voir <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Nous créons des outils pratiques et respectueux de la vie privée pour gérer son argent sans tableur.</p>"
        "<h2>Notre approche</h2><p>Nous nous concentrons sur trois choses : une saisie sans effort grâce à l'IA, un budget familial partagé en temps réel et la confidentialité de vos données financières. Les fonctions de base sont gratuites ; les outils avancés sont disponibles avec Pro.</p>"
        f"<h2>Contact</h2><p>Questions ou retours : <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Téléchargez l'appli sur <a href=\"{play_url('body', 'fr')}\">Google Play</a> ou ouvrez la <a href=\"https://app.ai-budget.pl\">version web</a>. Lisez notre <a href=\"/blog/fr/\">blog</a> avec des guides budgétaires.</p>"),
 "ru": ("О нас - AI Budget Assistant",
        "О приложении AI Budget Assistant - финансы для себя и семьи с ИИ-ассистентом, от MiCode Sp. z o.o.",
        "О AI Budget Assistant",
        "<h2>Что такое AI Budget Assistant</h2><p>AI Budget Assistant - приложение для личных и семейных финансов, которое объединяет расходы, бюджеты, цели накоплений, долги и импорт из банка в одном месте, а ИИ-ассистент берёт на себя рутинный ввод данных. Добавляйте траты голосом или фото чека, задавайте вопросы обычным языком и ведите общий бюджет с семьёй в реальном времени. Работает на Android и в вебе, на 11 языках.</p>"
        "<h2>Кто за этим стоит</h2><p>Приложение разрабатывает и поддерживает <strong>MiCode Sp. z o.o.</strong>, софтверная компания из Польши (см. <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Мы делаем практичные инструменты с уважением к приватности, которые помогают управлять деньгами без таблиц.</p>"
        "<h2>Наш подход</h2><p>Мы сосредоточены на трёх вещах: лёгкий ввод данных с помощью ИИ, общий семейный бюджет в реальном времени и приватность ваших финансовых данных. Базовые функции бесплатны; продвинутые инструменты доступны в Pro.</p>"
        f"<h2>Контакт</h2><p>Вопросы или отзывы: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Скачайте приложение в <a href=\"{play_url('body', 'ru')}\">Google Play</a> или откройте <a href=\"https://app.ai-budget.pl\">веб-версию</a>. Читайте наш <a href=\"/blog/ru/\">блог</a> с гайдами по бюджету.</p>"),
 "ua": ("Про нас - AI Budget Assistant",
        "Про застосунок AI Budget Assistant - фінанси для себе та родини з ШІ-асистентом, від MiCode Sp. z o.o.",
        "Про AI Budget Assistant",
        "<h2>Що таке AI Budget Assistant</h2><p>AI Budget Assistant - застосунок для особистих і сімейних фінансів, який поєднує витрати, бюджети, цілі заощаджень, борги та імпорт із банку в одному місці, а ШІ-асистент бере на себе рутинне введення даних. Додавайте витрати голосом або фото чека, ставте запитання звичайною мовою та ведіть спільний бюджет із родиною в реальному часі. Працює на Android і у вебі, 11 мовами.</p>"
        "<h2>Хто за цим стоїть</h2><p>Застосунок розробляє та підтримує <strong>MiCode Sp. z o.o.</strong>, софтверна компанія з Польщі (див. <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Ми створюємо практичні інструменти з повагою до приватності, які допомагають керувати грошима без таблиць.</p>"
        "<h2>Наш підхід</h2><p>Ми зосереджені на трьох речах: легке введення даних за допомогою ШІ, спільний сімейний бюджет у реальному часі та приватність ваших фінансових даних. Базові функції безкоштовні; розширені інструменти доступні в Pro.</p>"
        f"<h2>Контакт</h2><p>Запитання чи відгуки: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Завантажте застосунок у <a href=\"{play_url('body', 'ua')}\">Google Play</a> або відкрийте <a href=\"https://app.ai-budget.pl\">веб-версію</a>. Читайте наш <a href=\"/blog/ua/\">блог</a> з гайдами щодо бюджету.</p>"),
 "be": ("Пра нас - AI Budget Assistant",
        "Пра дадатак AI Budget Assistant - фінансы для сябе і сям'і з ШІ-памочнікам, ад MiCode Sp. z o.o.",
        "Пра AI Budget Assistant",
        "<h2>Што такое AI Budget Assistant</h2><p>AI Budget Assistant - дадатак для асабістых і сямейных фінансаў, які аб'ядноўвае выдаткі, бюджэты, мэты зберажэнняў, даўгі і імпарт з банка ў адным месцы, а ШІ-памочнік бярэ на сябе руцінны ўвод даных. Дадавайце выдаткі голасам або фота чэка, задавайце пытанні звычайнай мовай і вядзіце агульны бюджэт з сям'ёй у рэальным часе. Працуе на Android і ў вебе, на 11 мовах.</p>"
        "<h2>Хто за гэтым стаіць</h2><p>Дадатак распрацоўвае і падтрымлівае <strong>MiCode Sp. z o.o.</strong>, софтверная кампанія з Польшчы (гл. <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Мы ствараем практычныя інструменты з павагай да прыватнасці, якія дапамагаюць кіраваць грашыма без табліц.</p>"
        "<h2>Наш падыход</h2><p>Мы засяроджаны на трох рэчах: лёгкі ўвод даных з дапамогай ШІ, агульны сямейны бюджэт у рэальным часе і прыватнасць вашых фінансавых даных. Базавыя функцыі бясплатныя; пашыраныя інструменты даступныя ў Pro.</p>"
        f"<h2>Кантакт</h2><p>Пытанні ці водгукі: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Спампуйце дадатак у <a href=\"{play_url('body', 'be')}\">Google Play</a> або адкрыйце <a href=\"https://app.ai-budget.pl\">веб-версію</a>. Чытайце наш <a href=\"/blog/be/\">блог</a> з гайдамі па бюджэце.</p>"),
 "nl": ("Over ons - AI Budget Assistant",
        "Over AI Budget Assistant, een app voor persoonlijke en gezinsfinanciën met een AI-assistent, van MiCode Sp. z o.o.",
        "Over AI Budget Assistant",
        "<h2>Wat is AI Budget Assistant</h2><p>AI Budget Assistant is een app voor persoonlijke en gezinsfinanciën die uitgaven, budgetten, spaardoelen, schulden en bankimport op één plek samenbrengt, met een AI-assistent die het saaie invoeren voor je doet. Voeg uitgaven toe met spraak of een bonfoto, stel vragen in gewone taal en beheer een gedeeld budget met je gezin in realtime. Werkt op Android en op het web, in 11 talen.</p>"
        "<h2>Wie erachter zit</h2><p>De app wordt gebouwd en beheerd door <strong>MiCode Sp. z o.o.</strong>, een softwarebedrijf uit Polen (zie <a href=\"https://mi-code.pl/\">mi-code.pl</a>). We bouwen praktische, privacyvriendelijke tools die helpen geld te beheren zonder spreadsheets.</p>"
        "<h2>Onze aanpak</h2><p>We richten ons op drie dingen: moeiteloos gegevens invoeren met AI, samen met het gezin budgetteren in realtime en de privacy van je financiële gegevens. De kernfuncties zijn gratis; geavanceerde tools zijn beschikbaar met Pro.</p>"
        f"<h2>Contact</h2><p>Vragen of feedback: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Download de app in <a href=\"{play_url('body', 'nl')}\">Google Play</a> of open de <a href=\"https://app.ai-budget.pl\">webversie</a>. Lees onze <a href=\"/blog/nl/\">blog</a> met budgetgidsen.</p>"),
 # The blog has no pt/br articles yet, so both point at the English blog and say so.
 "pt": ("Sobre nós - AI Budget Assistant",
        "Sobre o AI Budget Assistant, uma aplicação de finanças pessoais e familiares com assistente de IA, da MiCode Sp. z o.o.",
        "Sobre o AI Budget Assistant",
        "<h2>O que é o AI Budget Assistant</h2><p>O AI Budget Assistant é uma aplicação de finanças pessoais e familiares que reúne despesas, orçamentos, objetivos de poupança, dívidas e importação bancária num só lugar, com um assistente de IA que trata do aborrecido registo de dados. Registe despesas por voz ou com uma fotografia do talão, faça perguntas em linguagem simples e partilhe um orçamento com a família em tempo real. Funciona em Android e no navegador, em 11 idiomas.</p>"
        "<h2>Quem está por trás</h2><p>A aplicação é desenvolvida e gerida pela <strong>MiCode Sp. z o.o.</strong>, uma empresa de software sediada na Polónia (ver <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Criamos ferramentas práticas, que respeitam a privacidade, para gerir o dinheiro sem folhas de cálculo.</p>"
        "<h2>A nossa abordagem</h2><p>Concentramo-nos em três coisas: registar dados sem esforço graças à IA, gerir o orçamento em família em tempo real e manter privados os seus dados financeiros. As funcionalidades principais são gratuitas; as ferramentas avançadas estão disponíveis no plano Pro.</p>"
        f"<h2>Contacto</h2><p>Perguntas ou sugestões: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Instale a aplicação a partir do <a href=\"{play_url('body', 'pt')}\">Google Play</a> ou abra a <a href=\"https://app.ai-budget.pl\">versão web</a>. Leia o nosso <a href=\"/blog/pt/\">blog</a> com guias de orçamento.</p>"),
 "br": ("Sobre nós - AI Budget Assistant",
        "Sobre o AI Budget Assistant, um app de finanças pessoais e familiares com assistente de IA, da MiCode Sp. z o.o.",
        "Sobre o AI Budget Assistant",
        "<h2>O que é o AI Budget Assistant</h2><p>O AI Budget Assistant é um app de finanças pessoais e familiares que reúne despesas, orçamentos, metas de economia, dívidas e importação de extratos em um só lugar, com um assistente de IA que faz por você a parte chata de registrar os dados. Registre despesas por voz ou com uma foto do recibo, faça perguntas em linguagem simples e compartilhe um orçamento com a família em tempo real. Funciona no Android e no navegador, em 11 idiomas.</p>"
        "<h2>Quem está por trás</h2><p>O app é desenvolvido e mantido pela <strong>MiCode Sp. z o.o.</strong>, uma empresa de software com sede na Polônia (veja <a href=\"https://mi-code.pl/\">mi-code.pl</a>). Criamos ferramentas práticas, que respeitam a privacidade, para cuidar do dinheiro sem planilhas.</p>"
        "<h2>Nossa abordagem</h2><p>Focamos em três coisas: registrar dados sem esforço com a ajuda da IA, controlar o orçamento em família em tempo real e manter seus dados financeiros privados. Os recursos principais são gratuitos; as ferramentas avançadas estão no plano Pro.</p>"
        f"<h2>Contato</h2><p>Dúvidas ou sugestões: <a href=\"mailto:perevertkinma@gmail.com\">perevertkinma@gmail.com</a>. Baixe o app no <a href=\"{play_url('body', 'br')}\">Google Play</a> ou abra a <a href=\"https://app.ai-budget.pl\">versão web</a>. Leia nosso <a href=\"/blog/br/\">blog</a> com guias de orçamento.</p>"),
}
_b = os.environ.get("LANDING_BASE", "preview").strip("/")
BASE = ("/" + _b) if _b else ""
ROBOTS = os.environ.get("ROBOTS", "noindex,follow")
PUBLISH_DATE = "2026-06-19"

def org_node():
    """Shared Organization entity with a stable @id so every page references one node
    instead of inlining a duplicate (mirrors build_blog.org_node, but keeps BASE so the
    /preview build points at its own copy of the logo)."""
    return {"@type": "Organization", "@id": f"{SITE}/#organization", "name": COMPANY,
            "alternateName": ORG_ALT_NAMES, "taxID": ORG_TAX_ID,
            "founder": {"@id": f"{SITE}/#author"}, "url": COMPANY_URL,
            "logo": {"@type": "ImageObject", "url": f"{SITE}{BASE}/assets/mi_code_logo.svg",
                     "width": 512, "height": 512},
            "sameAs": ORG_SAMEAS}

# UN/CEFACT codes for the billing period of a recurring plan.
BILLING_UNIT = {"MON": "monthly", "ANN": "yearly"}

def offer_node(lang, tier, amount, url, unit=None):
    """One purchasable plan as a schema.org Offer. `unit` is the billing period
    ("MON"/"ANN"); the free tier passes None because it never renews."""
    cur = LANG_CURRENCY[lang]
    price = f"{amount:.2f}"
    label = TIER_NAMES[tier] + (f" ({BILLING_UNIT[unit]})" if unit else "")
    offer = {"@type": "Offer", "name": f"AI Budget Assistant {label}",
             "price": price, "priceCurrency": cur, "url": url,
             "availability": "https://schema.org/InStock",
             "seller": {"@id": f"{SITE}/#organization"}}
    if unit:
        offer["priceSpecification"] = {
            "@type": "UnitPriceSpecification", "price": price, "priceCurrency": cur,
            "referenceQuantity": {"@type": "QuantitativeValue", "value": 1, "unitCode": unit}}
    return offer

DEFAULT_LANG = "pl"
LOCALE = {"pl": "pl_PL", "en": "en_US", "de": "de_DE", "es": "es_ES", "fr": "fr_FR",
          "ru": "ru_RU", "ua": "uk_UA", "be": "be_BY", "nl": "nl_NL",
          "pt": "pt_PT", "br": "pt_BR"}
LANG_NAMES = {"pl": "Polski", "en": "English", "de": "Deutsch", "es": "Español", "fr": "Français",
              "ru": "Русский", "ua": "Українська", "be": "Беларуская", "nl": "Nederlands",
              "pt": "Português (Portugal)", "br": "Português (Brasil)"}

# Each feature: (title, description, screenshot-file in feature_graphics/marketing/<lang>/)
C = {
 "pl": {
   "title": "AI Budget Assistant - budżet domowy z asystentem AI",
   "desc": "Aplikacja do budżetu domowego z AI: dodawaj wydatki głosem lub zdjęciem paragonu, kontroluj budżety i oszczędności, wspólnie z rodziną. Zacznij za darmo.",
   "nav_blog": "Blog", "nav_login": "Zaloguj się",
   "hero_h1": "Budżet domowy z asystentem AI",
   "hero_sub": "Wydatki, budżety, oszczędności i wspólne finanse rodziny w jednej aplikacji. AI zajmuje się żmudną robotą za Ciebie. Zacznij za darmo.",
   "cta_primary": "Otwórz aplikację", "cta_secondary": "Pobierz z Google Play",
   "intro_title": "Kontrola wydatków bez Excela",
   "intro": "AI Budget Assistant to aplikacja do budżetu domowego, która łączy wydatki, budżety, cele oszczędnościowe, długi i import z banku w jednym miejscu. Zamiast ręcznie wpisywać każdy paragon, dodajesz wydatek głosem albo zdjęciem, a asystent AI odpowiada na pytania o Twoje finanse zwykłym językiem. Prowadź budżet sam lub wspólnie z rodziną, na żywo, na telefonie, tablecie i w przeglądarce.",
   "features_title": "Wszystko w jednej aplikacji",
   "features_hint": "Kliknij funkcję, aby zobaczyć ją w aplikacji",
   "see": "Zobacz w aplikacji",
   "features": [
     ("Asystent AI", "Dodawaj wydatki głosem lub zdjęciem paragonu i pytaj zwykłym językiem, ile wydałeś.", "02-ai-chat.png"),
     ("Wspólny budżet", "Jedno konto, cała rodzina widzi te same wydatki i budżet domowy na żywo.", "01-home.png"),
     ("Skan paragonów", "Zrób zdjęcie paragonu, a AI odczyta pozycje, kwotę i sprzedawcę.", "03-receipt-scan.png"),
     ("Budżety i cele", "Elastyczne budżety z historią, cele oszczędnościowe i śledzenie długów.", "05-budget-detail.png"),
     ("Analizy wydatków", "Trendy, podział na kategorie i sprzedawców oraz analizy AI.", "04-analytics.png"),
     ("Import z banku", "Wczytaj transakcje z Wise i banków (CSV lub PDF) z wykrywaniem duplikatów.", "06-bank-import.png"),
   ],
   "faq_title": "Najczęstsze pytania",
   "faq": [
     ("Czy aplikacja do budżetu jest darmowa?", "Tak, podstawowe funkcje są darmowe. Plan Pro zwiększa limity AI i odblokowuje zaawansowane analizy."),
     ("Jak dodawać wydatki?", "Głosem, zdjęciem paragonu albo ręcznie. Asystent AI rozpoznaje pozycje, kwotę i sprzedawcę."),
     ("Czy mogę prowadzić budżet domowy z rodziną?", "Tak. Wspólne konto sprawia, że wszyscy widzą te same wydatki i budżet w czasie rzeczywistym."),
     ("Czy zaimportuję transakcje z banku?", "Tak: z Wise, Revolut oraz banków takich jak PKO BP, mBank czy Alior, przez CSV lub PDF, z podglądem i wykrywaniem duplikatów. Gdy format banku nie jest rozpoznany, import z AI odczyta wyciąg. Działają też niemieckie banki, m.in. Sparkasse, DKB i N26."),
     ("Czy jest aplikacja na iPhone'a?", "Nie ma natywnej aplikacji na iOS. Aplikacja webowa app.ai-budget.pl działa w Safari: otwórz ją, wybierz „Udostępnij” → „Do ekranu początkowego”, a będzie się uruchamiać jak zwykła aplikacja. Wersja na Androida jest w Google Play."),
     ("Czy muszę łączyć konto bankowe?", "Nie. Aplikacja nie łączy się z bankiem i nie prosi o dane logowania. Wydatki dodasz głosem, zdjęciem paragonu lub ręcznie albo zaimportujesz wyciąg CSV lub PDF. Na Androidzie możesz też włączyć przechwytywanie powiadomień z aplikacji banku."),
     ("Ile kosztuje Pro i co jest za darmo?", f"Plan darmowy to do 3 kont, 2 członków na konto i 50 zapytań AI miesięcznie. Pro kosztuje {tier_price_display('pl', 'pro')[0]} miesięcznie lub {tier_price_display('pl', 'pro')[1]} rocznie i daje 300 zapytań AI, do 5 kont i 5 członków. Plany Pro i Business zaczynają się od 7-dniowego okresu próbnego."),
     ("Czy działa bez internetu?", "Na Androidzie tak. Wydatki zapisują się najpierw w telefonie i synchronizują z kontem, gdy wrócisz online, więc dodasz je też w metrze czy za granicą. Wersja webowa app.ai-budget.pl wymaga połączenia z internetem."),
     ("Gdzie są moje dane i czy są bezpieczne?", "Dane trzymamy na własnym serwerze w Hetzner, z nocnymi szyfrowanymi kopiami zapasowymi. Opcjonalnie włączysz szyfrowanie end-to-end (Ustawienia → Bezpieczeństwo): szyfruje opisy, notatki i nazwy kategorii na urządzeniu, a wyższy poziom także kwoty, ale wyłącza AI po stronie serwera. Domyślnie jest wyłączone."),
   ],
   "cta_band": "Przejmij kontrolę nad pieniędzmi, sam lub z rodziną.",
   "cta_band_btn": "Zacznij za darmo",
   "blog_cta": "Czytaj poradniki na blogu",
   "footer": "AI Budget Assistant - aplikacja do budżetu domowego z asystentem AI.",
   "rights": "Wszelkie prawa zastrzeżone.",
 },
 "en": {
   "title": "AI budget app & expense tracker - AI Budget Assistant",
   "desc": "Free AI budget app: say an expense or snap a receipt and the AI files it. Budgets, savings goals and one shared account for the whole family.",
   "nav_blog": "Blog", "nav_login": "Log in",
   "hero_h1": "AI budget app and expense tracker",
   "hero_sub": "Track expenses, plan budgets, hit savings goals and manage money together with your family, in one app. The AI does the boring work. Start free.",
   "cta_primary": "Open the app", "cta_secondary": "Get it on Google Play",
   "intro_title": "Expense tracking without spreadsheets",
   "intro": "AI Budget Assistant is an all-in-one budget app that brings expenses, budgets, savings goals, debts and bank import into one place. Instead of typing in every receipt, you add an expense by voice or a photo, and the AI answers questions about your money in plain language. Track it on your own or share one budget with your family in real time, on phone, tablet and web.",
   "features_title": "Everything in one app",
   "features_hint": "Tap a feature to see it in the app",
   "see": "See in the app",
   "features": [
     ("AI assistant", "Add expenses by voice or a photo of a receipt, and ask in plain language how much you spent.", "02-ai-chat.png"),
     ("Shared budget", "One account, the whole family sees the same expenses and household budget in real time.", "01-home.png"),
     ("Scan receipts", "Snap a receipt and the AI reads the items, total and merchant.", "03-receipt-scan.png"),
     ("Budgets and goals", "Flexible budgets with history, savings goals and debt tracking.", "05-budget-detail.png"),
     ("Spending analytics", "Trends, category and merchant breakdowns, and AI insights.", "04-analytics.png"),
     ("Bank import", "Import transactions from Wise and banks (CSV or PDF) with duplicate detection.", "06-bank-import.png"),
   ],
   "faq_title": "Frequently asked questions",
   "faq": [
     ("Is the budget app free?", "Yes, the core features are free. Pro raises the AI limits and unlocks advanced analytics."),
     ("How do I add expenses?", "By voice, a photo of a receipt, or manually. The AI reads the items, total and merchant."),
     ("Can I budget with my family?", "Yes. A shared account lets everyone see the same expenses and budget in real time."),
     ("Can I import bank transactions?", "Yes: from Wise, Revolut and banks such as PKO BP, mBank and Alior, plus German banks like Sparkasse, DKB, ING and N26, via CSV or PDF, with a preview and duplicate detection. If your bank's format isn't recognised, AI import reads the statement."),
     ("Is there an iPhone app?", "There is no native iOS app. The web app at app.ai-budget.pl works in Safari: open it, tap Share, then “Add to Home Screen”, and it launches like a regular app. The Android app is on Google Play."),
     ("Do I have to connect my bank?", "No. The app doesn't link to your bank or ask for your banking login. Add expenses by voice, a receipt photo or manually, or import a CSV or PDF statement. On Android you can also turn on capture of push notifications from your bank app."),
     ("How much does Pro cost and what is free?", f"Free gives you up to 3 accounts, 2 members per account and 50 AI requests a month. Pro costs {tier_price_display('en', 'pro')[0]} a month or {tier_price_display('en', 'pro')[1]} a year, with 300 AI requests, up to 5 accounts and 5 members. Pro and Business start with a 7-day free trial."),
     ("Does it work offline?", "On Android, yes. Expenses are saved on the phone first and sync to your account when you're back online, so you can add them on the subway or abroad. The web version at app.ai-budget.pl needs an internet connection."),
     ("Where is my data stored and is it safe?", "Your data lives on our own server at Hetzner, with nightly encrypted backups. Optional end-to-end encryption (Settings → Security) encrypts descriptions, notes and category names on your device; a stricter tier also covers amounts but turns off server-side AI. It is off until you enable it."),
   ],
   "cta_band": "Take control of your money, on your own or together.",
   "cta_band_btn": "Start free",
   "blog_cta": "Read guides on the blog",
   "footer": "AI Budget Assistant - all-in-one finance app with an AI assistant.",
   "rights": "All rights reserved.",
 },
 "de": {
   "title": "Haushaltsbuch-App mit KI, ohne Bankverbindung | AI Budget",
   "desc": "Haushaltsbuch-App mit KI, ohne Bankzugang: Ausgaben per Sprache, Kassenbon-Foto oder CSV erfassen, Budgets mit der Familie teilen. Kostenlos starten.",
   "nav_blog": "Blog", "nav_login": "Anmelden",
   "hero_h1": "Haushaltsbuch mit KI-Assistent, ohne Bankverbindung",
   "hero_sub": "Ausgaben, Budgets, Sparziele und gemeinsame Familienfinanzen in einer App. Du gibst keine Bank-Zugangsdaten heraus, die KI übernimmt trotzdem die Fleißarbeit. Kostenlos starten.",
   "cta_primary": "App öffnen", "cta_secondary": "Bei Google Play laden",
   "intro_title": "Ausgaben im Blick, ganz ohne Excel",
   "intro": "AI Budget Assistant ist eine Haushaltsbuch-App, die Ausgaben, Budgets, Sparziele, Schulden und Bankimport an einem Ort vereint. Statt jeden Beleg manuell einzutippen, erfasst du eine Ausgabe per Sprache oder Foto, und die KI beantwortet Fragen zu deinen Finanzen in normaler Sprache. Führe dein Budget allein oder gemeinsam mit der Familie, in Echtzeit, auf Smartphone, Tablet und im Web.",
   "features_title": "Alles in einer App", "features_hint": "Tippe auf eine Funktion, um sie in der App zu sehen", "see": "In der App ansehen",
   "features": [
     ("KI-Assistent", "Ausgaben per Sprache oder Beleg-Foto erfassen und in normaler Sprache fragen, wie viel du ausgegeben hast.", "02-ai-chat.png"),
     ("Gemeinsames Budget", "Ein Konto, die ganze Familie sieht dieselben Ausgaben und das Haushaltsbudget in Echtzeit.", "01-home.png"),
     ("Belege scannen", "Beleg fotografieren, die KI liest Artikel, Betrag und Händler.", "03-receipt-scan.png"),
     ("Budgets und Ziele", "Flexible Budgets mit Verlauf, Sparziele und Schuldenverwaltung.", "05-budget-detail.png"),
     ("Ausgaben-Analysen", "Trends, Aufschlüsselung nach Kategorie und Händler sowie KI-Einblicke.", "04-analytics.png"),
     ("Bankimport", "Transaktionen aus Wise und Banken (CSV oder PDF) mit Dublettenerkennung importieren.", "06-bank-import.png"),
   ],
   "faq_title": "Häufige Fragen",
   "faq": [
     ("Ist die Haushaltsbuch-App kostenlos?", "Ja, die Kernfunktionen sind kostenlos. Pro erhöht die KI-Limits und schaltet erweiterte Analysen frei."),
     ("Wie erfasse ich Ausgaben?", "Per Sprache, Beleg-Foto oder manuell. Die KI erkennt Artikel, Betrag und Händler."),
     ("Kann ich mein Budget mit der Familie führen?", "Ja. Ein geteiltes Konto zeigt allen dieselben Ausgaben und Budgets in Echtzeit."),
     ("Kann ich Banktransaktionen importieren?", "Ja: aus Wise, Revolut und Banken wie Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank und N26 sowie PKO BP oder mBank, per CSV oder PDF, mit Vorschau und Dublettenerkennung. Wird das Format deiner Bank nicht erkannt, liest der KI-Import den Kontoauszug."),
     ("Gibt es eine iPhone-App?", "Eine native iOS-App gibt es nicht. Die Web-App app.ai-budget.pl läuft in Safari: öffnen, Teilen → „Zum Home-Bildschirm“ wählen, und sie startet wie eine normale App. Die Android-App findest du bei Google Play."),
     ("Muss ich mein Bankkonto verbinden?", "Nein. Die App verbindet sich nicht mit deiner Bank und fragt keine Zugangsdaten ab. Du erfasst Ausgaben per Sprache, Beleg-Foto oder manuell oder importierst einen CSV- oder PDF-Auszug. Unter Android kannst du zusätzlich die Erfassung von Push-Mitteilungen deiner Banking-App aktivieren."),
     ("Was kostet Pro und was ist kostenlos?", f"Kostenlos sind bis zu 3 Konten, 2 Mitglieder pro Konto und 50 KI-Anfragen im Monat. Pro kostet {tier_price_display('de', 'pro')[0]} im Monat oder {tier_price_display('de', 'pro')[1]} im Jahr und bringt 300 KI-Anfragen, bis zu 5 Konten und 5 Mitglieder. Pro und Business starten mit 7 Tagen kostenloser Testphase."),
     ("Funktioniert die App offline?", "Unter Android ja. Ausgaben werden zuerst auf dem Handy gespeichert und synchronisiert, sobald du wieder online bist, etwa nach der U-Bahn-Fahrt oder im Ausland. Die Web-Version app.ai-budget.pl braucht eine Internetverbindung."),
     ("Wo liegen meine Daten und sind sie sicher?", "Deine Daten liegen auf unserem eigenen Server bei Hetzner, mit nächtlich verschlüsselten Backups. Optionale Ende-zu-Ende-Verschlüsselung (Einstellungen → Sicherheit) verschlüsselt Beschreibungen, Notizen und Kategorienamen auf deinem Gerät, eine höhere Stufe auch Beträge, schaltet dann aber die KI auf dem Server ab. Sie ist erst nach dem Aktivieren an."),
   ],
   "cta_band": "Übernimm die Kontrolle über dein Geld, allein oder gemeinsam.", "cta_band_btn": "Kostenlos starten",
   "blog_cta": "Ratgeber im Blog lesen",
   "footer": "AI Budget Assistant - All-in-one Finanz-App mit KI-Assistent.", "rights": "Alle Rechte vorbehalten.",
 },
 "es": {
   "title": "AI Budget Assistant - control de gastos con IA",
   "desc": "App de control de gastos con IA: añade gastos por voz o foto del recibo, controla presupuestos y ahorro, en familia. Empieza gratis.",
   "nav_blog": "Blog", "nav_login": "Iniciar sesión",
   "hero_h1": "Control de gastos con asistente de IA",
   "hero_sub": "Gastos, presupuestos, metas de ahorro y finanzas familiares compartidas en una app. La IA hace el trabajo aburrido. Empieza gratis.",
   "cta_primary": "Abrir la app", "cta_secondary": "Descargar en Google Play",
   "intro_title": "Controla tus gastos sin hojas de cálculo",
   "intro": "AI Budget Assistant es una app de control de gastos que reúne gastos, presupuestos, metas de ahorro, deudas e importación bancaria en un solo lugar. En lugar de teclear cada recibo, añades un gasto por voz o con una foto, y la IA responde preguntas sobre tu dinero en lenguaje natural. Gestiona tu presupuesto solo o en familia, en tiempo real, en el móvil, la tablet y la web.",
   "features_title": "Todo en una app", "features_hint": "Toca una función para verla en la app", "see": "Ver en la app",
   "features": [
     ("Asistente de IA", "Añade gastos por voz o con una foto del recibo y pregunta en lenguaje natural cuánto gastaste.", "02-ai-chat.png"),
     ("Presupuesto compartido", "Una cuenta, toda la familia ve los mismos gastos y el presupuesto en tiempo real.", "01-home.png"),
     ("Escanear recibos", "Haz una foto del recibo y la IA lee los artículos, el total y el comercio.", "03-receipt-scan.png"),
     ("Presupuestos y metas", "Presupuestos flexibles con historial, metas de ahorro y seguimiento de deudas.", "05-budget-detail.png"),
     ("Análisis de gastos", "Tendencias, desglose por categoría y comercio, e insights con IA.", "04-analytics.png"),
     ("Importación bancaria", "Importa transacciones de Wise y bancos (CSV o PDF) con detección de duplicados.", "06-bank-import.png"),
   ],
   "faq_title": "Preguntas frecuentes",
   "faq": [
     ("¿La app de gastos es gratis?", "Sí, las funciones básicas son gratuitas. Pro aumenta los límites de IA y desbloquea análisis avanzados."),
     ("¿Cómo añado gastos?", "Por voz, foto del recibo o manualmente. La IA lee los artículos, el total y el comercio."),
     ("¿Puedo gestionar el presupuesto en familia?", "Sí. Una cuenta compartida permite que todos vean los mismos gastos y presupuestos en tiempo real."),
     ("¿Puedo importar transacciones del banco?", "Sí: desde Wise, Revolut y bancos polacos y alemanes como PKO BP, mBank, Sparkasse, DKB o N26, por CSV o PDF, con vista previa y detección de duplicados. Si el formato de tu banco no se reconoce, la importación con IA lee el extracto."),
     ("¿Hay una app para iPhone?", "No hay app nativa para iOS. La app web app.ai-budget.pl funciona en Safari: ábrela, pulsa Compartir → «Añadir a pantalla de inicio» y se abrirá como una app normal. La app para Android está en Google Play."),
     ("¿Tengo que conectar mi banco?", "No. La app no se conecta a tu banco ni te pide las claves de acceso. Añade gastos por voz, con una foto del recibo o a mano, o importa un extracto en CSV o PDF. En Android también puedes activar la captura de notificaciones push de tu app bancaria."),
     ("¿Cuánto cuesta Pro y qué es gratis?", f"El plan gratuito incluye hasta 3 cuentas, 2 miembros por cuenta y 50 solicitudes de IA al mes. Pro cuesta {tier_price_display('es', 'pro')[0]} al mes o {tier_price_display('es', 'pro')[1]} al año, con 300 solicitudes de IA, hasta 5 cuentas y 5 miembros. Pro y Business empiezan con 7 días de prueba gratis."),
     ("¿Funciona sin conexión?", "En Android, sí. Los gastos se guardan primero en el móvil y se sincronizan con tu cuenta cuando vuelves a tener conexión, así que puedes añadirlos en el metro o en el extranjero. La versión web app.ai-budget.pl necesita conexión a internet."),
     ("¿Dónde se guardan mis datos y son seguros?", "Tus datos están en nuestro propio servidor en Hetzner, con copias de seguridad cifradas cada noche. El cifrado de extremo a extremo opcional (Ajustes → Seguridad) cifra descripciones, notas y nombres de categorías en tu dispositivo; un nivel superior cifra también los importes, pero desactiva la IA del servidor. Está desactivado hasta que lo actives."),
   ],
   "cta_band": "Toma el control de tu dinero, solo o en equipo.", "cta_band_btn": "Empieza gratis",
   "blog_cta": "Lee las guías del blog",
   "footer": "AI Budget Assistant - app de finanzas todo en uno con asistente de IA.", "rights": "Todos los derechos reservados.",
 },
 "fr": {
   "title": "Gestion des dépenses avec IA - AI Budget Assistant",
   "desc": "Gestion des dépenses avec IA, gratuite : dictez une dépense ou photographiez un reçu, l'IA la classe. Budgets, épargne et compte partagé en famille.",
   "nav_blog": "Blog", "nav_login": "Se connecter",
   "hero_h1": "Appli de budget et suivi des dépenses avec IA",
   "hero_sub": "Dépenses, budgets, objectifs d'épargne et finances familiales partagées dans une appli. L'IA fait le travail ennuyeux. Commencez gratuitement.",
   "cta_primary": "Ouvrir l'appli", "cta_secondary": "Télécharger sur Google Play",
   "intro_title": "Gérez votre budget sans tableur",
   "intro": "AI Budget Assistant est une appli de gestion de budget qui réunit dépenses, budgets, objectifs d'épargne, dettes et import bancaire au même endroit. Au lieu de saisir chaque reçu, vous ajoutez une dépense à la voix ou par photo, et l'IA répond à vos questions sur vos finances en langage courant. Gérez votre budget seul ou en famille, en temps réel, sur mobile, tablette et web.",
   "features_title": "Tout dans une seule appli", "features_hint": "Touchez une fonction pour la voir dans l'appli", "see": "Voir dans l'appli",
   "features": [
     ("Assistant IA", "Ajoutez des dépenses à la voix ou par photo de reçu et demandez en langage courant combien vous avez dépensé.", "02-ai-chat.png"),
     ("Budget partagé", "Un compte, toute la famille voit les mêmes dépenses et le budget en temps réel.", "01-home.png"),
     ("Scanner les reçus", "Photographiez un reçu, l'IA lit les articles, le total et le commerçant.", "03-receipt-scan.png"),
     ("Budgets et objectifs", "Budgets flexibles avec historique, objectifs d'épargne et suivi des dettes.", "05-budget-detail.png"),
     ("Analyses des dépenses", "Tendances, répartition par catégorie et commerçant, et analyses IA.", "04-analytics.png"),
     ("Import bancaire", "Importez les transactions de Wise et des banques (CSV ou PDF) avec détection des doublons.", "06-bank-import.png"),
   ],
   "faq_title": "Questions fréquentes",
   "faq": [
     ("L'appli de budget est-elle gratuite ?", "Oui, les fonctions de base sont gratuites. Pro augmente les limites IA et débloque les analyses avancées."),
     ("Comment ajouter des dépenses ?", "À la voix, par photo de reçu ou manuellement. L'IA lit les articles, le total et le commerçant."),
     ("Puis-je gérer le budget en famille ?", "Oui. Un compte partagé permet à tous de voir les mêmes dépenses et budgets en temps réel."),
     ("Puis-je importer mes opérations bancaires ?", "Oui : depuis Wise, Revolut et des banques polonaises et allemandes comme PKO BP, mBank, Sparkasse, DKB ou N26, via CSV ou PDF, avec aperçu et détection des doublons. Si le format de votre banque n'est pas reconnu, l'import par IA lit le relevé."),
     ("Existe-t-il une appli pour iPhone ?", "Il n'y a pas d'appli iOS native. L'appli web app.ai-budget.pl fonctionne dans Safari : ouvrez-la, touchez Partager → « Sur l'écran d'accueil », et elle se lance comme une appli classique. L'appli Android est sur Google Play."),
     ("Dois-je connecter ma banque ?", "Non. L'appli ne se connecte pas à votre banque et ne demande pas vos identifiants bancaires. Ajoutez vos dépenses à la voix, par photo de reçu ou à la main, ou importez un relevé CSV ou PDF. Sur Android, vous pouvez aussi activer la capture des notifications de votre appli bancaire."),
     ("Combien coûte Pro et que comprend l'offre gratuite ?", f"L'offre gratuite comprend jusqu'à 3 comptes, 2 membres par compte et 50 requêtes IA par mois. Pro coûte {tier_price_display('fr', 'pro')[0]} par mois ou {tier_price_display('fr', 'pro')[1]} par an, avec 300 requêtes IA, jusqu'à 5 comptes et 5 membres. Pro et Business commencent par 7 jours d'essai gratuit."),
     ("Est-ce que ça marche hors ligne ?", "Sur Android, oui. Les dépenses sont d'abord enregistrées sur le téléphone puis synchronisées avec votre compte au retour de la connexion, par exemple après le métro ou à l'étranger. La version web app.ai-budget.pl nécessite une connexion internet."),
     ("Où sont stockées mes données et sont-elles sécurisées ?", "Vos données sont sur notre propre serveur chez Hetzner, avec des sauvegardes chiffrées chaque nuit. Le chiffrement de bout en bout, optionnel (Réglages → Sécurité), chiffre sur votre appareil descriptions, notes et noms de catégories ; un niveau supérieur chiffre aussi les montants mais désactive l'IA côté serveur. Il est inactif tant que vous ne l'activez pas."),
   ],
   "cta_band": "Reprenez le contrôle de votre argent, seul ou à plusieurs.", "cta_band_btn": "Commencer gratuitement",
   "blog_cta": "Lire les guides du blog",
   "footer": "AI Budget Assistant - appli de finances tout-en-un avec assistant IA.", "rights": "Tous droits réservés.",
 },
 "ru": {
   "title": "AI Budget Assistant - учёт расходов с ИИ",
   "desc": "Приложение для учёта расходов с ИИ: добавляйте траты голосом или фото чека, контролируйте бюджеты и накопления, вместе с семьёй. Бесплатно.",
   "nav_blog": "Блог", "nav_login": "Войти",
   "hero_h1": "Учёт расходов с ИИ-ассистентом",
   "hero_sub": "Расходы, бюджеты, цели накоплений и общие финансы семьи в одном приложении. ИИ берёт рутину на себя. Начните бесплатно.",
   "cta_primary": "Открыть приложение", "cta_secondary": "Скачать в Google Play",
   "intro_title": "Контроль расходов без Excel",
   "intro": "AI Budget Assistant - приложение для учёта расходов, которое объединяет траты, бюджеты, цели накоплений, долги и импорт из банка в одном месте. Вместо ручного ввода каждого чека вы добавляете расход голосом или фото, а ИИ отвечает на вопросы о ваших финансах обычным языком. Ведите бюджет сами или вместе с семьёй, в реальном времени, на телефоне, планшете и в вебе.",
   "features_title": "Всё в одном приложении", "features_hint": "Нажмите на функцию, чтобы увидеть её в приложении", "see": "Посмотреть в приложении",
   "features": [
     ("ИИ-ассистент", "Добавляйте траты голосом или фото чека и спрашивайте обычным языком, сколько вы потратили.", "02-ai-chat.png"),
     ("Общий бюджет", "Один счёт, вся семья видит одни и те же расходы и бюджет в реальном времени.", "01-home.png"),
     ("Сканирование чеков", "Сфотографируйте чек - ИИ распознает позиции, сумму и продавца.", "03-receipt-scan.png"),
     ("Бюджеты и цели", "Гибкие бюджеты с историей, цели накоплений и учёт долгов.", "05-budget-detail.png"),
     ("Аналитика трат", "Тренды, разбивка по категориям и продавцам, ИИ-инсайты.", "04-analytics.png"),
     ("Импорт из банка", "Импорт транзакций из Wise и банков (CSV или PDF) с поиском дубликатов.", "06-bank-import.png"),
   ],
   "faq_title": "Частые вопросы",
   "faq": [
     ("Приложение для бюджета бесплатное?", "Да, базовые функции бесплатны. Pro увеличивает лимиты ИИ и открывает расширенную аналитику."),
     ("Как добавлять расходы?", "Голосом, фото чека или вручную. ИИ распознаёт позиции, сумму и продавца."),
     ("Можно вести бюджет с семьёй?", "Да. Общий счёт показывает всем одни и те же расходы и бюджеты в реальном времени."),
     ("Можно импортировать транзакции из банка?", "Да: из Wise, Revolut и банков вроде PKO BP, mBank, Alior, а также немецких Sparkasse, DKB, N26 через CSV или PDF, с предпросмотром и поиском дубликатов. Если формат вашего банка не распознан, ИИ-импорт прочитает выписку."),
     ("Есть ли приложение для iPhone?", "Нативного приложения для iOS нет. Веб-приложение app.ai-budget.pl работает в Safari: откройте его, нажмите «Поделиться» → «На экран „Домой“», и оно запустится как обычное приложение. Версия для Android доступна в Google Play."),
     ("Нужно ли подключать банковский счёт?", "Нет. Приложение не подключается к банку и не запрашивает данные для входа. Добавляйте траты голосом, фото чека или вручную либо импортируйте выписку CSV или PDF. На Android можно также включить захват push-уведомлений из банковского приложения."),
     ("Сколько стоит Pro и что бесплатно?", f"Бесплатно: до 3 счетов, 2 участника на счёт и 50 запросов к ИИ в месяц. Pro стоит {tier_price_display('ru', 'pro')[0]} в месяц или {tier_price_display('ru', 'pro')[1]} в год и даёт 300 запросов к ИИ, до 5 счетов и 5 участников. Pro и Business начинаются с 7-дневного бесплатного периода."),
     ("Работает ли без интернета?", "На Android да. Траты сначала сохраняются на телефоне и синхронизируются с аккаунтом, когда появляется сеть, так что их можно добавить в метро или за границей. Веб-версии app.ai-budget.pl нужен интернет."),
     ("Где хранятся мои данные и безопасно ли это?", "Данные хранятся на нашем собственном сервере в Hetzner, с ежедневными зашифрованными резервными копиями. Необязательное сквозное шифрование (Настройки → Безопасность) шифрует описания, заметки и названия категорий на устройстве; более строгий уровень шифрует и суммы, но отключает ИИ на сервере. По умолчанию оно выключено."),
   ],
   "cta_band": "Возьмите финансы под контроль, сами или вместе.", "cta_band_btn": "Начать бесплатно",
   "blog_cta": "Читать гайды в блоге",
   "footer": "AI Budget Assistant - всё-в-одном приложение для финансов с ИИ-ассистентом.", "rights": "Все права защищены.",
 },
 "ua": {
   "title": "AI Budget Assistant - облік витрат з ШІ",
   "desc": "Застосунок для обліку витрат з ШІ: додавайте витрати голосом або фото чека, контролюйте бюджети та заощадження, разом із родиною. Безкоштовно.",
   "nav_blog": "Блог", "nav_login": "Увійти",
   "hero_h1": "Облік витрат з ШІ-асистентом",
   "hero_sub": "Витрати, бюджети, цілі заощаджень і спільні фінанси родини в одному застосунку. ШІ бере рутину на себе. Почніть безкоштовно.",
   "cta_primary": "Відкрити застосунок", "cta_secondary": "Завантажити в Google Play",
   "intro_title": "Контроль витрат без Excel",
   "intro": "AI Budget Assistant - застосунок для обліку витрат, який поєднує витрати, бюджети, цілі заощаджень, борги та імпорт із банку в одному місці. Замість ручного введення кожного чека ви додаєте витрату голосом або фото, а ШІ відповідає на запитання про ваші фінанси звичайною мовою. Ведіть бюджет самі або разом із родиною, у реальному часі, на телефоні, планшеті та у вебі.",
   "features_title": "Усе в одному застосунку", "features_hint": "Натисніть на функцію, щоб побачити її в застосунку", "see": "Подивитися в застосунку",
   "features": [
     ("ШІ-асистент", "Додавайте витрати голосом або фото чека та запитуйте звичайною мовою, скільки ви витратили.", "02-ai-chat.png"),
     ("Спільний бюджет", "Один рахунок, уся родина бачить ті самі витрати та бюджет у реальному часі.", "01-home.png"),
     ("Сканування чеків", "Сфотографуйте чек - ШІ розпізнає позиції, суму та продавця.", "03-receipt-scan.png"),
     ("Бюджети та цілі", "Гнучкі бюджети з історією, цілі заощаджень і облік боргів.", "05-budget-detail.png"),
     ("Аналітика витрат", "Тренди, розподіл за категоріями та продавцями, ШІ-аналітика.", "04-analytics.png"),
     ("Імпорт із банку", "Імпорт транзакцій із Wise і банків (CSV або PDF) з пошуком дублікатів.", "06-bank-import.png"),
   ],
   "faq_title": "Часті запитання",
   "faq": [
     ("Застосунок для бюджету безкоштовний?", "Так, базові функції безкоштовні. Pro збільшує ліміти ШІ та відкриває розширену аналітику."),
     ("Як додавати витрати?", "Голосом, фото чека або вручну. ШІ розпізнає позиції, суму та продавця."),
     ("Чи можна вести бюджет з родиною?", "Так. Спільний рахунок показує всім ті самі витрати та бюджети в реальному часі."),
     ("Чи можна імпортувати транзакції з банку?", "Так: із Wise, Revolut і банків на кшталт PKO BP, mBank, Alior, а також німецьких Sparkasse, DKB, N26 через CSV або PDF, з попереднім переглядом і пошуком дублікатів. Якщо формат вашого банку не розпізнано, ШІ-імпорт прочитає виписку."),
     ("Чи є застосунок для iPhone?", "Нативного застосунку для iOS немає. Вебзастосунок app.ai-budget.pl працює в Safari: відкрийте його, натисніть «Поділитися» → «На початковий екран», і він запускатиметься як звичайний застосунок. Версія для Android є в Google Play."),
     ("Чи потрібно підключати банківський рахунок?", "Ні. Застосунок не підключається до банку й не запитує дані для входу. Додавайте витрати голосом, фото чека або вручну чи імпортуйте виписку CSV або PDF. На Android можна також увімкнути захоплення push-сповіщень із банківського застосунку."),
     ("Скільки коштує Pro і що безкоштовно?", f"Безкоштовно: до 3 рахунків, 2 учасники на рахунок і 50 запитів до ШІ на місяць. Pro коштує {tier_price_display('ua', 'pro')[0]} на місяць або {tier_price_display('ua', 'pro')[1]} на рік і дає 300 запитів до ШІ, до 5 рахунків і 5 учасників. Pro та Business починаються з 7-денного безкоштовного періоду."),
     ("Чи працює без інтернету?", "На Android так. Витрати спершу зберігаються на телефоні й синхронізуються з акаунтом, коли з'являється мережа, тож їх можна додати в метро чи за кордоном. Вебверсії app.ai-budget.pl потрібен інтернет."),
     ("Де зберігаються мої дані і чи вони в безпеці?", "Дані зберігаються на нашому власному сервері в Hetzner, із щоденними зашифрованими резервними копіями. Необов'язкове наскрізне шифрування (Налаштування → Безпека) шифрує описи, нотатки й назви категорій на пристрої; суворіший рівень шифрує й суми, але вимикає ШІ на сервері. За замовчуванням воно вимкнене."),
   ],
   "cta_band": "Візьміть фінанси під контроль, самі або разом.", "cta_band_btn": "Почати безкоштовно",
   "blog_cta": "Читати гайди в блозі",
   "footer": "AI Budget Assistant - все-в-одному застосунок для фінансів із ШІ-асистентом.", "rights": "Усі права захищено.",
 },
 "be": {
   "title": "AI Budget Assistant - улік выдаткаў з ШІ",
   "desc": "Дадатак для ўліку выдаткаў з ШІ: дадавайце выдаткі голасам або фота чэка, кантралюйце бюджэты і зберажэнні, разам з сям'ёй. Бясплатна.",
   "nav_blog": "Блог", "nav_login": "Увайсці",
   "hero_h1": "Улік выдаткаў з ШІ-памочнікам",
   "hero_sub": "Выдаткі, бюджэты, мэты зберажэнняў і агульныя фінансы сям'і ў адным дадатку. ШІ бярэ руціну на сябе. Пачніце бясплатна.",
   "cta_primary": "Адкрыць дадатак", "cta_secondary": "Спампаваць у Google Play",
   "intro_title": "Кантроль выдаткаў без Excel",
   "intro": "AI Budget Assistant - дадатак для ўліку выдаткаў, які аб'ядноўвае выдаткі, бюджэты, мэты зберажэнняў, даўгі і імпарт з банка ў адным месцы. Замест ручнога ўводу кожнага чэка вы дадаеце выдатак голасам або фота, а ШІ адказвае на пытанні пра вашы фінансы звычайнай мовай. Вядзіце бюджэт самі або разам з сям'ёй, у рэальным часе, на тэлефоне, планшэце і ў вебе.",
   "features_title": "Усё ў адным дадатку", "features_hint": "Націсніце на функцыю, каб убачыць яе ў дадатку", "see": "Паглядзець у дадатку",
   "features": [
     ("ШІ-памочнік", "Дадавайце выдаткі голасам або фота чэка і пытайцеся звычайнай мовай, колькі вы выдаткавалі.", "02-ai-chat.png"),
     ("Агульны бюджэт", "Адзін рахунак, уся сям'я бачыць тыя самыя выдаткі і бюджэт у рэальным часе.", "01-home.png"),
     ("Сканаванне чэкаў", "Сфатаграфуйце чэк - ШІ распазнае пазіцыі, суму і прадаўца.", "03-receipt-scan.png"),
     ("Бюджэты і мэты", "Гнуткія бюджэты з гісторыяй, мэты зберажэнняў і ўлік даўгоў.", "05-budget-detail.png"),
     ("Аналітыка выдаткаў", "Тэндэнцыі, размеркаванне па катэгорыях і прадаўцах, ШІ-аналітыка.", "04-analytics.png"),
     ("Імпарт з банка", "Імпарт транзакцый з Wise і банкаў (CSV або PDF) з пошукам дублікатаў.", "06-bank-import.png"),
   ],
   "faq_title": "Частыя пытанні",
   "faq": [
     ("Ці дадатак для бюджэту бясплатны?", "Так, базавыя функцыі бясплатныя. Pro павялічвае ліміты ШІ і адкрывае пашыраную аналітыку."),
     ("Як дадаваць выдаткі?", "Голасам, фота чэка або ўручную. ШІ распазнае пазіцыі, суму і прадаўца."),
     ("Ці можна весці бюджэт з сям'ёй?", "Так. Агульны рахунак паказвае ўсім тыя самыя выдаткі і бюджэты ў рэальным часе."),
     ("Ці можна імпартаваць транзакцыі з банка?", "Так: з Wise, Revolut і банкаў накшталт PKO BP, mBank, Alior, а таксама нямецкіх Sparkasse, DKB, N26 праз CSV або PDF, з папярэднім праглядам і пошукам дублікатаў. Калі фармат вашага банка не распазнаны, ШІ-імпарт прачытае выпіску."),
     ("Ці ёсць дадатак для iPhone?", "Натыўнай праграмы для iOS няма. Вэб-праграма app.ai-budget.pl працуе ў Safari: адкрыйце яе, націсніце «Падзяліцца» → «На экран „Дадому“», і яна будзе запускацца як звычайны дадатак. Версія для Android ёсць у Google Play."),
     ("Ці трэба падключаць банкаўскі рахунак?", "Не. Дадатак не падключаецца да банка і не патрабуе даных для ўваходу. Дадавайце выдаткі голасам, фота чэка або ўручную ці імпартуйце выпіску CSV або PDF. На Android можна таксама ўключыць захоп push-апавяшчэнняў з банкаўскага дадатка."),
     ("Колькі каштуе Pro і што бясплатна?", f"Бясплатна: да 3 рахункаў, 2 удзельнікі на рахунак і 50 запытаў да ШІ на месяц. Pro каштуе {tier_price_display('be', 'pro')[0]} на месяц або {tier_price_display('be', 'pro')[1]} на год і дае 300 запытаў да ШІ, да 5 рахункаў і 5 удзельнікаў. Pro і Business пачынаюцца з 7-дзённага бясплатнага перыяду."),
     ("Ці працуе без інтэрнэту?", "На Android так. Выдаткі спачатку захоўваюцца на тэлефоне і сінхранізуюцца з акаўнтам, калі з'яўляецца сетка, таму іх можна дадаць у метро або за мяжой. Вэб-версіі app.ai-budget.pl патрэбны інтэрнэт."),
     ("Дзе захоўваюцца мае даныя і ці бяспечна гэта?", "Даныя захоўваюцца на нашым уласным серверы ў Hetzner, са штодзённымі зашыфраванымі рэзервовымі копіямі. Неабавязковае скразное шыфраванне (Налады → Бяспека) шыфруе апісанні, нататкі і назвы катэгорый на прыладзе; больш строгі ўзровень шыфруе і сумы, але выключае ШІ на серверы. Па змаўчанні яно выключана."),
   ],
   "cta_band": "Вазьміце фінансы пад кантроль, самі або разам.", "cta_band_btn": "Пачаць бясплатна",
   "blog_cta": "Чытаць гайды ў блогу",
   "footer": "AI Budget Assistant - усё-ў-адным дадатак для фінансаў з ШІ-памочнікам.", "rights": "Усе правы абаронены.",
 },
 "nl": {
   "title": "AI Budget Assistant - huishoudboekje met AI",
   "desc": "Huishoudboekje-app met AI: voeg uitgaven toe met spraak of een bonfoto, beheer budgetten en sparen, samen met je gezin. Gratis te starten.",
   "nav_blog": "Blog", "nav_login": "Inloggen",
   "hero_h1": "Huishoudboekje met AI-assistent",
   "hero_sub": "Uitgaven, budgetten, spaardoelen en gedeelde gezinsfinanciën in een app. De AI doet het saaie werk. Gratis te starten.",
   "cta_primary": "App openen", "cta_secondary": "Download in Google Play",
   "intro_title": "Uitgaven bijhouden zonder spreadsheets",
   "intro": "AI Budget Assistant is een huishoudboekje-app die uitgaven, budgetten, spaardoelen, schulden en bankimport op een plek samenbrengt. In plaats van elke bon in te typen, voeg je een uitgave toe met spraak of een foto, en de AI beantwoordt vragen over je geld in gewone taal. Beheer je budget alleen of samen met je gezin, in realtime, op telefoon, tablet en web.",
   "features_title": "Alles in een app", "features_hint": "Tik op een functie om die in de app te zien", "see": "Bekijk in de app",
   "features": [
     ("AI-assistent", "Voeg uitgaven toe met spraak of een bonfoto en vraag in gewone taal hoeveel je hebt uitgegeven.", "02-ai-chat.png"),
     ("Gedeeld budget", "Een account, het hele gezin ziet dezelfde uitgaven en het huishoudbudget in realtime.", "01-home.png"),
     ("Bonnen scannen", "Maak een foto van de bon en de AI leest de items, het totaal en de winkel.", "03-receipt-scan.png"),
     ("Budgetten en doelen", "Flexibele budgetten met historie, spaardoelen en schuldenbeheer.", "05-budget-detail.png"),
     ("Uitgaven-analyses", "Trends, uitsplitsing per categorie en winkel, en AI-inzichten.", "04-analytics.png"),
     ("Bankimport", "Importeer transacties van Wise en banken (CSV of PDF) met duplicaatdetectie.", "06-bank-import.png"),
   ],
   "faq_title": "Veelgestelde vragen",
   "faq": [
     ("Is de budget-app gratis?", "Ja, de kernfuncties zijn gratis. Pro verhoogt de AI-limieten en ontgrendelt geavanceerde analyses."),
     ("Hoe voeg ik uitgaven toe?", "Met spraak, een bonfoto of handmatig. De AI leest de items, het totaal en de winkel."),
     ("Kan ik samen met mijn gezin budgetteren?", "Ja. Een gedeeld account laat iedereen dezelfde uitgaven en budgetten in realtime zien."),
     ("Kan ik banktransacties importeren?", "Ja: van Wise, Revolut en banken als PKO BP, mBank, Sparkasse, DKB, ING Duitsland en N26 via CSV of PDF, met voorbeeldweergave en duplicaatdetectie. Wordt het formaat van je bank niet herkend, dan leest de AI-import het afschrift."),
     ("Is er een iPhone-app?", "Er is geen native iOS-app. De webapp app.ai-budget.pl werkt in Safari: open hem, tik op Deel → ‘Zet op beginscherm’ en hij start als een gewone app. De Android-app staat in Google Play."),
     ("Moet ik mijn bank koppelen?", "Nee. De app koppelt niet aan je bank en vraagt niet om je bankgegevens. Voeg uitgaven toe met spraak, een bonfoto of handmatig, of importeer een CSV- of PDF-afschrift. Op Android kun je ook het vastleggen van pushmeldingen van je bankapp aanzetten."),
     ("Wat kost Pro en wat is gratis?", f"Gratis krijg je tot 3 accounts, 2 leden per account en 50 AI-verzoeken per maand. Pro kost {tier_price_display('nl', 'pro')[0]} per maand of {tier_price_display('nl', 'pro')[1]} per jaar, met 300 AI-verzoeken, tot 5 accounts en 5 leden. Pro en Business beginnen met 7 dagen gratis proberen."),
     ("Werkt het offline?", "Op Android wel. Uitgaven worden eerst op je telefoon opgeslagen en gesynchroniseerd zodra je weer online bent, bijvoorbeeld na de metro of in het buitenland. De webversie app.ai-budget.pl heeft een internetverbinding nodig."),
     ("Waar staan mijn gegevens en zijn ze veilig?", "Je gegevens staan op onze eigen server bij Hetzner, met versleutelde back-ups elke nacht. Optionele end-to-end-versleuteling (Instellingen → Beveiliging) versleutelt beschrijvingen, notities en categorienamen op je toestel; een hoger niveau ook bedragen, maar dan werkt de AI op de server niet meer. Pas na inschakelen staat het aan."),
   ],
   "cta_band": "Neem de controle over je geld, alleen of samen.", "cta_band_btn": "Gratis starten",
   "blog_cta": "Lees gidsen op de blog",
   "footer": "AI Budget Assistant - alles-in-een finance-app met een AI-assistent.", "rights": "Alle rechten voorbehouden.",
 },
 # pt = Portugal (PT-PT, no "você"), br = Brazil (PT-BR, "você"); terms per
 # apps/mobile/src/i18n/PT_BR_GLOSSARY.md. No bank is named beyond what the app parses
 # (there is no Portuguese or Brazilian bank parser; the AI import reads those statements).
 # The blog has no pt/br articles yet, so blog_cta says the guides are in English.
 "pt": {
   "title": "AI Budget Assistant - orçamento familiar com IA",
   "desc": "Aplicação de orçamento familiar e controlo de despesas com IA: registe gastos por voz ou fotografe o talão e gira as poupanças em família. Grátis.",
   "nav_blog": "Blog", "nav_login": "Iniciar sessão",
   "hero_h1": "Orçamento familiar com assistente de IA",
   "hero_sub": "Despesas, orçamentos, poupanças e as finanças da família numa só aplicação. A IA trata do trabalho aborrecido. Comece grátis.",
   "cta_primary": "Abrir a aplicação", "cta_secondary": "Disponível no Google Play",
   "intro_title": "Controlo de despesas sem folhas de cálculo",
   "intro": "O AI Budget Assistant é uma aplicação de orçamento familiar que reúne despesas, orçamentos, objetivos de poupança, dívidas e importação bancária num só lugar. Em vez de escrever cada talão à mão, basta registar a despesa por voz ou com uma fotografia, e o assistente de IA responde a perguntas sobre o seu dinheiro em linguagem simples. Faça o orçamento só para si ou em família, em tempo real, no telemóvel, no tablet e no navegador.",
   "features_title": "Tudo numa só aplicação", "features_hint": "Toque numa funcionalidade para a ver na aplicação", "see": "Ver na aplicação",
   "features": [
     ("Assistente de IA", "Registe despesas por voz ou com uma fotografia do talão e pergunte em linguagem simples quanto gastou.", "02-ai-chat.png"),
     ("Orçamento partilhado", "Uma só conta: toda a família vê as mesmas despesas e o orçamento familiar em tempo real.", "01-home.png"),
     ("Digitalizar talões", "Fotografe o talão e a IA lê os artigos, o total e o comerciante.", "03-receipt-scan.png"),
     ("Orçamentos e objetivos", "Orçamentos flexíveis com histórico, objetivos de poupança e controlo de dívidas.", "05-budget-detail.png"),
     ("Análise de despesas", "Tendências, repartição por categoria e por comerciante, e análises com IA.", "04-analytics.png"),
     ("Importação bancária", "Importe transações da Wise e de bancos (CSV ou PDF) com deteção de duplicados.", "06-bank-import.png"),
   ],
   "faq_title": "Perguntas frequentes",
   "faq": [
     ("A aplicação de orçamento é gratuita?", "Sim, as funcionalidades principais são gratuitas. O plano Pro aumenta os limites de IA e desbloqueia análises avançadas."),
     ("Como registo despesas?", "Por voz, com uma fotografia do talão ou à mão. A IA reconhece os artigos, o total e o comerciante."),
     ("Posso fazer o orçamento familiar em conjunto?", "Sim. Uma conta partilhada permite que todos vejam as mesmas despesas e orçamentos em tempo real."),
     ("Posso importar transações do banco?", "Sim: da Wise, da Revolut e de bancos polacos e alemães, como PKO BP, mBank, Sparkasse, DKB ou N26, por CSV ou PDF, com pré-visualização e deteção de duplicados. Se o formato do seu banco não for reconhecido, a importação com IA lê o extrato."),
     ("Existe uma aplicação para iPhone?", "Não há app nativa para iOS. A app web app.ai-budget.pl funciona no Safari: abra-a, toque em Partilhar → «Adicionar ao ecrã principal» e ela abre como uma aplicação normal. A app para Android está no Google Play."),
     ("Tenho de ligar a minha conta bancária?", "Não. A aplicação não se liga ao seu banco nem pede os dados de acesso. Registe despesas por voz, com uma fotografia do talão ou à mão, ou importe um extrato em CSV ou PDF. No Android pode ainda ativar a captura de notificações push da app do banco."),
     ("Quanto custa o Pro e o que é grátis?", f"O plano gratuito inclui até 3 contas, 2 membros por conta e 50 pedidos de IA por mês. O Pro custa {tier_price_display('pt', 'pro')[0]} por mês ou {tier_price_display('pt', 'pro')[1]} por ano, com 300 pedidos de IA, até 5 contas e 5 membros. O Pro e o Business começam com 7 dias de teste grátis."),
     ("Funciona sem internet?", "No Android, sim. As despesas são guardadas primeiro no telemóvel e sincronizadas com a conta quando voltar a ter ligação, por exemplo depois do metro ou no estrangeiro. A versão web app.ai-budget.pl precisa de ligação à internet."),
     ("Onde ficam os meus dados e são seguros?", "Os seus dados ficam no nosso próprio servidor na Hetzner, com cópias de segurança cifradas todas as noites. A cifragem ponto a ponto opcional (Definições → Segurança) cifra descrições, notas e nomes de categorias no seu dispositivo; um nível superior cifra também os valores, mas desativa a IA no servidor. Só fica ativa depois de a ligar."),
   ],
   "cta_band": "Assuma o controlo do seu dinheiro, só para si ou em família.", "cta_band_btn": "Comece grátis",
   "blog_cta": "Leia os guias no blog",
   "footer": "AI Budget Assistant - aplicação de finanças tudo-em-um com assistente de IA.", "rights": "Todos os direitos reservados.",
 },
 "br": {
   "title": "Controle de gastos com IA - AI Budget Assistant",
   "desc": "App de controle de gastos com IA: registre despesas por voz ou com uma foto do recibo, controle orçamentos e economias, junto com a família. Grátis.",
   "nav_blog": "Blog", "nav_login": "Entrar",
   "hero_h1": "Controle de gastos com assistente de IA",
   "hero_sub": "Despesas, orçamentos, metas de economia e as finanças da família em um só app. A IA faz o trabalho chato por você. Comece grátis.",
   "cta_primary": "Abrir o app", "cta_secondary": "Disponível no Google Play",
   "intro_title": "Controle de gastos sem planilha",
   "intro": "O AI Budget Assistant é um app de controle de gastos que reúne despesas, orçamentos, metas de economia, dívidas e importação de extratos em um só lugar. Em vez de digitar cada recibo, você registra a despesa por voz ou com uma foto, e o assistente de IA responde perguntas sobre o seu dinheiro em linguagem simples. Controle o orçamento sozinho ou com a família, em tempo real, no celular, no tablet e no navegador.",
   "features_title": "Tudo em um só app", "features_hint": "Toque em um recurso para vê-lo no app", "see": "Ver no app",
   "features": [
     ("Assistente de IA", "Registre despesas por voz ou com uma foto do recibo e pergunte em linguagem simples quanto você gastou.", "02-ai-chat.png"),
     ("Orçamento compartilhado", "Uma só conta: toda a família vê as mesmas despesas e o orçamento da casa em tempo real.", "01-home.png"),
     ("Escanear recibos", "Tire uma foto do recibo e a IA lê os itens, o total e o estabelecimento.", "03-receipt-scan.png"),
     ("Orçamentos e metas", "Orçamentos flexíveis com histórico, metas de economia e controle de dívidas.", "05-budget-detail.png"),
     ("Análise de gastos", "Tendências, divisão por categoria e por estabelecimento, e insights com IA.", "04-analytics.png"),
     ("Importação de extratos", "Importe transações da Wise e de bancos (CSV ou PDF) com detecção de duplicatas.", "06-bank-import.png"),
   ],
   "faq_title": "Perguntas frequentes",
   "faq": [
     ("O app de controle de gastos é grátis?", "Sim, os recursos principais são gratuitos. O plano Pro aumenta os limites de IA e libera análises avançadas."),
     ("Como eu registro despesas?", "Por voz, com uma foto do recibo ou manualmente. A IA reconhece os itens, o total e o estabelecimento."),
     ("Posso controlar o orçamento junto com a família?", "Sim. Uma conta compartilhada permite que todos vejam as mesmas despesas e orçamentos em tempo real."),
     ("Posso importar transações do banco?", "Sim: da Wise, da Revolut e de bancos poloneses e alemães, como PKO BP, mBank, Sparkasse, DKB ou N26, via CSV ou PDF, com prévia e detecção de duplicatas. Se o formato do seu banco não for reconhecido, a importação com IA lê o extrato."),
     ("Existe app para iPhone?", "Não há app nativo para iOS. O app web app.ai-budget.pl funciona no Safari: abra, toque em Compartilhar → “Adicionar à Tela de Início” e ele abre como um app comum. O app para Android está no Google Play."),
     ("Preciso conectar minha conta bancária?", "Não. O app não se conecta ao seu banco nem pede seus dados de acesso. Registre despesas por voz, com uma foto do recibo ou manualmente, ou importe um extrato em CSV ou PDF. No Android você também pode ativar a captura de notificações push do app do banco."),
     ("Quanto custa o Pro e o que é grátis?", f"O plano gratuito inclui até 3 contas, 2 membros por conta e 50 solicitações de IA por mês. O Pro custa {tier_price_display('br', 'pro')[0]} por mês ou {tier_price_display('br', 'pro')[1]} por ano, com 300 solicitações de IA, até 5 contas e 5 membros. Pro e Business começam com 7 dias de teste grátis."),
     ("Funciona sem internet?", "No Android, sim. As despesas são salvas primeiro no celular e sincronizadas com a conta quando você voltar a ter conexão, por exemplo depois do metrô ou no exterior. A versão web app.ai-budget.pl precisa de conexão com a internet."),
     ("Onde ficam meus dados e eles são seguros?", "Seus dados ficam no nosso próprio servidor na Hetzner, com backups criptografados todas as noites. A criptografia de ponta a ponta opcional (Configurações → Segurança) criptografa descrições, notas e nomes de categorias no seu dispositivo; um nível superior também criptografa os valores, mas desativa a IA no servidor. Ela só fica ativa depois que você ligar."),
   ],
   "cta_band": "Assuma o controle do seu dinheiro, sozinho ou em família.", "cta_band_btn": "Comece grátis",
   "blog_cta": "Leia os guias no blog",
   "footer": "AI Budget Assistant - app de finanças completo com assistente de IA.", "rights": "Todos os direitos reservados.",
 },
}

CSS = """
*{box-sizing:border-box}html,body{overflow-x:hidden}body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1a1a1d;line-height:1.65}
a{text-decoration:none}.wrap{max-width:1040px;margin:0 auto;padding:0 22px}
header{position:sticky;top:0;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);border-bottom:1px solid #ececf0;z-index:10}
header .wrap{display:flex;align-items:center;justify-content:space-between;height:64px}
.brand{font-weight:800;font-size:19px;color:#1a1a1d}.brand span{color:#B45309}
.nav{display:flex;align-items:center;gap:18px}.nav a{color:#5b5b66;font-weight:600;font-size:15px}
.langs{display:flex;gap:8px}.langs a{font-size:13px;color:#6b6b73}.langs a.active{color:#1a1a1d;font-weight:700}
.btn{display:inline-block;padding:11px 20px;border-radius:10px;font-weight:700;font-size:15px}
.btn.p{background:#B45309;color:#fff}.btn.s{background:#fff;color:#1a1a1d;border:1px solid #e3e3e8}
.hero{background:radial-gradient(900px 400px at 80% -10%,rgba(245,131,42,.18),transparent),linear-gradient(180deg,#fffaf4,#fff)}
.hero .wrap{padding:78px 22px 60px;text-align:center}
.hero h1{font-size:46px;line-height:1.12;margin:0 0 18px;letter-spacing:-.5px}
.hero p{font-size:20px;color:#4b4b55;max-width:700px;margin:0 auto 30px}.hero .btn{margin:6px}
.sec{padding:60px 0}.sec h2{text-align:center;font-size:30px;margin:0 0 8px}
.hint{text-align:center;color:#6b6b73;font-size:14px;margin:0 0 30px}
.intro p{font-size:18px;color:#3a3a42;max-width:760px;margin:18px auto 0;text-align:center}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.lang-short{display:none}
@media(max-width:760px){.grid{grid-template-columns:1fr}.hero h1{font-size:34px}.hero p{font-size:17px}header .wrap{padding:0 16px}.brand{font-size:16px;white-space:nowrap}.nav{gap:10px}.nav .btn{padding:9px 14px;font-size:14px}}
@media(max-width:480px){.lang-full{display:none}.lang-short{display:inline}}
.card{display:block;padding:24px;border:1px solid #ececf0;border-radius:16px;background:#fff;transition:.15s;color:inherit;cursor:pointer}
.card:hover{border-color:#F58320;box-shadow:0 8px 24px rgba(245,131,42,.12);transform:translateY(-2px)}
.card .ic,.pcard .ic{width:42px;height:42px;border-radius:11px;background:#fff3e6;display:flex;align-items:center;justify-content:center;margin-bottom:14px}
.card .ic b,.pcard .ic b{color:#B45309;font-size:20px}.card h3{margin:0 0 8px;font-size:18px}.card p{margin:0;color:#5b5b66;font-size:15px}
.card .see{display:inline-block;margin-top:12px;color:#B45309;font-weight:700;font-size:14px}
.faq{max-width:760px;margin:30px auto 0}.faq .qa{padding:18px 0;border-bottom:1px solid #ececf0}
.faq h3{margin:0 0 6px;font-size:18px}.faq p{margin:0;color:#5b5b66;font-size:16px}
.blogcta{text-align:center;padding:0 0 60px}.blogcta a{color:#B45309;font-weight:700;font-size:16px}
.fromblog{list-style:none;max-width:760px;margin:0 auto;padding:0}.fromblog li{border-bottom:1px solid #ececf0}
.fromblog a{display:block;padding:15px 2px;color:#1a1a1d;font-weight:600;font-size:17px}.fromblog a:hover{color:#F58320}
.band{background:#1a1a1d;color:#fff;text-align:center}.band .wrap{padding:56px 22px}.band h2{font-size:28px;margin:0 0 22px}
footer{border-top:1px solid #ececf0;background:#fafafb;color:#63636b;font-size:14px;text-align:center}
footer .wrap{padding:30px 22px;display:flex;flex-direction:column;align-items:center;gap:16px}
.f-links{display:flex;gap:18px;flex-wrap:wrap;justify-content:center}.f-links a{color:#5b5b66;font-weight:600}
.f-co{display:flex;align-items:center;justify-content:center;gap:12px;border-top:1px solid #ececf0;padding-top:16px;width:100%}
.f-co img{height:30px;width:30px}
.f-badge{display:flex;justify-content:center;align-items:center;gap:16px;flex-wrap:wrap}.f-badge .b-sf{height:34px;width:108px}.f-badge .b-pp{height:34px;width:120px}.f-badge .b-fo{height:34px;width:88px}.f-badge .b-fz{height:34px;width:144px}.f-badge .b-ls{height:34px;width:109px}.f-badge .b-un{height:34px;width:130px}.f-badge .b-tc{height:34px;width:109px}.f-badge .b-swb{height:34px;width:136px}.f-badge .b-lf{height:34px;width:126px}.f-badge .b-as{height:34px;width:130px}
.langmenu{position:relative}.langmenu>summary{list-style:none;cursor:pointer;color:#5b5b66;font-weight:600;font-size:15px}
.langmenu>summary::-webkit-details-marker{display:none}
.langlist{position:absolute;top:150%;right:0;background:#fff;border:1px solid #ececf0;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.12);padding:6px;min-width:170px;z-index:20}
.langlist a{display:block;padding:9px 12px;border-radius:8px;color:#3a3a42;font-size:14px;font-weight:600}
.langlist a:hover{background:#fff3e6}.langlist a.active{color:#B45309}
.lbcb{position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none}
.lb{display:none;position:fixed;inset:0;background:rgba(10,10,12,.82);z-index:50;align-items:center;justify-content:center;padding:24px}
.lbcb:checked + .lb{display:flex}.lb .bg{position:absolute;inset:0;cursor:default}
.lb picture{display:contents}.lb img{position:relative;max-height:86vh;max-width:360px;width:100%;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.lb .x{position:absolute;top:16px;right:22px;color:#fff;font-size:34px;font-weight:700;z-index:2;cursor:pointer;line-height:1}
.cc{position:fixed;left:16px;right:16px;bottom:16px;max-width:560px;margin:0 auto;background:#1a1a1d;color:#fff;border-radius:14px;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.35);z-index:60;font-size:14px;display:none}
.cc.show{display:block}.cc p{margin:0 0 12px;line-height:1.5}
.cc .row{display:flex;gap:10px;justify-content:flex-end}
.cc button{cursor:pointer;border:0;border-radius:8px;padding:9px 16px;font-weight:700;font-size:14px}
.cc .ok{background:#B45309;color:#fff}.cc .no{background:#2e2e33;color:#cfcfd6}
.legal{max-width:760px;padding:34px 22px 56px}.legal h1{font-size:34px;margin:0 0 18px}
.legal h2{font-size:20px;margin:28px 0 8px}.legal p{font-size:16px;color:#3a3a42;margin:0 0 12px;line-height:1.7}
.legal a{color:#B45309}.legal code{background:#f3f3f5;padding:1px 5px;border-radius:4px;font-size:14px}
.legal h3{font-size:17px;margin:20px 0 6px}.legal ul{padding-left:22px;margin:0 0 12px}
.legal li{font-size:16px;color:#3a3a42;margin:4px 0}.legal .updated{color:#888;font-size:14px;margin:-8px 0 24px}
.legal strong{color:#1a1a1d}
.legal ol{padding-left:22px;margin:0 0 12px}.legal ol li{margin:8px 0}
.legal pre{background:#1a1a1d;color:#f3f3f5;border-radius:12px;padding:16px 18px;overflow-x:auto;font-size:13px;line-height:1.6;margin:8px 0 18px}
.legal pre code{background:none;padding:0;font-size:13px;color:inherit}
.devbtns{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0 22px}
.pricing-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-top:8px}
@media(max-width:760px){.pricing-grid{grid-template-columns:1fr}}
.pcard{position:relative;padding:28px 24px;border:1px solid #ececf0;border-radius:16px;background:#fff}
.pcard.pop{border-color:#F58320;box-shadow:0 8px 24px rgba(245,131,42,.16)}
.pop-badge{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:#B45309;color:#fff;font-size:12px;font-weight:800;letter-spacing:.4px;padding:5px 14px;border-radius:999px}
.pcard h3{margin:0 0 4px;font-size:20px}
.psub{margin:0 0 18px;color:#5b5b66;font-size:14px}
.price{margin:0 0 20px}
.price-m,.price-y{font-size:34px;font-weight:800}
.price-y{display:none}
.price small{font-size:15px;font-weight:600;color:#6b6b73;margin-left:4px}
.pfull{display:block;text-align:center;margin-bottom:20px}
.pfeat{list-style:none;margin:0;padding:0}
.pfeat li{position:relative;padding:7px 0 7px 28px;font-size:15px;color:#3a3a42}
.pfeat li:before{content:"✓";position:absolute;left:0;top:7px;width:18px;height:18px;border-radius:50%;background:#fff3e6;color:#B45309;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center}
.billcb{position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none}
.billwrap{text-align:center;margin-bottom:34px}
.billswitch{display:inline-flex;padding:4px;background:#f3f3f5;border-radius:999px}
.billswitch label{padding:9px 18px;border-radius:999px;font-weight:700;font-size:14px;color:#5b5b66;cursor:pointer}
.billswitch .save{color:#1f9d55;font-weight:700}
#bm:checked ~ .billwrap .billswitch label[for=bm],#by:checked ~ .billwrap .billswitch label[for=by]{background:#fff;color:#1a1a1d;box-shadow:0 2px 8px rgba(0,0,0,.08)}
#by:checked ~ .pricing-grid .price-m{display:none}
#by:checked ~ .pricing-grid .price-y{display:inline}
"""

def lp(lang):
    if lang == DEFAULT_LANG:
        return f"{BASE}/" if BASE else "/"
    return f"{BASE}/{lang}/"

def og_default(lang):
    """The per-language share card. The blog draws one only for a language that has articles,
    so pt/br (no articles yet) use the help center's card, which is drawn for every help
    language - otherwise their og:image would 404."""
    sec = "blog" if bb.blog_has_lang(lang) else "help"
    return f"{SITE}/{sec}/{lang}/assets/og-default.png"

BLOG_SRC = os.path.join(ROOT, "..", "seo")
FROM_BLOG_PAIRS = ["student-budget", "black-friday", "christmas", "tax-refund", "live-on-2000", "car-costs", "pet-costs", "deposit-system", "child-costs", "budget", "split-bill", "auto-capture", "receipts", "ai-budget", "ai-assistant-mcp", "inflation", "expense-map", "family", "shared-budget", "bank-import", "import-revolut", "import-mbank", "import-pko", "import-ing", "import-millennium", "import-pekao", "import-alior", "import-erste", "import-velobank", "import-bnp-paribas", "import-n26", "import-sparkasse", "import-volksbank", "import-dkb", "import-ing-de", "import-comdirect", "import-commerzbank", "no-bank-link", "ai-bank-import", "best-apps", "vs-monefy", "vs-wallet", "vs-ynab", "vs-moneymanager", "saving"]  # curated homepage -> article internal links (every list item renders; no truncation). USP + high-intent topics first. The seasonal `christmas` and `black-friday` are included, at the front, on the owner's explicit request (every blog article should appear here); `school` stays absent for now.

def _blog_front(path):
    raw = open(path, encoding="utf-8").read()
    m = re.match(r"^---\n(.*?)\n---", raw, re.S)
    meta = {}
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip().strip('"').strip("'")
    return meta

def read_blog_index():
    """Map (lang, pair) -> (slug, title) from the blog markdown so the landing can link real articles."""
    idx = {}
    for p in glob.glob(os.path.join(BLOG_SRC, "*.md")) + glob.glob(os.path.join(BLOG_SRC, "*", "*.md")):
        if os.sep + "site" + os.sep in p:
            continue
        m = _blog_front(p)
        if m.get("slug") and m.get("lang") and m.get("pair"):
            idx[(m["lang"], m["pair"])] = (m["slug"], m.get("title", m["slug"]))
    return idx

BLOG_IDX = read_blog_index()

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

# Event tracking (MI-78 analogue). Until this existed the site sent `config` and nothing
# else, so GA4 could only ever report Enhanced Measurement's automatic events and "Key
# events" stayed permanently empty -- the funnel was unmeasured end to end.
#
# One delegated listener per page rather than an onclick on every anchor: the markup comes
# out of a dozen separate f-strings (header, hero, band, footer, pricing cards, blog list),
# and a per-link attribute would have to be threaded through all of them and re-added by
# whoever writes the next section. Reading intent off the href + nearest section survives
# new sections for free.
#
# Consent is deliberately NOT re-checked here. window.gtag is only defined once the loader
# in _CONSENT_TPL has run, and that runs only on "granted" -- so for a visitor who declined
# every send() is a no-op with no second copy of the consent rule to keep in sync.
_TRACK_TPL = ('<script>(function(){'
              'var APP="__APP__",PLAY="__PLAY__";'
              'function lg(){return document.documentElement.lang||"";}'
              'function pt(){var p=location.pathname;'
              'if(p.indexOf("/pricing/")>-1)return "pricing";'
              'if(p.indexOf("/about/")>-1)return "about";'
              'if(p.indexOf("/developers/")>-1)return "developers";'
              'if(p.indexOf("/mcp/")>-1)return "mcp";'
              'if(p.indexOf("/cookies/")>-1)return "cookies";'
              'if(p.indexOf("/privacy/")>-1||p.indexOf("/terms/")>-1)return "legal";'
              'return "home";}'
              # where on the page the click happened -- "the CTA works" is useless without
              # knowing which CTA, and the same href appears in up to five places per page.
              'function loc(el){'
              'if(el.closest(".pcard"))return "pricing_card";'
              'if(el.closest("header"))return "nav";'
              'if(el.closest(".hero"))return "hero";'
              'if(el.closest(".band"))return "band";'
              'if(el.closest(".blogcta"))return "blog_cta";'
              'if(el.closest(".fromblog"))return "from_blog";'
              'if(el.closest("footer"))return "footer";'
              'return "body";}'
              'function bill(){var y=document.getElementById("by");return y&&y.checked?"yearly":"monthly";}'
              'function send(n,p){if(typeof window.gtag!=="function")return;'
              'p=p||{};p.language=lg();p.page_type=pt();'
              'try{window.gtag("event",n,p);}catch(e){}}'
              'document.addEventListener("click",function(ev){'
              'var t=ev.target;if(!t||!t.closest)return;'
              'var a=t.closest("a");if(!a)return;var h=a.getAttribute("href")||"";'
              'if(a.closest(".langlist")){'
              'send("language_change",{language_from:lg(),language_to:a.getAttribute("data-lang")||""});return;}'
              'if(h.indexOf(APP)===0){var c=a.closest(".pcard"),d=c?(c.getAttribute("data-tier")||""):"";'
              'send("cta_click",d?{link_location:loc(a),plan:d}:{link_location:loc(a)});'
              'if(c)send("plan_select",{plan:d,billing_period:bill()});return;}'
              'if(h.indexOf(PLAY)===0){send("store_click",{link_location:loc(a)});return;}'
              'if(h.indexOf("/blog/")===0){send("blog_click",{link_location:loc(a)});}'
              '},true);'
              'document.addEventListener("change",function(ev){var el=ev.target;'
              'if(el&&el.classList&&el.classList.contains("billcb"))send("billing_toggle",{billing_period:bill()});'
              '},true);'
              '})();</script>')

def track_html():
    return _TRACK_TPL.replace("__APP__", APP).replace("__PLAY__", PLAY) + IOS_HTML


# ABA-645 phase 1: there is no iOS app, and an iPhone visitor tapping a Google Play badge dead-ends. On iOS
# (and not already inside the installed web app) every Play link is pointed at the web app instead, and a
# small dismissible bar explains Add to Home Screen. Never an App Store badge, never "iPhone app".
# loc=ios on the rewritten link keeps the signup traceable (parseAcquisition reads src/loc/lang).
IOS_TEXT = {
    "pl": ("Masz iPhone'a? AI Budżet działa w przeglądarce: otwórz go w Safari i wybierz „Udostępnij” → „Do ekranu początkowego”.", "Otwórz"),
    "en": ("On an iPhone? AI Budget runs in your browser: open it in Safari and tap Share → “Add to Home Screen”.", "Open"),
    "de": ("Auf dem iPhone? AI Budget läuft im Browser: in Safari öffnen und Teilen → „Zum Home-Bildschirm“ wählen.", "Öffnen"),
    "es": ("¿Tienes iPhone? AI Budget funciona en el navegador: ábrelo en Safari y pulsa Compartir → «Añadir a pantalla de inicio».", "Abrir"),
    "fr": ("Sur iPhone ? AI Budget fonctionne dans le navigateur : ouvrez-le dans Safari, puis Partager → « Sur l’écran d’accueil ».", "Ouvrir"),
    "ru": ("У вас iPhone? AI Budget работает в браузере: откройте его в Safari и нажмите «Поделиться» → «На экран „Домой“».", "Открыть"),
    "ua": ("Маєте iPhone? AI Budget працює в браузері: відкрийте його в Safari й натисніть «Поділитися» → «На початковий екран».", "Відкрити"),
    "be": ("Маеце iPhone? AI Budget працуе ў браўзеры: адкрыйце яго ў Safari і націсніце «Падзяліцца» → «На экран „Дадому“».", "Адкрыць"),
    "nl": ("Op een iPhone? AI Budget werkt in je browser: open het in Safari en tik op Deel → ‘Zet op beginscherm’.", "Openen"),
    "pt": ("Tem um iPhone? O AI Budget funciona no navegador: abra-o no Safari e toque em Partilhar → «Adicionar ao ecrã principal».", "Abrir"),
    "br": ("Tem iPhone? O AI Budget funciona no navegador: abra no Safari e toque em Compartilhar → “Adicionar à Tela de Início”.", "Abrir"),
}
IOS_HTML = ('<script>(function(){'
            'var ua=navigator.userAgent||"",ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);'
            'if(!ios||navigator.standalone===true)return;'
            'var T=' + json.dumps({k: list(v) for k, v in IOS_TEXT.items()}, ensure_ascii=False) + ';'
            'var hl=document.documentElement.lang||"en",lg=hl.slice(0,2);if(lg==="uk")lg="ua";if(hl==="pt-BR")lg="br";'
            'var t=T[lg]||T.en;'
            'var APP="' + APP + '",PLAY="' + PLAY + '",dest=APP+"/?src=landing&loc=ios&lang="+(lg==="pt"||lg==="br"?hl:lg);'
            'function fix(){var as=document.querySelectorAll("a[href]");for(var i=0;i<as.length;i++){'
            # a Play BUTTON is hidden (the "Open the app" button already sits beside it); an inline/footer Play
            # link keeps its place but points at the web app and says so
            'if((as[i].getAttribute("href")||"").indexOf(PLAY)!==0)continue;'
            'if(as[i].classList.contains("btn")){as[i].style.display="none";continue;}'
            'as[i].setAttribute("href",dest);as[i].textContent="app.ai-budget.pl";}}'
            'function bar(){try{if(localStorage.getItem("ios-bar-off"))return;}catch(e){}'
            'var d=document.createElement("div");d.setAttribute("role","note");'
            'd.style.cssText="position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#1F1A16;color:#FFF4E6;'
            'border:2px solid #E37F2B;border-radius:16px;padding:14px 44px 14px 16px;font:15px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)";'
            'var p=document.createElement("div");p.textContent=t[0];d.appendChild(p);'
            'var a=document.createElement("a");a.href=dest;a.textContent=t[1]+" →";'
            'a.style.cssText="display:inline-block;margin-top:8px;color:#E37F2B;font-weight:700;text-decoration:none";d.appendChild(a);'
            'var x=document.createElement("button");x.setAttribute("aria-label","×");x.textContent="×";'
            'x.style.cssText="position:absolute;top:6px;right:8px;background:none;border:0;color:#FFF4E6;font-size:24px;line-height:1;padding:6px;cursor:pointer";'
            'x.onclick=function(){d.remove();try{localStorage.setItem("ios-bar-off","1");}catch(e){}};d.appendChild(x);'
            'document.body.appendChild(d);}'
            'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){fix();bar();});else{fix();bar();}'
            '})();</script>')

def consent_html(lang):
    txt, ok, no = CONSENT.get(lang, CONSENT["en"])
    txt_html = (html.escape(txt) + f' <a href="{cookies_url(lang)}" style="color:#F58320;text-decoration:underline">'
                f'{html.escape(MORE.get(lang, MORE["en"]))}</a>')
    return (_CONSENT_TPL.replace("__TXT__", txt_html).replace("__OK__", html.escape(ok))
            .replace("__NO__", html.escape(no)).replace("__GA__", GA_ID)) + track_html()

def footer_html(lang):
    t = C[lang]
    blog = bb.blog_url(lang)
    pl, tl, cl = LEGAL_LABELS[lang]
    return (f'<footer><div class="wrap"><div class="f-links">'
            f'<a href="{blog}">{t["nav_blog"]}</a>'
            f'<a href="{pricing_url(lang)}">{PRICING_LABELS[lang]}</a>'
            f'<a href="/help/{lang}/">{HELP_LABELS[lang]}</a>'
            f'<a href="{about_url(lang)}">{ABOUT_LABELS[lang]}</a>'
            + (f'<a href="{about_url(lang)}#impressum">Impressum</a>' if lang == "de" else '') +
            f'<a href="{dev_url(lang)}">{DEV_LABELS[lang]}</a>'
            f'<a href="{priv_url(lang)}">{pl}</a><a href="{terms_url(lang)}">{tl}</a>'
            f'<a href="{cookies_url(lang)}">{cl}</a>'
            f'<a href="{app_url("footer", lang)}">{t["nav_login"]}</a><a href="{play_url("footer", lang)}">Google Play</a>'
            f'<a href="/llms.txt">llms.txt</a></div>'
            f'<div class="f-badge">{STARTUP_FAME_BADGE}{PEERPUSH_BADGE}{BEST_AI_BRANDS_BADGE}{FIRSTO_BADGE}{LIFTO_BADGE}</div>'
            f'<div class="f-badge">{FAZIER_BADGE}{LAUNCHSTAG_BADGE}{UNEED_BADGE}{TOOLS_CAFE_BADGE}{SELL_WITH_BOOST_BADGE}{ALPHASHOT_BADGE}</div>'
            f'<div class="f-co"><a href="{COMPANY_URL}" target="_blank" rel="noopener">'
            f'<img src="{BASE}/assets/mi_code_logo.svg" alt="{COMPANY}" width="30" height="30"></a>'
            f'<span>&copy; {YEAR} AI Budget Assistant &mdash; '
            f'<a href="{COMPANY_URL}" target="_blank" rel="noopener" style="color:inherit">{COMPANY}</a>. '
            f'{html.escape(t["rights"])}</span></div></div></footer>')

def cookies_page(lang):
    L = lang if lang in COOKIES else "en"
    title, meta, h1, body = COOKIES[L]
    body = body.replace("__PRIV__", priv_url(lang)).replace("__TERMS__", terms_url(lang)).replace("__MAIL__", SUPPORT_EMAIL)
    url = SITE + cookies_url(lang)
    alts = [("pl", f"{SITE}/cookies/"), ("en", f"{SITE}/en/cookies/"), ("x-default", f"{SITE}/en/cookies/")]
    alt_tags = "".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alts)
    return (f'<!DOCTYPE html><html lang="{bcp47(lang)}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{html.escape(title)}</title><meta name="description" content="{html.escape(meta)}">'
            f'<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{alt_tags}{bb.ICON_LINKS}'
            f'<style>{CSS}</style></head><body>'
            f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
            f'<nav class="nav"><a href="{cookies_url(lang)}">{LEGAL_LABELS[lang][2]}</a>'
            f'<a class="btn p" href="{app_url("nav", lang)}">{C[lang]["nav_login"]}</a></nav></div></header>'
            f'<main class="wrap legal"><h1>{html.escape(h1)}</h1>{body}</main>'
            + footer_html(lang) + consent_html(lang) + '</body></html>')

def about_page(lang):
    L = lang if lang in ABOUT else "en"
    title, meta, h1, body = ABOUT[L]
    url = SITE + about_url(lang)
    alts = [(l, SITE + about_url(l)) for l in LANG_NAMES if l in ABOUT] + [("x-default", SITE + about_url("en"))]
    alt_tags = "".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alts)
    # The blog's articles name this page as their author's home (#author): the Person node is
    # described here once, under the same @id every article references.
    author_html = (f'<h2 id="author">{bb.AUTHOR_LABEL[lang]}: {html.escape(bb.AUTHOR["name"])}</h2>'
                   f'<p>{html.escape(bb.AUTHOR_BIO.get(lang, bb.AUTHOR_BIO["en"]))}</p>')
    ld = {"@context": "https://schema.org", "@graph": [
        bb.org_node(), bb.author_node(lang),
        {"@type": "AboutPage", "@id": url, "url": url, "name": title, "inLanguage": bcp47(lang),
         "about": {"@id": f"{SITE}/#app"}, "publisher": {"@id": f"{SITE}/#organization"}}]}
    return (f'<!DOCTYPE html><html lang="{bcp47(lang)}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{html.escape(title)}</title><meta name="description" content="{html.escape(meta)}">'
            f'<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{alt_tags}{bb.ICON_LINKS}'
            f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'
            f'<style>{CSS}</style></head><body>'
            f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
            f'<nav class="nav"><a href="{about_url(lang)}">{ABOUT_LABELS[lang]}</a>'
            f'<a class="btn p" href="{app_url("nav", lang)}">{C[lang]["nav_login"]}</a></nav></div></header>'
            f'<main class="wrap legal"><h1>{html.escape(h1)}</h1>{body}{author_html}</main>'
            + footer_html(lang) + consent_html(lang) + '</body></html>')

# "API for developers" page (ABA-710): the public REST API with OAuth 2.0 ("Connect AI Budget").
# Facts only, checked against docs/wiki/features/public-api.md -- the scopes, the X-Account-Id
# addressing, the encryption-tier rules and the per-connection/per-app rate limits. Do not add a
# number, a customer or a resource the API does not serve (incomes/budgets/goals are not in it).
dev_url = bb.dev_url
DEV_LABELS = bb.DEV_LABELS
API_DOCS = "https://api.ai-budget.pl/public/docs"
API_OPENAPI = f"{API_DOCS}/en/openapi.json"
API_REGISTER = f"{APP}/settings/developers"  # apps/mobile/app/settings/developers.tsx
API_DOCS_LANGS = (("en", "English"), ("pl", "Polski"), ("ru", "Русский"))  # the docs exist in these three
API_BLOG = {"pl": "https://mi-code.pl/blog/ai-budget-public-api-oauth-ai-accounting/",
            "en": "https://mi-code.pl/en/blog/ai-budget-public-api-oauth-ai-accounting/",
            "ru": "https://mi-code.pl/ru/blog/ai-budget-public-api-oauth-ai-accounting/"}

def api_docs_url(lang):
    return f"{API_DOCS}/{lang if lang in ('pl', 'ru') else 'en'}"

def api_blog_url(lang):
    return API_BLOG.get(lang, API_BLOG["en"])

# The request sequence, language-neutral (it is code). Mirrors the guide's own examples
# (apps/api/src/modules/public-api/docs/guide.en.md).
API_SNIPPET = html.escape(
    "# 1. Send the user to the consent page (PKCE S256)\n"
    "https://app.ai-budget.pl/authorize?response_type=code&client_id=aba_ci_...\n"
    "  &redirect_uri=https%3A%2F%2Fexample.com%2Fcallback\n"
    "  &scope=expenses%3Aread+categories%3Aread&state=...\n"
    "  &code_challenge=...&code_challenge_method=S256\n\n"
    "# 2. Exchange the code for tokens\n"
    "curl -X POST https://api.ai-budget.pl/oauth/token \\\n"
    "  -u \"$CLIENT_ID:$CLIENT_SECRET\" \\\n"
    "  -d grant_type=authorization_code -d code=\"$CODE\" \\\n"
    "  -d redirect_uri=https://example.com/callback -d code_verifier=\"$CODE_VERIFIER\"\n\n"
    "# 3. Call the API for one of the connected accounts\n"
    "curl https://api.ai-budget.pl/public/v1/accounts -H \"Authorization: Bearer $ACCESS_TOKEN\"\n"
    "curl https://api.ai-budget.pl/public/v1/expenses -H \"Authorization: Bearer $ACCESS_TOKEN\" \\\n"
    "  -H \"X-Account-Id: $ACCOUNT_ID\"", quote=False)

# Per language. The settings paths use the app's own screen titles (apps/mobile/src/i18n/locales:
# the `settings` label, then `developers.title` / `connectedApps.title`), so the page names the
# screens exactly as the app shows them.
DEVELOPERS = {
 "pl": {
  "title": "API dla deweloperów - AI Budget Assistant",
  "meta": "Publiczne REST API AI Budget z OAuth 2.0 i PKCE: wydatki, paragony, kategorie i kilka kont w jednym połączeniu. Bezpłatne, bez weryfikacji aplikacji.",
  "h1": "API AI Budget dla deweloperów",
  "lead": "AI Budget ma publiczne REST API z autoryzacją OAuth 2.0 – „Połącz z AI Budget”. Za zgodą użytkownika Twoja aplikacja może czytać i zapisywać jego wydatki, pobierać paragony i kategorie. Użytkownik sam wybiera, co udostępnia, i w każdej chwili może cofnąć dostęp.",
  "btn_docs": "Dokumentacja API", "btn_register": "Zarejestruj aplikację", "btn_blog": "Jak to zbudowaliśmy",
  "h_can": "Co API potrafi już dziś",
  "can": [
   "Czytać, dodawać, zmieniać i usuwać wydatki (<code>/public/v1/expenses</code>).",
   "Synchronizować zmiany przez kanał zmian <code>/public/v1/expenses/changes</code>: odpytujesz go co jakiś czas i dostajesz nowe, zmienione i usunięte wydatki – usunięcia przychodzą jako wpisy <code>delete</code> (tombstone).",
   "Pobierać zdjęcia paragonów dołączonych do wydatków.",
   "Czytać kategorie wydatków konta.",
   "Obsłużyć kilka kont w jednym połączeniu: użytkownik zaznacza konta, które udostępnia (osobiste, firmowe, rodzinne…), a każde zapytanie wskazuje konto w nagłówku <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> zwraca udostępnione konta wraz z ich typem.",
   "Czytać i dodawać przychody (<code>/public/v1/incomes</code>) – razem z kanałem zmian; przychody z przelewów między kontami są tylko do odczytu.",
   "Czytać budżety z postępem bieżącego okresu oraz tworzyć, zmieniać i usuwać je (<code>/public/v1/budgets</code>).",
   "Pobierać sumy do analiz (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>) przeliczone na walutę wyświetlania użytkownika.",
   "Uprawnienia (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Na razie API obejmuje wydatki, paragony, kategorie, przychody, budżety i sumy do analiz. Cele i dalsze zasoby mogą dojść później.",
  "h_free": "Bezpłatnie i bez weryfikacji",
  "free": "Dostęp do API jest bezpłatny. Każdy deweloper sam rejestruje aplikację w AI Budget (<strong>Ustawienia → Dla deweloperów</strong>) – bez ręcznej weryfikacji i bez czekania. Limity zapytań są liczone osobno dla każdego połączenia i dla każdej aplikacji.",
  "h_priv": "Prywatność użytkownika",
  "priv": "To użytkownik decyduje, które konta udostępnia, i w każdej chwili może odłączyć aplikację w <strong>Ustawienia → Połączone aplikacje</strong> (<a href=\"__HELP__\">jak to działa</a>). Konta z szyfrowaniem end-to-end pozostają chronione: konto z szyfrowaniem tekstu można połączyć tylko do odczytu, a konta z pełnym szyfrowaniem nie da się połączyć.",
  "h_start": "Start w 3 krokach",
  "steps": [
   "<strong>Zarejestruj aplikację</strong> w <strong>Ustawienia → Dla deweloperów</strong>: podaj nazwę i adres przekierowania (redirect URI), a otrzymasz <code>client_id</code> i <code>client_secret</code>.",
   "<strong>Przekieruj użytkownika</strong> na adres autoryzacji <code>https://app.ai-budget.pl/authorize</code> z PKCE. Użytkownik loguje się, zaznacza konta i zatwierdza uprawnienia.",
   "<strong>Wymień kod</strong> na token w <code>POST /oauth/token</code> i wywołuj <code>https://api.ai-budget.pl/public/v1</code> z nagłówkiem <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Pierwsza integracja: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> łączy przez API konto firmowe i konto prywatne użytkownika i trzyma je ściśle osobno.",
  "h_docs": "Dokumentacja",
  "docs": "Opis wszystkich endpointów (Swagger) z przewodnikiem krok po kroku:",
  "openapi": "Schemat OpenAPI (JSON)",
 },
 "en": {
  "title": "API for developers - AI Budget Assistant",
  "meta": "The AI Budget public REST API with OAuth 2.0 and PKCE: expenses, receipts, categories and several accounts in one connection. Free, no app review.",
  "h1": "AI Budget API for developers",
  "lead": "AI Budget has a public REST API with OAuth 2.0 authorization – “Connect AI Budget”. With the user’s consent your app can read and write their expenses and download receipts and categories. The user chooses what to share and can revoke access at any time.",
  "btn_docs": "API reference", "btn_register": "Register an app", "btn_blog": "How we built it",
  "h_can": "What the API can do today",
  "can": [
   "Read, create, update and delete expenses (<code>/public/v1/expenses</code>).",
   "Sync through the changes feed <code>/public/v1/expenses/changes</code>: poll it and get new, changed and deleted expenses – deletions arrive as <code>delete</code> entries (tombstones).",
   "Download the receipt images attached to expenses.",
   "Read the account’s expense categories.",
   "Cover several accounts with one connection: the user ticks the accounts to share (personal, business, family…) and each request names its account in the <code>X-Account-Id</code> header. <code>GET /public/v1/accounts</code> lists the shared accounts with their type.",
   "Read, add, change and delete incomes (<code>/public/v1/incomes</code>), with their own changes feed; incomes created by a transfer between accounts are read-only.",
   "Read budgets with the progress of the current period, and create, change and delete them (<code>/public/v1/budgets</code>).",
   "Read analytics totals (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>) converted into the user's display currency.",
   "Scopes: <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Today the API covers expenses, receipts, categories, incomes, budgets and analytics totals. Goals and further resources may come later.",
  "h_free": "Free, no review",
  "free": "API access is free. Any developer registers an app in AI Budget themselves (<strong>Settings → Developers</strong>) – no manual review, no waiting. Rate limits apply per connection and per app.",
  "h_priv": "The user’s privacy",
  "priv": "The user decides which accounts to share and can disconnect your app at any time in <strong>Settings → Connected apps</strong> (<a href=\"__HELP__\">how it works</a>). End-to-end encrypted accounts stay protected: an account with text encryption can be connected read-only, and a fully encrypted account cannot be connected.",
  "h_start": "Get started in 3 steps",
  "steps": [
   "<strong>Register an app</strong> in <strong>Settings → Developers</strong>: give it a name and a redirect URI, and you get a <code>client_id</code> and <code>client_secret</code>.",
   "<strong>Send the user</strong> to the authorize URL <code>https://app.ai-budget.pl/authorize</code> with PKCE. The user signs in, ticks the accounts and approves the scopes.",
   "<strong>Exchange the code</strong> for a token at <code>POST /oauth/token</code> and call <code>https://api.ai-budget.pl/public/v1</code> with an <code>Authorization: Bearer …</code> header.",
  ],
  "h_example": "First integration: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> connects a user’s company and private accounts through the API and keeps them strictly apart.",
  "h_docs": "Documentation",
  "docs": "Every endpoint (Swagger) with a step-by-step guide:",
  "openapi": "OpenAPI schema (JSON)",
 },
 "de": {
  "title": "API für Entwickler - AI Budget Assistant",
  "meta": "Öffentliche REST-API von AI Budget mit OAuth 2.0 und PKCE: Ausgaben, Kassenbons, Kategorien und mehrere Konten pro Verbindung. Kostenlos, ohne App-Prüfung.",
  "h1": "AI Budget API für Entwickler",
  "lead": "AI Budget hat eine öffentliche REST-API mit OAuth-2.0-Autorisierung – „Mit AI Budget verbinden“. Mit Zustimmung der Nutzer kann Ihre App deren Ausgaben lesen und schreiben sowie Kassenbons und Kategorien abrufen. Die Nutzer entscheiden selbst, was sie teilen, und können den Zugriff jederzeit widerrufen.",
  "btn_docs": "API-Referenz", "btn_register": "App registrieren", "btn_blog": "Wie wir es gebaut haben",
  "h_can": "Was die API heute kann",
  "can": [
   "Ausgaben lesen, anlegen, ändern und löschen (<code>/public/v1/expenses</code>).",
   "Über den Änderungs-Feed <code>/public/v1/expenses/changes</code> synchronisieren: regelmäßig abfragen und neue, geänderte und gelöschte Ausgaben erhalten – Löschungen kommen als <code>delete</code>-Einträge (Tombstones).",
   "Die Kassenbon-Bilder herunterladen, die an Ausgaben hängen.",
   "Die Ausgabenkategorien des Kontos lesen.",
   "Mehrere Konten in einer Verbindung: Die Nutzer wählen die geteilten Konten (privat, geschäftlich, Familie …), und jede Anfrage nennt ihr Konto im Header <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> listet die geteilten Konten mit ihrem Typ.",
   "Einnahmen lesen, hinzufügen, ändern und löschen (<code>/public/v1/incomes</code>), mit eigenem Änderungs-Feed; Einnahmen aus Überweisungen zwischen Konten sind schreibgeschützt.",
   "Budgets mit dem Fortschritt des aktuellen Zeitraums lesen sowie anlegen, ändern und löschen (<code>/public/v1/budgets</code>).",
   "Summen für Auswertungen lesen (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>), umgerechnet in die Anzeigewährung des Nutzers.",
   "Berechtigungen (Scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Derzeit umfasst die API Ausgaben, Kassenbons, Kategorien, Einnahmen, Budgets und Auswertungssummen. Ziele und weitere Ressourcen können später dazukommen.",
  "h_free": "Kostenlos und ohne Prüfung",
  "free": "Der API-Zugang ist kostenlos. Entwickler registrieren ihre App selbst in AI Budget (<strong>Einstellungen → Entwickler</strong>) – ohne manuelle Prüfung, ohne Wartezeit. Ratenlimits gelten pro Verbindung und pro App.",
  "h_priv": "Privatsphäre der Nutzer",
  "priv": "Die Nutzer entscheiden, welche Konten sie teilen, und können Ihre App jederzeit unter <strong>Einstellungen → Verbundene Apps</strong> trennen (<a href=\"__HELP__\">so funktioniert es</a>). Ende-zu-Ende-verschlüsselte Konten bleiben geschützt: Ein Konto mit Textverschlüsselung lässt sich nur lesend verbinden, ein vollständig verschlüsseltes Konto gar nicht.",
  "h_start": "In 3 Schritten starten",
  "steps": [
   "<strong>App registrieren</strong> unter <strong>Einstellungen → Entwickler</strong>: Namen und Redirect-URI angeben, und Sie erhalten <code>client_id</code> und <code>client_secret</code>.",
   "<strong>Nutzer weiterleiten</strong> zur Autorisierungs-URL <code>https://app.ai-budget.pl/authorize</code> mit PKCE. Dort melden sie sich an, wählen die Konten und bestätigen die Berechtigungen.",
   "<strong>Code eintauschen</strong> gegen ein Token unter <code>POST /oauth/token</code> und <code>https://api.ai-budget.pl/public/v1</code> mit dem Header <code>Authorization: Bearer …</code> aufrufen.",
  ],
  "h_example": "Erste Integration: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> verbindet über die API das Geschäfts- und das Privatkonto eines Nutzers und hält beide strikt getrennt.",
  "h_docs": "Dokumentation",
  "docs": "Alle Endpunkte (Swagger) mit einer Schritt-für-Schritt-Anleitung:",
  "openapi": "OpenAPI-Schema (JSON)",
 },
 "es": {
  "title": "API para desarrolladores - AI Budget Assistant",
  "meta": "La API REST pública de AI Budget con OAuth 2.0 y PKCE: gastos, tickets, categorías y varias cuentas en una sola conexión. Gratis y sin revisión de apps.",
  "h1": "API de AI Budget para desarrolladores",
  "lead": "AI Budget tiene una API REST pública con autorización OAuth 2.0: «Conectar con AI Budget». Con el consentimiento del usuario, tu app puede leer y escribir sus gastos y descargar tickets y categorías. El usuario elige qué comparte y puede retirar el acceso cuando quiera.",
  "btn_docs": "Referencia de la API", "btn_register": "Registrar una app", "btn_blog": "Cómo lo construimos",
  "h_can": "Qué puede hacer la API hoy",
  "can": [
   "Leer, crear, modificar y eliminar gastos (<code>/public/v1/expenses</code>).",
   "Sincronizar con el feed de cambios <code>/public/v1/expenses/changes</code>: lo consultas periódicamente y recibes los gastos nuevos, modificados y eliminados; las eliminaciones llegan como entradas <code>delete</code> (tombstones).",
   "Descargar las imágenes de los tickets adjuntos a los gastos.",
   "Leer las categorías de gastos de la cuenta.",
   "Cubrir varias cuentas con una conexión: el usuario marca las cuentas que comparte (personal, empresa, familia…) y cada petición indica su cuenta en la cabecera <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> lista las cuentas compartidas con su tipo.",
   "Leer, añadir, modificar y eliminar ingresos (<code>/public/v1/incomes</code>), con su propio feed de cambios; los ingresos creados por una transferencia entre cuentas son de solo lectura.",
   "Leer presupuestos con el avance del periodo actual, y crearlos, modificarlos y eliminarlos (<code>/public/v1/budgets</code>).",
   "Leer totales para análisis (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>) convertidos a la moneda de visualización del usuario.",
   "Permisos (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Por ahora la API cubre gastos, tickets, categorías, ingresos, presupuestos y totales de análisis. Las metas y otros recursos podrían llegar más adelante.",
  "h_free": "Gratis y sin revisión",
  "free": "El acceso a la API es gratuito. Cualquier desarrollador registra su app en AI Budget por su cuenta (<strong>Ajustes → Desarrolladores</strong>), sin revisión manual ni esperas. Los límites de peticiones se aplican por conexión y por app.",
  "h_priv": "La privacidad del usuario",
  "priv": "El usuario decide qué cuentas comparte y puede desconectar tu app en cualquier momento en <strong>Ajustes → Aplicaciones conectadas</strong> (<a href=\"__HELP__\">cómo funciona</a>). Las cuentas con cifrado de extremo a extremo siguen protegidas: una cuenta con cifrado de texto solo se puede conectar en modo lectura y una cuenta con cifrado completo no se puede conectar.",
  "h_start": "Empieza en 3 pasos",
  "steps": [
   "<strong>Registra una app</strong> en <strong>Ajustes → Desarrolladores</strong>: indica un nombre y una URI de redirección y obtendrás <code>client_id</code> y <code>client_secret</code>.",
   "<strong>Envía al usuario</strong> a la URL de autorización <code>https://app.ai-budget.pl/authorize</code> con PKCE. El usuario inicia sesión, marca las cuentas y aprueba los permisos.",
   "<strong>Canjea el código</strong> por un token en <code>POST /oauth/token</code> y llama a <code>https://api.ai-budget.pl/public/v1</code> con la cabecera <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Primera integración: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> conecta mediante la API la cuenta de empresa y la cuenta personal del usuario y las mantiene estrictamente separadas.",
  "h_docs": "Documentación",
  "docs": "Todos los endpoints (Swagger) con una guía paso a paso:",
  "openapi": "Esquema OpenAPI (JSON)",
 },
 "fr": {
  "title": "API pour développeurs - AI Budget Assistant",
  "meta": "API REST publique d’AI Budget avec OAuth 2.0 et PKCE : dépenses, tickets, catégories et plusieurs comptes par connexion. Gratuite, sans validation.",
  "h1": "L’API AI Budget pour les développeurs",
  "lead": "AI Budget propose une API REST publique avec autorisation OAuth 2.0 : « Se connecter avec AI Budget ». Avec l’accord de l’utilisateur, votre application peut lire et écrire ses dépenses et récupérer ses tickets et catégories. L’utilisateur choisit ce qu’il partage et peut retirer l’accès à tout moment.",
  "btn_docs": "Référence de l’API", "btn_register": "Inscrire une application", "btn_blog": "Comment nous l’avons construite",
  "h_can": "Ce que l’API sait faire aujourd’hui",
  "can": [
   "Lire, créer, modifier et supprimer des dépenses (<code>/public/v1/expenses</code>).",
   "Synchroniser via le flux de modifications <code>/public/v1/expenses/changes</code> : interrogé régulièrement, il renvoie les dépenses nouvelles, modifiées et supprimées ; les suppressions arrivent sous forme d’entrées <code>delete</code> (tombstones).",
   "Télécharger les images des tickets joints aux dépenses.",
   "Lire les catégories de dépenses du compte.",
   "Couvrir plusieurs comptes avec une seule connexion : l’utilisateur coche les comptes partagés (personnel, professionnel, famille…) et chaque requête indique son compte dans l’en-tête <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> liste les comptes partagés avec leur type.",
   "Lire, ajouter, modifier et supprimer des revenus (<code>/public/v1/incomes</code>), avec leur propre flux de modifications ; les revenus créés par un virement entre comptes sont en lecture seule.",
   "Lire les budgets avec l’avancement de la période en cours, et les créer, modifier et supprimer (<code>/public/v1/budgets</code>).",
   "Lire des totaux pour l’analyse (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>) convertis dans la devise d’affichage de l’utilisateur.",
   "Autorisations (scopes) : <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Pour l’instant, l’API couvre les dépenses, les tickets, les catégories, les revenus, les budgets et les totaux d’analyse. Les objectifs et d’autres ressources pourraient suivre.",
  "h_free": "Gratuite et sans validation",
  "free": "L’accès à l’API est gratuit. Chaque développeur inscrit lui-même son application dans AI Budget (<strong>Paramètres → Développeurs</strong>), sans validation manuelle ni attente. Les limites de requêtes s’appliquent par connexion et par application.",
  "h_priv": "La vie privée de l’utilisateur",
  "priv": "L’utilisateur décide quels comptes il partage et peut déconnecter votre application à tout moment dans <strong>Paramètres → Applications connectées</strong> (<a href=\"__HELP__\">comment ça marche</a>). Les comptes chiffrés de bout en bout restent protégés : un compte avec chiffrement du texte ne se connecte qu’en lecture seule, et un compte entièrement chiffré ne peut pas être connecté.",
  "h_start": "Démarrer en 3 étapes",
  "steps": [
   "<strong>Inscrivez une application</strong> dans <strong>Paramètres → Développeurs</strong> : donnez-lui un nom et une URI de redirection, vous obtenez un <code>client_id</code> et un <code>client_secret</code>.",
   "<strong>Envoyez l’utilisateur</strong> vers l’URL d’autorisation <code>https://app.ai-budget.pl/authorize</code> avec PKCE. Il se connecte, coche les comptes et approuve les autorisations.",
   "<strong>Échangez le code</strong> contre un jeton sur <code>POST /oauth/token</code> et appelez <code>https://api.ai-budget.pl/public/v1</code> avec l’en-tête <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Première intégration : eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> connecte via l’API le compte professionnel et le compte personnel d’un utilisateur et les garde strictement séparés.",
  "h_docs": "Documentation",
  "docs": "Tous les endpoints (Swagger) avec un guide pas à pas :",
  "openapi": "Schéma OpenAPI (JSON)",
 },
 "ru": {
  "title": "API для разработчиков - AI Budget Assistant",
  "meta": "Публичное REST API AI Budget с OAuth 2.0 и PKCE: расходы, чеки, категории и несколько счетов в одном подключении. Бесплатно, без проверки приложений.",
  "h1": "API AI Budget для разработчиков",
  "lead": "У AI Budget есть публичное REST API с авторизацией OAuth 2.0 – «Подключить AI Budget». С согласия пользователя ваше приложение может читать и записывать его расходы, скачивать чеки и категории. Пользователь сам выбирает, чем делиться, и может отозвать доступ в любой момент.",
  "btn_docs": "Документация API", "btn_register": "Зарегистрировать приложение", "btn_blog": "Как мы это сделали",
  "h_can": "Что API умеет уже сейчас",
  "can": [
   "Читать, создавать, изменять и удалять расходы (<code>/public/v1/expenses</code>).",
   "Синхронизироваться через ленту изменений <code>/public/v1/expenses/changes</code>: вы периодически опрашиваете её и получаете новые, изменённые и удалённые расходы – удаления приходят записями <code>delete</code> (tombstone).",
   "Скачивать фото чеков, прикреплённых к расходам.",
   "Читать категории расходов счёта.",
   "Работать с несколькими счетами в одном подключении: пользователь отмечает счета, которыми делится (личный, бизнес, семейный…), а каждый запрос указывает счёт в заголовке <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> возвращает подключённые счета с их типом.",
   "Читать, добавлять, изменять и удалять доходы (<code>/public/v1/incomes</code>) — со своей лентой изменений; доходы, созданные переводом между счетами, доступны только для чтения.",
   "Читать бюджеты с прогрессом текущего периода, а также создавать, изменять и удалять их (<code>/public/v1/budgets</code>).",
   "Читать итоги для аналитики (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>), пересчитанные в валюту отображения пользователя.",
   "Права доступа (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Пока API охватывает расходы, чеки, категории, доходы, бюджеты и итоги для аналитики. Цели и другие ресурсы могут появиться позже.",
  "h_free": "Бесплатно и без проверки",
  "free": "Доступ к API бесплатный. Любой разработчик сам регистрирует приложение в AI Budget (<strong>Настройки → Разработчикам</strong>) – без ручной проверки и ожидания. Лимиты запросов считаются отдельно для каждого подключения и для каждого приложения.",
  "h_priv": "Приватность пользователя",
  "priv": "Пользователь сам решает, какими счетами делиться, и в любой момент может отключить приложение в <strong>Настройки → Подключённые приложения</strong> (<a href=\"__HELP__\">как это работает</a>). Счета со сквозным шифрованием остаются защищены: счёт с шифрованием текста подключается только для чтения, а полностью зашифрованный счёт подключить нельзя.",
  "h_start": "Старт за 3 шага",
  "steps": [
   "<strong>Зарегистрируйте приложение</strong> в <strong>Настройки → Разработчикам</strong>: укажите название и адрес перенаправления (redirect URI) – вы получите <code>client_id</code> и <code>client_secret</code>.",
   "<strong>Отправьте пользователя</strong> на адрес авторизации <code>https://app.ai-budget.pl/authorize</code> с PKCE. Пользователь входит, отмечает счета и подтверждает права.",
   "<strong>Обменяйте код</strong> на токен в <code>POST /oauth/token</code> и вызывайте <code>https://api.ai-budget.pl/public/v1</code> с заголовком <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Первая интеграция: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> подключает через API бизнес-счёт и личный счёт пользователя и строго держит их раздельно.",
  "h_docs": "Документация",
  "docs": "Описание всех эндпоинтов (Swagger) и пошаговое руководство:",
  "openapi": "Схема OpenAPI (JSON)",
 },
 "ua": {
  "title": "API для розробників - AI Budget Assistant",
  "meta": "Публічне REST API AI Budget з OAuth 2.0 і PKCE: витрати, чеки, категорії та кілька рахунків в одному підключенні. Безкоштовно, без перевірки застосунків.",
  "h1": "API AI Budget для розробників",
  "lead": "AI Budget має публічне REST API з авторизацією OAuth 2.0 – «Підключити AI Budget». За згодою користувача ваш застосунок може читати й записувати його витрати, завантажувати чеки та категорії. Користувач сам обирає, чим ділитися, і може будь-коли відкликати доступ.",
  "btn_docs": "Документація API", "btn_register": "Зареєструвати застосунок", "btn_blog": "Як ми це зробили",
  "h_can": "Що API вміє вже зараз",
  "can": [
   "Читати, створювати, змінювати й видаляти витрати (<code>/public/v1/expenses</code>).",
   "Синхронізуватися через стрічку змін <code>/public/v1/expenses/changes</code>: ви періодично опитуєте її й отримуєте нові, змінені та видалені витрати – видалення надходять записами <code>delete</code> (tombstone).",
   "Завантажувати фото чеків, прикріплених до витрат.",
   "Читати категорії витрат рахунку.",
   "Працювати з кількома рахунками в одному підключенні: користувач позначає рахунки, якими ділиться (особистий, бізнес, сімейний…), а кожен запит вказує рахунок у заголовку <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> повертає підключені рахунки з їхнім типом.",
   "Читати, додавати, змінювати й видаляти доходи (<code>/public/v1/incomes</code>) — з власною стрічкою змін; доходи, створені переказом між рахунками, доступні лише для читання.",
   "Читати бюджети з прогресом поточного періоду, а також створювати, змінювати й видаляти їх (<code>/public/v1/budgets</code>).",
   "Читати підсумки для аналітики (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>), перераховані у валюту відображення користувача.",
   "Права доступу (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Поки що API охоплює витрати, чеки, категорії, доходи, бюджети та підсумки для аналітики. Цілі й інші ресурси можуть з’явитися пізніше.",
  "h_free": "Безкоштовно й без перевірки",
  "free": "Доступ до API безкоштовний. Будь-який розробник сам реєструє застосунок в AI Budget (<strong>Налаштування → Розробникам</strong>) – без ручної перевірки й очікування. Ліміти запитів рахуються окремо для кожного підключення та для кожного застосунку.",
  "h_priv": "Приватність користувача",
  "priv": "Користувач сам вирішує, якими рахунками ділитися, і будь-коли може відключити застосунок у <strong>Налаштування → Підключені застосунки</strong> (<a href=\"__HELP__\">як це працює</a>). Рахунки з наскрізним шифруванням залишаються захищеними: рахунок із шифруванням тексту підключається лише для читання, а повністю зашифрований рахунок підключити не можна.",
  "h_start": "Старт за 3 кроки",
  "steps": [
   "<strong>Зареєструйте застосунок</strong> у <strong>Налаштування → Розробникам</strong>: вкажіть назву й адресу перенаправлення (redirect URI) – ви отримаєте <code>client_id</code> і <code>client_secret</code>.",
   "<strong>Надішліть користувача</strong> на адресу авторизації <code>https://app.ai-budget.pl/authorize</code> з PKCE. Користувач входить, позначає рахунки й підтверджує права.",
   "<strong>Обміняйте код</strong> на токен у <code>POST /oauth/token</code> і викликайте <code>https://api.ai-budget.pl/public/v1</code> із заголовком <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Перша інтеграція: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> підключає через API бізнес-рахунок і особистий рахунок користувача та суворо тримає їх окремо.",
  "h_docs": "Документація",
  "docs": "Опис усіх ендпоінтів (Swagger) і покрокова інструкція:",
  "openapi": "Схема OpenAPI (JSON)",
 },
 "be": {
  "title": "API для распрацоўшчыкаў - AI Budget Assistant",
  "meta": "Публічнае REST API AI Budget з OAuth 2.0 і PKCE: выдаткі, чэкі, катэгорыі і некалькі рахункаў у адным падключэнні. Бясплатна, без праверкі праграм.",
  "h1": "API AI Budget для распрацоўшчыкаў",
  "lead": "У AI Budget ёсць публічнае REST API з аўтарызацыяй OAuth 2.0 – «Падключыць AI Budget». Са згоды карыстальніка ваша праграма можа чытаць і запісваць яго выдаткі, спампоўваць чэкі і катэгорыі. Карыстальнік сам выбірае, чым дзяліцца, і можа ў любы момант адклікаць доступ.",
  "btn_docs": "Дакументацыя API", "btn_register": "Зарэгістраваць праграму", "btn_blog": "Як мы гэта зрабілі",
  "h_can": "Што API ўмее ўжо цяпер",
  "can": [
   "Чытаць, ствараць, змяняць і выдаляць выдаткі (<code>/public/v1/expenses</code>).",
   "Сінхранізавацца праз стужку змяненняў <code>/public/v1/expenses/changes</code>: вы перыядычна апытваеце яе і атрымліваеце новыя, змененыя і выдаленыя выдаткі – выдаленні прыходзяць запісамі <code>delete</code> (tombstone).",
   "Спампоўваць фота чэкаў, прымацаваных да выдаткаў.",
   "Чытаць катэгорыі выдаткаў рахунку.",
   "Працаваць з некалькімі рахункамі ў адным падключэнні: карыстальнік адзначае рахункі, якімі дзеліцца (асабісты, бізнес, сямейны…), а кожны запыт паказвае рахунак у загалоўку <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> вяртае падключаныя рахункі з іх тыпам.",
   "Чытаць, дадаваць, змяняць і выдаляць даходы (<code>/public/v1/incomes</code>) — са сваёй стужкай змен; даходы, створаныя пераводам паміж рахункамі, даступныя толькі для чытання.",
   "Чытаць бюджэты з прагрэсам бягучага перыяду, а таксама ствараць, змяняць і выдаляць іх (<code>/public/v1/budgets</code>).",
   "Чытаць вынікі для аналітыкі (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>), пераразлічаныя ў валюту адлюстравання карыстальніка.",
   "Правы доступу (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Пакуль API ахоплівае выдаткі, чэкі, катэгорыі, даходы, бюджэты і вынікі для аналітыкі. Мэты і іншыя рэсурсы могуць з’явіцца пазней.",
  "h_free": "Бясплатна і без праверкі",
  "free": "Доступ да API бясплатны. Любы распрацоўшчык сам рэгіструе праграму ў AI Budget (<strong>Налады → Распрацоўшчыкам</strong>) – без ручной праверкі і чакання. Ліміты запытаў лічацца асобна для кожнага падключэння і для кожнай праграмы.",
  "h_priv": "Прыватнасць карыстальніка",
  "priv": "Карыстальнік сам вырашае, якімі рахункамі дзяліцца, і ў любы момант можа адключыць праграму ў <strong>Налады → Падключаныя праграмы</strong> (<a href=\"__HELP__\">як гэта працуе</a>). Рахункі са скразным шыфраваннем застаюцца абароненымі: рахунак з шыфраваннем тэксту падключаецца толькі для чытання, а цалкам зашыфраваны рахунак падключыць нельга.",
  "h_start": "Старт за 3 крокі",
  "steps": [
   "<strong>Зарэгіструйце праграму</strong> ў <strong>Налады → Распрацоўшчыкам</strong>: пакажыце назву і адрас перанакіравання (redirect URI) – вы атрымаеце <code>client_id</code> і <code>client_secret</code>.",
   "<strong>Адпраўце карыстальніка</strong> на адрас аўтарызацыі <code>https://app.ai-budget.pl/authorize</code> з PKCE. Карыстальнік уваходзіць, адзначае рахункі і пацвярджае правы.",
   "<strong>Абмяняйце код</strong> на токен у <code>POST /oauth/token</code> і выклікайце <code>https://api.ai-budget.pl/public/v1</code> з загалоўкам <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Першая інтэграцыя: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> падключае праз API бізнес-рахунак і асабісты рахунак карыстальніка і строга трымае іх асобна.",
  "h_docs": "Дакументацыя",
  "docs": "Апісанне ўсіх эндпойнтаў (Swagger) і пакрокавае кіраўніцтва:",
  "openapi": "Схема OpenAPI (JSON)",
 },
 "nl": {
  "title": "API voor ontwikkelaars - AI Budget Assistant",
  "meta": "Publieke REST API van AI Budget met OAuth 2.0 en PKCE: uitgaven, bonnetjes, categorieën en meerdere rekeningen per koppeling. Gratis, zonder beoordeling.",
  "h1": "AI Budget API voor ontwikkelaars",
  "lead": "AI Budget heeft een publieke REST API met OAuth 2.0-autorisatie: ‘Koppelen met AI Budget’. Met toestemming van de gebruiker kan je app diens uitgaven lezen en schrijven en bonnetjes en categorieën ophalen. De gebruiker kiest zelf wat er gedeeld wordt en kan de toegang altijd intrekken.",
  "btn_docs": "API-referentie", "btn_register": "App registreren", "btn_blog": "Hoe we het bouwden",
  "h_can": "Wat de API nu al kan",
  "can": [
   "Uitgaven lezen, aanmaken, wijzigen en verwijderen (<code>/public/v1/expenses</code>).",
   "Synchroniseren via de wijzigingenfeed <code>/public/v1/expenses/changes</code>: vraag hem regelmatig op en ontvang nieuwe, gewijzigde en verwijderde uitgaven – verwijderingen komen binnen als <code>delete</code>-items (tombstones).",
   "De bonnetjesfoto’s downloaden die aan uitgaven hangen.",
   "De uitgavencategorieën van de rekening lezen.",
   "Meerdere rekeningen in één koppeling: de gebruiker vinkt de rekeningen aan die gedeeld worden (persoonlijk, zakelijk, gezin…) en elk verzoek noemt zijn rekening in de header <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> toont de gedeelde rekeningen met hun type.",
   "Inkomsten lezen, toevoegen, wijzigen en verwijderen (<code>/public/v1/incomes</code>), met een eigen wijzigingsfeed; inkomsten uit een overboeking tussen rekeningen zijn alleen-lezen.",
   "Budgetten lezen met de voortgang van de huidige periode, en ze aanmaken, wijzigen en verwijderen (<code>/public/v1/budgets</code>).",
   "Totalen voor analyses lezen (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>), omgerekend naar de weergavevaluta van de gebruiker.",
   "Rechten (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Voorlopig dekt de API uitgaven, bonnetjes, categorieën, inkomsten, budgetten en analysetotalen. Doelen en andere resources kunnen later volgen.",
  "h_free": "Gratis en zonder beoordeling",
  "free": "Toegang tot de API is gratis. Elke ontwikkelaar registreert zelf een app in AI Budget (<strong>Instellingen → Ontwikkelaars</strong>) – zonder handmatige beoordeling en zonder wachten. Limieten gelden per koppeling en per app.",
  "h_priv": "Privacy van de gebruiker",
  "priv": "De gebruiker bepaalt welke rekeningen gedeeld worden en kan je app altijd ontkoppelen via <strong>Instellingen → Gekoppelde apps</strong> (<a href=\"__HELP__\">zo werkt het</a>). End-to-end versleutelde rekeningen blijven beschermd: een rekening met tekstversleuteling is alleen-lezen te koppelen en een volledig versleutelde rekening kan niet worden gekoppeld.",
  "h_start": "Starten in 3 stappen",
  "steps": [
   "<strong>Registreer een app</strong> via <strong>Instellingen → Ontwikkelaars</strong>: geef een naam en een redirect-URI op, en je krijgt een <code>client_id</code> en <code>client_secret</code>.",
   "<strong>Stuur de gebruiker</strong> naar de autorisatie-URL <code>https://app.ai-budget.pl/authorize</code> met PKCE. De gebruiker logt in, vinkt de rekeningen aan en keurt de rechten goed.",
   "<strong>Wissel de code</strong> in voor een token via <code>POST /oauth/token</code> en roep <code>https://api.ai-budget.pl/public/v1</code> aan met de header <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Eerste integratie: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> koppelt via de API de zakelijke en de privérekening van een gebruiker en houdt ze strikt gescheiden.",
  "h_docs": "Documentatie",
  "docs": "Alle endpoints (Swagger) met een stapsgewijze handleiding:",
  "openapi": "OpenAPI-schema (JSON)",
 },
 "pt": {
  "title": "API para programadores - AI Budget Assistant",
  "meta": "API REST pública do AI Budget com OAuth 2.0 e PKCE: despesas, talões, categorias e várias contas numa só ligação. Gratuita, sem revisão da aplicação.",
  "h1": "API do AI Budget para programadores",
  "lead": "O AI Budget tem uma API REST pública com autorização OAuth 2.0 – «Ligar ao AI Budget». Com o consentimento do utilizador, a sua aplicação pode ler e escrever as despesas dele e obter os talões e as categorias. O utilizador escolhe o que partilha e pode revogar o acesso a qualquer momento.",
  "btn_docs": "Referência da API", "btn_register": "Registar uma aplicação", "btn_blog": "Como a construímos",
  "h_can": "O que a API já faz hoje",
  "can": [
   "Ler, criar, alterar e eliminar despesas (<code>/public/v1/expenses</code>).",
   "Sincronizar através do feed de alterações <code>/public/v1/expenses/changes</code>: consulte-o periodicamente e receba as despesas novas, alteradas e eliminadas – as eliminações chegam como entradas <code>delete</code> (tombstones).",
   "Transferir as imagens dos talões anexados às despesas.",
   "Ler as categorias de despesa da conta.",
   "Abranger várias contas numa só ligação: o utilizador assinala as contas que partilha (pessoal, empresa, família…) e cada pedido indica a conta no cabeçalho <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> devolve as contas partilhadas com o respetivo tipo.",
   "Ler, adicionar, alterar e eliminar receitas (<code>/public/v1/incomes</code>), com um feed de alterações próprio; as receitas criadas por uma transferência entre contas são só de leitura.",
   "Ler orçamentos com o progresso do período atual, e criá-los, alterá-los e eliminá-los (<code>/public/v1/budgets</code>).",
   "Ler totais de análise (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>) convertidos para a moeda de apresentação do utilizador.",
   "Permissões (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Por agora, a API abrange despesas, talões, categorias, receitas, orçamentos e totais de análise. Objetivos e outros recursos poderão chegar mais tarde.",
  "h_free": "Gratuita e sem revisão",
  "free": "O acesso à API é gratuito. Qualquer programador regista a aplicação no AI Budget (<strong>Definições → Programadores</strong>) – sem revisão manual nem esperas. Os limites de pedidos aplicam-se por ligação e por aplicação.",
  "h_priv": "A privacidade do utilizador",
  "priv": "É o utilizador que decide que contas partilha, e pode desligar a sua aplicação a qualquer momento em <strong>Definições → Aplicações ligadas</strong> (<a href=\"__HELP__\">como funciona</a>). As contas com encriptação ponta a ponta continuam protegidas: uma conta com encriptação de texto só pode ser ligada em modo de leitura, e uma conta totalmente encriptada não pode ser ligada.",
  "h_start": "Comece em 3 passos",
  "steps": [
   "<strong>Registe uma aplicação</strong> em <strong>Definições → Programadores</strong>: indique um nome e um redirect URI e recebe um <code>client_id</code> e um <code>client_secret</code>.",
   "<strong>Envie o utilizador</strong> para o URL de autorização <code>https://app.ai-budget.pl/authorize</code> com PKCE. O utilizador inicia sessão, assinala as contas e aprova as permissões.",
   "<strong>Troque o código</strong> por um token em <code>POST /oauth/token</code> e chame <code>https://api.ai-budget.pl/public/v1</code> com o cabeçalho <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Primeira integração: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> liga, através da API, a conta da empresa e a conta pessoal de um utilizador e mantém-nas estritamente separadas.",
  "h_docs": "Documentação",
  "docs": "Todos os endpoints (Swagger), com um guia passo a passo:",
  "openapi": "Esquema OpenAPI (JSON)",
 },
 "br": {
  "title": "API para desenvolvedores - AI Budget Assistant",
  "meta": "API REST pública do AI Budget com OAuth 2.0 e PKCE: despesas, recibos, categorias e várias contas em uma só conexão. Gratuita, sem revisão do app.",
  "h1": "API do AI Budget para desenvolvedores",
  "lead": "O AI Budget tem uma API REST pública com autorização OAuth 2.0 – “Conectar ao AI Budget”. Com o consentimento do usuário, seu app pode ler e gravar as despesas dele e baixar recibos e categorias. O usuário escolhe o que compartilhar e pode revogar o acesso a qualquer momento.",
  "btn_docs": "Referência da API", "btn_register": "Registrar um app", "btn_blog": "Como construímos",
  "h_can": "O que a API já faz hoje",
  "can": [
   "Ler, criar, alterar e excluir despesas (<code>/public/v1/expenses</code>).",
   "Sincronizar pelo feed de alterações <code>/public/v1/expenses/changes</code>: consulte-o periodicamente e receba despesas novas, alteradas e excluídas – as exclusões chegam como entradas <code>delete</code> (tombstones).",
   "Baixar as imagens dos recibos anexados às despesas.",
   "Ler as categorias de despesa da conta.",
   "Atender várias contas com uma só conexão: o usuário marca as contas que compartilha (pessoal, empresa, família…) e cada requisição indica a conta no cabeçalho <code>X-Account-Id</code>. <code>GET /public/v1/accounts</code> retorna as contas compartilhadas com o tipo de cada uma.",
   "Ler, adicionar, alterar e excluir receitas (<code>/public/v1/incomes</code>), com um feed de alterações próprio; receitas criadas por uma transferência entre contas são somente leitura.",
   "Ler orçamentos com o progresso do período atual, além de criá-los, alterá-los e excluí-los (<code>/public/v1/budgets</code>).",
   "Ler totais de análise (<code>/public/v1/analytics/summary</code>, <code>by-category</code>, <code>monthly</code>) convertidos para a moeda de exibição do usuário.",
   "Permissões (scopes): <code>expenses:read</code>, <code>expenses:write</code>, <code>receipts:read</code>, <code>categories:read</code>, <code>incomes:read</code>, <code>incomes:write</code>, <code>budgets:read</code>, <code>budgets:write</code>, <code>analytics:read</code>.",
  ],
  "later": "Por enquanto, a API cobre despesas, recibos, categorias, receitas, orçamentos e totais de análise. Metas e outros recursos podem vir depois.",
  "h_free": "Gratuita e sem revisão",
  "free": "O acesso à API é gratuito. Qualquer desenvolvedor registra o próprio app no AI Budget (<strong>Configurações → Desenvolvedores</strong>) – sem revisão manual e sem espera. Os limites de requisições valem por conexão e por app.",
  "h_priv": "A privacidade do usuário",
  "priv": "O usuário decide quais contas compartilhar e pode desconectar seu app a qualquer momento em <strong>Configurações → Apps conectados</strong> (<a href=\"__HELP__\">como funciona</a>). Contas com criptografia de ponta a ponta continuam protegidas: uma conta com criptografia de texto só pode ser conectada como somente leitura, e uma conta totalmente criptografada não pode ser conectada.",
  "h_start": "Comece em 3 passos",
  "steps": [
   "<strong>Registre um app</strong> em <strong>Configurações → Desenvolvedores</strong>: informe um nome e um redirect URI e receba um <code>client_id</code> e um <code>client_secret</code>.",
   "<strong>Envie o usuário</strong> para a URL de autorização <code>https://app.ai-budget.pl/authorize</code> com PKCE. O usuário entra, marca as contas e aprova as permissões.",
   "<strong>Troque o código</strong> por um token em <code>POST /oauth/token</code> e chame <code>https://api.ai-budget.pl/public/v1</code> com o cabeçalho <code>Authorization: Bearer …</code>.",
  ],
  "h_example": "Primeira integração: eKsięgowy AI",
  "example": "<a href=\"https://eksiegowyai.pl/\">eKsięgowy AI</a> conecta pela API a conta da empresa e a conta pessoal de um usuário e mantém as duas estritamente separadas.",
  "h_docs": "Documentação",
  "docs": "Todos os endpoints (Swagger), com um guia passo a passo:",
  "openapi": "Schema OpenAPI (JSON)",
 },
}

MCP_SECTION = {
 'en': {'h': 'Connect an AI assistant (MCP)', 'lead': 'AI Budget has an MCP connector, read-only by default, so an AI assistant that supports custom MCP connectors (for example Claude, or ChatGPT in developer mode) can read your budget and answer questions such as “what did I spend on groceries last month?”. The connector address is <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Add a custom connector</strong> in your assistant (in Claude: <strong>Settings → Connectors → Add custom connector</strong>) and enter the address above.', '<strong>Approve on our consent page.</strong> The assistant opens an AI Budget page where you sign in and tick the accounts it may use.', '<strong>Ask your question</strong> in the assistant.'], 'note': 'The access is <strong>read-only</strong>: the assistant can read expenses, incomes, budgets, debts, shopping lists and savings goals. The exception: if you turn on <strong>Allow changes</strong> on the consent page (off by default), it can also add, change and delete expenses and incomes and edit shopping lists. It can never change budgets or download receipt photos. Fully encrypted accounts cannot be connected. You can disconnect the assistant at any time in <strong>Settings → Connected apps</strong> (<a href="__HELP__">how it works</a>).'},
 'pl': {'h': 'Połącz asystenta AI (MCP)', 'lead': 'AI Budget ma konektor MCP, domyślnie tylko do odczytu, dzięki któremu asystent AI obsługujący własne konektory MCP (np. Claude albo ChatGPT w trybie dewelopera) może odczytać Twój budżet i odpowiadać na pytania w stylu „ile wydałem na zakupy spożywcze w zeszłym miesiącu?”. Adres konektora to <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Dodaj własny konektor</strong> w asystencie (w Claude: <strong>Settings → Connectors → Add custom connector</strong>) i wpisz powyższy adres.', '<strong>Zatwierdź na naszej stronie zgody.</strong> Asystent otworzy stronę AI Budget, na której się logujesz i zaznaczasz konta, z których może korzystać.', '<strong>Zadaj pytanie</strong> w asystencie.'], 'note': 'Dostęp jest <strong>tylko do odczytu</strong>: asystent może czytać wydatki, przychody, budżety, długi, listy zakupów i cele oszczędnościowe. Wyjątek: gdy na stronie zgody włączysz <strong>Zezwól na zmiany</strong> (domyślnie wyłączone), może też dodawać, zmieniać i usuwać wydatki i przychody oraz edytować listy zakupów. Budżetów nigdy nie zmieni i nie pobierze zdjęć paragonów. Kont z pełnym szyfrowaniem nie można połączyć. Asystenta możesz odłączyć w każdej chwili w <strong>Ustawienia → Połączone aplikacje</strong> (<a href="__HELP__">jak to działa</a>).'},
 'de': {'h': 'KI-Assistenten verbinden (MCP)', 'lead': 'AI Budget hat einen MCP-Connector, standardmäßig nur mit Lesezugriff. Ein KI-Assistent, der eigene MCP-Connectors unterstützt (z. B. Claude oder ChatGPT im Entwicklermodus), kann damit dein Budget lesen und Fragen beantworten wie „Was habe ich letzten Monat für Lebensmittel ausgegeben?“. Die Adresse des Connectors lautet <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Eigenen Connector hinzufügen</strong> im Assistenten (in Claude: <strong>Settings → Connectors → Add custom connector</strong>) und die obige Adresse eingeben.', '<strong>Auf unserer Einwilligungsseite bestätigen.</strong> Der Assistent öffnet eine AI-Budget-Seite, auf der du dich anmeldest und die Konten auswählst, die er nutzen darf.', '<strong>Frage stellen</strong> im Assistenten.'], 'note': 'Der Zugriff ist <strong>nur lesend</strong>: Der Assistent kann Ausgaben, Einnahmen, Budgets, Schulden, Einkaufslisten und Sparziele lesen. Ausnahme: Schaltest du auf der Einwilligungsseite <strong>Änderungen erlauben</strong> ein (standardmäßig aus), kann er auch Ausgaben und Einnahmen hinzufügen, ändern und löschen sowie Einkaufslisten bearbeiten. Budgets ändern oder Kassenbon-Fotos herunterladen kann er nie. Vollständig verschlüsselte Konten lassen sich nicht verbinden. Du kannst den Assistenten jederzeit unter <strong>Einstellungen → Verbundene Apps</strong> trennen (<a href="__HELP__">so funktioniert es</a>).'},
 'es': {'h': 'Conectar un asistente de IA (MCP)', 'lead': 'AI Budget tiene un conector MCP, por defecto de solo lectura: un asistente de IA que admita conectores MCP personalizados (por ejemplo Claude, o ChatGPT en modo desarrollador) puede leer tu presupuesto y responder preguntas como «¿cuánto gasté en comida el mes pasado?». La dirección del conector es <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Añade un conector personalizado</strong> en tu asistente (en Claude: <strong>Settings → Connectors → Add custom connector</strong>) e introduce la dirección anterior.', '<strong>Aprueba en nuestra página de consentimiento.</strong> El asistente abre una página de AI Budget donde inicias sesión y marcas las cuentas que puede usar.', '<strong>Haz tu pregunta</strong> en el asistente.'], 'note': 'El acceso es <strong>de solo lectura</strong>: el asistente puede leer gastos, ingresos, presupuestos, deudas, listas de la compra y metas de ahorro. La excepción: si activas <strong>Permitir cambios</strong> en la página de consentimiento (desactivado por defecto), también puede añadir, cambiar y borrar gastos e ingresos y editar las listas de la compra. Nunca puede cambiar presupuestos ni descargar fotos de tickets. Las cuentas con cifrado completo no se pueden conectar. Puedes desconectar el asistente en cualquier momento en <strong>Ajustes → Aplicaciones conectadas</strong> (<a href="__HELP__">cómo funciona</a>).'},
 'fr': {'h': 'Connecter un assistant IA (MCP)', 'lead': 'AI Budget propose un connecteur MCP, en lecture seule par défaut : un assistant IA qui prend en charge les connecteurs MCP personnalisés (par exemple Claude, ou ChatGPT en mode développeur) peut lire votre budget et répondre à des questions comme « combien ai-je dépensé en courses le mois dernier ? ». L’adresse du connecteur est <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Ajoutez un connecteur personnalisé</strong> dans votre assistant (dans Claude : <strong>Settings → Connectors → Add custom connector</strong>) et saisissez l’adresse ci-dessus.', '<strong>Validez sur notre page de consentement.</strong> L’assistant ouvre une page AI Budget où vous vous connectez et cochez les comptes qu’il peut utiliser.', '<strong>Posez votre question</strong> dans l’assistant.'], 'note': 'L’accès est <strong>en lecture seule</strong> : l’assistant peut lire les dépenses, les revenus, les budgets, les dettes, les listes de courses et les objectifs d’épargne. L’exception : si vous activez <strong>Autoriser les modifications</strong> sur la page de consentement (désactivé par défaut), il peut aussi ajouter, modifier et supprimer des dépenses et des revenus et modifier les listes de courses. Il ne peut jamais modifier les budgets ni télécharger les photos de tickets. Les comptes entièrement chiffrés ne peuvent pas être connectés. Vous pouvez déconnecter l’assistant à tout moment dans <strong>Paramètres → Applications connectées</strong> (<a href="__HELP__">comment ça marche</a>).'},
 'ru': {'h': 'Подключить ИИ-ассистента (MCP)', 'lead': 'У AI Budget есть MCP-коннектор, по умолчанию только для чтения: ИИ-ассистент, поддерживающий собственные MCP-коннекторы (например, Claude или ChatGPT в режиме разработчика), может прочитать ваш бюджет и отвечать на вопросы вроде «сколько я потратил на продукты в прошлом месяце?». Адрес коннектора: <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Добавьте собственный коннектор</strong> в ассистенте (в Claude: <strong>Settings → Connectors → Add custom connector</strong>) и введите адрес выше.', '<strong>Подтвердите доступ на нашей странице согласия.</strong> Ассистент откроет страницу AI Budget, где вы входите в аккаунт и отмечаете счета, которыми он может пользоваться.', '<strong>Задайте вопрос</strong> в ассистенте.'], 'note': 'Доступ <strong>только для чтения</strong>: ассистент может читать расходы, доходы, бюджеты, долги, списки покупок и цели накоплений. Исключение: если на странице согласия включить <strong>Разрешить изменения</strong> (по умолчанию выключено), он сможет также добавлять, изменять и удалять расходы и доходы и править списки покупок. Менять бюджеты и скачивать фото чеков он не может никогда. Полностью зашифрованные счета подключить нельзя. Отключить ассистента можно в любой момент в <strong>Настройки → Подключённые приложения</strong> (<a href="__HELP__">как это работает</a>).'},
 'ua': {'h': 'Підключити ШІ-асистента (MCP)', 'lead': 'AI Budget має MCP-конектор, типово лише для читання: ШІ-асистент, що підтримує власні MCP-конектори (наприклад, Claude або ChatGPT у режимі розробника), може прочитати ваш бюджет і відповідати на запитання на кшталт «скільки я витратив на продукти минулого місяця?». Адреса конектора: <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Додайте власний конектор</strong> в асистенті (у Claude: <strong>Settings → Connectors → Add custom connector</strong>) і введіть адресу вище.', '<strong>Підтвердьте доступ на нашій сторінці згоди.</strong> Асистент відкриє сторінку AI Budget, де ви входите в акаунт і позначаєте рахунки, якими він може користуватися.', '<strong>Поставте запитання</strong> в асистенті.'], 'note': 'Доступ <strong>лише для читання</strong>: асистент може читати витрати, доходи, бюджети, борги, списки покупок і цілі заощаджень. Виняток: якщо на сторінці згоди увімкнути <strong>Дозволити зміни</strong> (типово вимкнено), він зможе також додавати, змінювати й видаляти витрати та доходи і редагувати списки покупок. Змінювати бюджети й завантажувати фото чеків він не може ніколи. Повністю зашифровані рахунки підключити не можна. Відключити асистента можна будь-коли в <strong>Налаштування → Підключені застосунки</strong> (<a href="__HELP__">як це працює</a>).'},
 'be': {'h': 'Падключыць ШІ-асістэнта (MCP)', 'lead': 'У AI Budget ёсць MCP-канектар, па змаўчанні толькі для чытання: ШІ-асістэнт, які падтрымлівае ўласныя MCP-канектары (напрыклад, Claude або ChatGPT у рэжыме распрацоўшчыка), можа прачытаць ваш бюджэт і адказваць на пытанні кшталту «колькі я патраціў на прадукты ў мінулым месяцы?». Адрас канектара: <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Дадайце ўласны канектар</strong> у асістэнце (у Claude: <strong>Settings → Connectors → Add custom connector</strong>) і ўвядзіце адрас вышэй.', '<strong>Пацвердзіце доступ на нашай старонцы згоды.</strong> Асістэнт адкрые старонку AI Budget, дзе вы ўваходзіце ў акаўнт і адзначаеце рахункі, якімі ён можа карыстацца.', '<strong>Задайце пытанне</strong> ў асістэнце.'], 'note': 'Доступ <strong>толькі для чытання</strong>: асістэнт можа чытаць выдаткі, даходы, бюджэты, даўгі, спісы пакупак і мэты зберажэнняў. Выключэнне: калі на старонцы згоды ўключыць <strong>Дазволіць змены</strong> (па змаўчанні выключана), ён зможа таксама дадаваць, змяняць і выдаляць выдаткі і даходы і правіць спісы пакупак. Змяняць бюджэты і спампоўваць фота чэкаў ён не можа ніколі. Цалкам зашыфраваныя рахункі падключыць нельга. Адключыць асістэнта можна ў любы момант у <strong>Налады → Падключаныя праграмы</strong> (<a href="__HELP__">як гэта працуе</a>).'},
 'nl': {'h': 'Een AI-assistent koppelen (MCP)', 'lead': 'AI Budget heeft een MCP-connector, standaard met alleen leestoegang. Een AI-assistent die eigen MCP-connectors ondersteunt (bijvoorbeeld Claude, of ChatGPT in ontwikkelaarsmodus) kan je budget lezen en vragen beantwoorden zoals “hoeveel heb ik vorige maand aan boodschappen uitgegeven?”. Het adres van de connector is <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Voeg een eigen connector toe</strong> in je assistent (in Claude: <strong>Settings → Connectors → Add custom connector</strong>) en voer bovenstaand adres in.', '<strong>Keur goed op onze toestemmingspagina.</strong> De assistent opent een AI Budget-pagina waar je inlogt en de rekeningen aanvinkt die hij mag gebruiken.', '<strong>Stel je vraag</strong> in de assistent.'], 'note': 'De toegang is <strong>alleen-lezen</strong>: de assistent kan uitgaven, inkomsten, budgetten, schulden, boodschappenlijsten en spaardoelen lezen. De uitzondering: zet je op de toestemmingspagina <strong>Wijzigingen toestaan</strong> aan (standaard uit), dan kan hij ook uitgaven en inkomsten toevoegen, wijzigen en verwijderen en boodschappenlijsten bewerken. Budgetten wijzigen of bonnetjesfoto’s downloaden kan hij nooit. Volledig versleutelde rekeningen kunnen niet worden gekoppeld. Je kunt de assistent op elk moment ontkoppelen via <strong>Instellingen → Gekoppelde apps</strong> (<a href="__HELP__">zo werkt het</a>).'},
 'pt': {'h': 'Ligar um assistente de IA (MCP)', 'lead': 'O AI Budget tem um conector MCP, por predefinição só de leitura: um assistente de IA que suporte conectores MCP personalizados (por exemplo o Claude, ou o ChatGPT em modo de programador) pode ler o seu orçamento e responder a perguntas como «quanto gastei em compras de supermercado no mês passado?». O endereço do conector é <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Adicione um conector personalizado</strong> no seu assistente (no Claude: <strong>Settings → Connectors → Add custom connector</strong>) e introduza o endereço acima.', '<strong>Aprove na nossa página de consentimento.</strong> O assistente abre uma página do AI Budget onde inicia sessão e assinala as contas que ele pode usar.', '<strong>Faça a sua pergunta</strong> no assistente.'], 'note': 'O acesso é <strong>só de leitura</strong>: o assistente pode ler despesas, receitas, orçamentos, dívidas, listas de compras e objetivos de poupança. A exceção: se ativar <strong>Permitir alterações</strong> na página de consentimento (desligado por predefinição), também pode adicionar, alterar e apagar despesas e receitas e editar listas de compras. Nunca pode alterar orçamentos nem descarregar fotografias de talões. As contas totalmente encriptadas não podem ser ligadas. Pode desligar o assistente a qualquer momento em <strong>Definições → Aplicações ligadas</strong> (<a href="__HELP__">como funciona</a>).'},
 'br': {'h': 'Conectar um assistente de IA (MCP)', 'lead': 'O AI Budget tem um conector MCP, por padrão somente leitura: um assistente de IA que aceite conectores MCP personalizados (por exemplo o Claude, ou o ChatGPT no modo desenvolvedor) pode ler o seu orçamento e responder a perguntas como “quanto gastei com mercado no mês passado?”. O endereço do conector é <code>https://api.ai-budget.pl/mcp</code>.', 'steps': ['<strong>Adicione um conector personalizado</strong> no seu assistente (no Claude: <strong>Settings → Connectors → Add custom connector</strong>) e informe o endereço acima.', '<strong>Aprove na nossa página de consentimento.</strong> O assistente abre uma página do AI Budget onde você entra na sua conta e marca as contas que ele pode usar.', '<strong>Faça a sua pergunta</strong> no assistente.'], 'note': 'O acesso é <strong>somente leitura</strong>: o assistente pode ler despesas, receitas, orçamentos, dívidas, listas de compras e metas de economia. A exceção: se você ativar <strong>Permitir alterações</strong> na página de consentimento (desligado por padrão), ele também pode adicionar, alterar e excluir despesas e receitas e editar listas de compras. Ele nunca pode alterar orçamentos nem baixar fotos de recibos. Contas totalmente criptografadas não podem ser conectadas. Você pode desconectar o assistente a qualquer momento em <strong>Configurações → Apps conectados</strong> (<a href="__HELP__">como funciona</a>).'},
}

def mcp_url(lang):
    return "/mcp/" if lang == "pl" else f"/{lang}/mcp/"

def mcp_page(lang):
    """The MCP connector's own page (ABA-1078), pl + en. Copy and its truth rules: mcp_copy.py."""
    t = MCP_PAGE[lang]
    url = SITE + mcp_url(lang)
    alts = [(l, SITE + mcp_url(l)) for l in MCP_PAGE] + [("x-default", SITE + mcp_url("en"))]
    alt_tags = "".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alts)
    article = f"/blog/{lang}/{BLOG_IDX[(lang, 'ai-assistant-mcp')][0]}/"
    ld = {"@context": "https://schema.org", "@graph": [
        bb.org_node(),
        {"@type": "WebAPI", "@id": f"{SITE}/#mcp", "name": "AI Budget Assistant MCP connector",
         "description": MCP_PAGE["en"]["meta"], "url": MCP_URL, "documentation": SITE + mcp_url("en"),
         "isAccessibleForFree": True, "provider": {"@id": f"{SITE}/#organization"}},
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"], "description": t["meta"],
         "inLanguage": bcp47(lang), "about": {"@id": f"{SITE}/#mcp"},
         "publisher": {"@id": f"{SITE}/#organization"}},
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in t["faq"]]}]}

    def items(xs):
        return "".join(f"<li>{x}</li>" for x in xs)
    table = ('<div style="overflow-x:auto"><table class="mcpt"><thead><tr>' + "".join(f"<th>{x}</th>" for x in t["th"])
             + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in t["rows"])
             + "</tbody></table></div>")
    body = (f'<p>{t["lead"]}</p>'
            f'<h2>{t["h_addr"]}</h2><pre><code>{MCP_URL}</code></pre>'
            f'<h2>{t["h_ask"]}</h2><ul>{items(t["ask"])}</ul><p>{t["ask_note"]}</p>'
            f'<h2>{t["h_how"]}</h2><ol>{items(t["how"])}</ol><p>{t["how_note"].replace("__ARTICLE__", article)}</p>'
            f'<p class="devbtns"><a class="btn p" href="{app_url("mcp", lang)}">{t["cta"]}</a></p>'
            f'<h2>{t["h_scope"]}</h2>{table}'
            f'<h2>{t["h_priv"]}</h2><ul>{items(t["priv"])}</ul>'
            f'<h2>{t["h_faq"]}</h2>' + "".join(f"<h3>{html.escape(q)}</h3><p>{html.escape(a)}</p>" for q, a in t["faq"])
            + f'<h2>{t["h_tech"]}</h2><ul>{items(t["tech"])}</ul><p>{t["tech_note"].replace("__DEV__", dev_url(lang))}</p>')
    css = (".mcpt{border-collapse:collapse;width:100%;font-size:15px;margin:0 0 12px}"
           ".mcpt th,.mcpt td{border:1px solid #e4e4ea;padding:8px 10px;text-align:left;vertical-align:top}"
           ".mcpt th{background:#f6f6f9}")
    og = "".join(f'<meta property="og:{k}" content="{html.escape(v)}">' for k, v in (
        ("type", "website"), ("title", t["title"]), ("description", t["meta"]), ("url", url), ("image", og_default(lang))))
    return (f'<!DOCTYPE html><html lang="{bcp47(lang)}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{html.escape(t["title"])}</title><meta name="description" content="{html.escape(t["meta"])}">'
            f'<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{alt_tags}{og}{bb.ICON_LINKS}'
            f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'
            f'<style>{CSS}{css}</style></head><body>'
            f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
            f'<nav class="nav"><a href="{dev_url(lang)}">{DEV_LABELS[lang]}</a>'
            f'<a class="btn p" href="{app_url("nav", lang)}">{C[lang]["nav_login"]}</a></nav></div></header>'
            f'<main class="wrap legal"><h1>{html.escape(t["h1"])}</h1>{body}</main>'
            + footer_html(lang) + consent_html(lang) + '</body></html>')

def developers_page(lang):
    t = DEVELOPERS[lang]
    url = SITE + dev_url(lang)
    alts = [(l, SITE + dev_url(l)) for l in LANG_NAMES if l in DEVELOPERS] + [("x-default", SITE + dev_url("en"))]
    alt_tags = "".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alts)
    ld = {"@context": "https://schema.org", "@graph": [
        bb.org_node(),
        {"@type": "WebAPI", "@id": f"{SITE}/#api", "name": "AI Budget Assistant Public API",
         "description": DEVELOPERS["en"]["meta"], "documentation": f"{API_DOCS}/en",
         "isAccessibleForFree": True, "provider": {"@id": f"{SITE}/#organization"}},
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"], "description": t["meta"],
         "inLanguage": bcp47(lang), "about": {"@id": f"{SITE}/#api"},
         "publisher": {"@id": f"{SITE}/#organization"}}]}
    btns = (f'<p class="devbtns"><a class="btn p" href="{api_docs_url(lang)}">{t["btn_docs"]}</a>'
            f'<a class="btn s" href="{API_REGISTER}">{t["btn_register"]}</a>'
            f'<a class="btn s" href="{api_blog_url(lang)}">{t["btn_blog"]}</a></p>')
    priv = t["priv"].replace("__HELP__", f"/help/{lang}/connected-apps/")
    m = MCP_SECTION[lang]
    mcp_lang = lang if lang in MCP_PAGE else "en"
    mcp_note = (m["note"].replace("__HELP__", f"/help/{lang}/connected-apps/")
                + f' <a href="{mcp_url(mcp_lang)}">{MCP_PAGE[mcp_lang]["more"]}</a>')
    other = " · ".join(f'<a href="{API_DOCS}/{c}" hreflang="{c}">{n}</a>' for c, n in API_DOCS_LANGS)
    body = (f'<p>{t["lead"]}</p>{btns}'
            f'<h2>{t["h_can"]}</h2><ul>' + "".join(f"<li>{x}</li>" for x in t["can"]) + f'</ul><p>{t["later"]}</p>'
            f'<h2>{t["h_free"]}</h2><p>{t["free"]}</p>'
            f'<h2>{t["h_priv"]}</h2><p>{priv}</p>'
            f'<h2>{t["h_start"]}</h2><ol>' + "".join(f"<li>{x}</li>" for x in t["steps"]) + '</ol>'
            f'<pre><code>{API_SNIPPET}</code></pre>'
            f'<h2>{t["h_example"]}</h2><p>{t["example"]}</p>'
            f'<h2>{m["h"]}</h2><p>{m["lead"]}</p><ol>' + "".join(f"<li>{x}</li>" for x in m["steps"]) + f'</ol><p>{mcp_note}</p>'
            f'<h2>{t["h_docs"]}</h2><p>{t["docs"]}</p>{btns}'
            f'<p>{other} · <a href="{API_OPENAPI}">{t["openapi"]}</a></p>')
    return (f'<!DOCTYPE html><html lang="{bcp47(lang)}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{html.escape(t["title"])}</title><meta name="description" content="{html.escape(t["meta"])}">'
            f'<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{alt_tags}{bb.ICON_LINKS}'
            f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'
            f'<style>{CSS}</style></head><body>'
            f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
            f'<nav class="nav"><a href="{dev_url(lang)}">{DEV_LABELS[lang]}</a>'
            f'<a class="btn p" href="{app_url("nav", lang)}">{C[lang]["nav_login"]}</a></nav></div></header>'
            f'<main class="wrap legal"><h1>{html.escape(t["h1"])}</h1>{body}</main>'
            + footer_html(lang) + consent_html(lang) + '</body></html>')

def pricing_page(lang):
    t = PRICING[lang]
    cards = ""
    for i, key in enumerate(TIER_KEYS):
        name = TIER_NAMES[key]
        subtitle = t[f"tier_{'biz' if key == 'business' else key}_subtitle"]
        intro = t.get(f"tier_{'biz' if key == 'business' else key}_intro")
        features = t[f"tier_{'biz' if key == 'business' else key}_features"]
        price_m, price_y = tier_price_display(lang, key)
        cta = t["cta_free"] if key == "free" else t["cta_paid"]
        pop = key == "pro"
        feat_items = (f'<li>{html.escape(intro)}</li>' if intro else '') + \
            "".join(f'<li>{html.escape(f)}</li>' for f in features)
        cards += (
            f'<div class="pcard{" pop" if pop else ""}" data-tier="{key}">'
            + (f'<span class="pop-badge">{html.escape(t["popular"])}</span>' if pop else '')
            + f'<div class="ic"><b>{i+1}</b></div><h3>{html.escape(name)}</h3>'
            + f'<p class="psub">{html.escape(subtitle)}</p>'
            + f'<div class="price"><span class="price-m">{price_m}<small>{html.escape(t["per_month"])}</small></span>'
            + f'<span class="price-y">{price_y}<small>{html.escape(t["per_year"])}</small></span></div>'
            + f'<a class="btn p pfull" href="{app_url("pricing_card", lang, key)}">{html.escape(cta)}</a>'
            + f'<ul class="pfeat">{feat_items}</ul></div>'
        )
    faq = "".join(f'<div class="qa"><h3>{html.escape(q)}</h3><p>{html.escape(a)}</p></div>' for q, a in t["faq"])
    url = SITE + pricing_url(lang)
    alts = [(l, SITE + pricing_url(l)) for l in LANG_NAMES if l in PRICING] + [("x-default", SITE + pricing_url("en"))]
    alt_tags = "".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alts)
    og = og_default(lang)
    # A subscription to a SaaS app is NOT a shippable Product: marking the three tiers up as
    # `Product` pulled this page into Search Console's merchant-listings validation, which then
    # demanded image/description/brand/gtin + offers.availability/shippingDetails/
    # hasMerchantReturnPolicy — fields a downloadable app can never truthfully supply (there is
    # nothing to ship and no consignment to return). One `SoftwareApplication` carrying the plans
    # as `offers` is the type Google documents for software, keeps every price machine-readable
    # for AI answer engines, and states only what the page actually shows. Do NOT reintroduce
    # `Product` here. The offers mirror the visible monthly/yearly toggle: one offer per tier per
    # billing period, so the markup never claims a price the page doesn't display.
    tier_offers = []
    for k in TIER_KEYS:
        monthly, yearly = tier_amounts(lang, k)
        if k == "free":
            tier_offers.append(offer_node(lang, k, monthly, url))
        else:
            tier_offers.append(offer_node(lang, k, monthly, url, "MON"))
            tier_offers.append(offer_node(lang, k, yearly, url, "ANN"))
    offers_jsonld = {"@context": "https://schema.org", "@graph": [
        org_node(),
        {"@type": "SoftwareApplication", "@id": f"{SITE}/#app", "name": "AI Budget Assistant",
         "alternateName": ["AI Budget", "AI Budget App"], "description": t["meta"], "image": og, "applicationCategory": "FinanceApplication",
         "operatingSystem": "Android, Web", "inLanguage": bcp47(lang), "url": url,
         "brand": {"@id": f"{SITE}/#organization"}, "publisher": {"@id": f"{SITE}/#organization"},
         "downloadUrl": PLAY, "sameAs": APP_SAMEAS, "offers": tier_offers},
    ] + [
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in t["faq"]]},
    ]}
    return (f'<!DOCTYPE html><html lang="{bcp47(lang)}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{html.escape(t["title"])}</title><meta name="description" content="{html.escape(t["meta"])}">'
            f'<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{alt_tags}{bb.ICON_LINKS}'
            f'<meta property="og:type" content="website"><meta property="og:title" content="{html.escape(t["title"])}">'
            f'<meta property="og:description" content="{html.escape(t["meta"])}"><meta property="og:url" content="{url}">'
            f'<meta property="og:image" content="{og}">'
            f'<script type="application/ld+json">{json.dumps(offers_jsonld, ensure_ascii=False)}</script>'
            f'<style>{CSS}</style></head><body>'
            f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
            f'<nav class="nav"><a href="{pricing_url(lang)}">{PRICING_LABELS[lang]}</a>'
            f'<a class="btn p" href="{app_url("nav", lang)}">{C[lang]["nav_login"]}</a></nav></div></header>'
            f'<section class="hero"><div class="wrap"><h1>{html.escape(t["h1"])}</h1><p>{html.escape(t["sub"])}</p></div></section>'
            f'<section class="sec"><div class="wrap">'
            f'<input type="radio" name="bill" id="bm" class="billcb" checked>'
            f'<input type="radio" name="bill" id="by" class="billcb">'
            f'<div class="billwrap"><div class="billswitch"><label for="bm">{html.escape(t["toggle_monthly"])}</label>'
            f'<label for="by">{html.escape(t["toggle_yearly"])} <span class="save">{html.escape(t["toggle_save"])}</span></label></div></div>'
            f'<div class="pricing-grid">{cards}</div></div></section>'
            f'<section class="sec"><div class="wrap"><h2>{html.escape(t["faq_title"])}</h2><div class="faq">{faq}</div></div></section>'
            + f'<section class="band"><div class="wrap"><h2>{html.escape(C[lang]["cta_band"])}</h2>'
              f'<a class="btn p" href="{app_url("band", lang)}">{html.escape(C[lang]["cta_band_btn"])}</a></div></section>'
            + footer_html(lang) + consent_html(lang) + '</body></html>')

def jsonld(lang, langs):
    t = C[lang]; url = SITE + lp(lang)
    og = og_default(lang)
    return {"@context": "https://schema.org", "@graph": [
        {"@type": "WebSite", "@id": f"{SITE}/#website", "name": "AI Budget Assistant",
         "alternateName": ["AI Budget", "AI Budget App"], "url": url,
         "inLanguage": bcp47(lang), "publisher": {"@id": f"{SITE}/#organization"}},
        org_node(),
        {"@type": "SoftwareApplication", "@id": f"{SITE}/#app",
         "name": "AI Budget Assistant", "alternateName": ["AI Budget", "AI Budget App"], "applicationCategory": "FinanceApplication",
         "operatingSystem": "Android, Web", "inLanguage": bcp47(lang), "url": url, "image": og,
         "publisher": {"@id": f"{SITE}/#organization"},
         "downloadUrl": PLAY, "sameAs": APP_SAMEAS,
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
         "featureList": FEATURES_EN + [
             "Multi-currency: USD, EUR, PLN, GBP, CHF, CZK, HUF, RON, SEK, NOK, DKK, UAH, BYN, RUB, BRL",
             f"{len(LANG_NAMES)} interface languages",
         ],
         "screenshot": [
             {"@type": "ImageObject", "url": f"{SITE}/assets/screens/{screens_lang(lang)}/01-home.png", "name": "Home dashboard"},
             {"@type": "ImageObject", "url": f"{SITE}/assets/screens/{screens_lang(lang)}/02-ai-chat.png", "name": "AI assistant"},
             {"@type": "ImageObject", "url": f"{SITE}/assets/screens/{screens_lang(lang)}/03-receipt-scan.png", "name": "Receipt scanning"},
             {"@type": "ImageObject", "url": f"{SITE}/assets/screens/{screens_lang(lang)}/04-analytics.png", "name": "Spending analytics"},
             {"@type": "ImageObject", "url": f"{SITE}/assets/screens/{screens_lang(lang)}/05-budget-detail.png", "name": "Budget tracking"},
             {"@type": "ImageObject", "url": f"{SITE}/assets/screens/{screens_lang(lang)}/06-bank-import.png", "name": "Bank import"},
         ]},
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in t["faq"]]},
    ]}

def head(lang, langs, extra_css=""):
    t = C[lang]; url = SITE + lp(lang)
    alts = "".join(f'<link rel="alternate" hreflang="{bcp47(l)}" href="{SITE+lp(l)}">' for l in langs)
    alts += f'<link rel="alternate" hreflang="x-default" href="{SITE + (lp("en") if "en" in langs else lp(lang))}">'
    og = og_default(lang)
    return f"""<!DOCTYPE html><html lang="{bcp47(lang)}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(t['title'])}</title>
<meta name="description" content="{html.escape(t['desc'])}">
<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{bb.ICON_LINKS}
<meta property="og:type" content="website"><meta property="og:site_name" content="AI Budget Assistant">
<meta property="og:locale" content="{LOCALE[lang]}"><meta property="og:title" content="{html.escape(t['title'])}">
<meta property="og:description" content="{html.escape(t['desc'])}"><meta property="og:url" content="{url}"><meta property="og:image" content="{og}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{html.escape(t['title'])}">
<meta name="twitter:description" content="{html.escape(t['desc'])}"><meta name="twitter:image" content="{og}">
{alts}
<script type="application/ld+json">{json.dumps(jsonld(lang, langs), ensure_ascii=False)}</script>
<style>{CSS}{extra_css}</style></head><body>"""

def screens_lang(lang):
    """Whose screenshots a language's page shows. A language with no captured screenshots of its
    own (pt, br today) shows the English ones from /assets/screens/en/ rather than publishing a
    byte-for-byte copy under its own path. It switches over as soon as
    feature_graphics/by-language/<lang>/ exists."""
    return lang if os.path.isdir(os.path.join(FEAT, lang)) else "en"

_SHOT_DIMS = {}
def shot_dims(lang, shot):
    """Intrinsic (width, height) of the copied screenshot (copy_assets resizes to 540px wide),
    so the lightbox <img> can declare width/height and avoid cumulative layout shift (CLS)."""
    key = (lang, shot)
    if key not in _SHOT_DIMS:
        base = os.path.splitext(shot)[0]
        src = next((os.path.join(FEAT, L, base + ".jpg") for L in (lang, "en", "pl")
                    if os.path.exists(os.path.join(FEAT, L, base + ".jpg"))), None)
        if src:
            with Image.open(src) as im:
                w, h = im.size
            _SHOT_DIMS[key] = (540, round(h * 540 / w))
        else:
            _SHOT_DIMS[key] = (540, 1170)
    return _SHOT_DIMS[key]

DECK_CSS = """
.deck{padding:56px 0 48px;background:linear-gradient(180deg,#fff,#fffaf4 45%,#fff)}
.deck h2{text-align:center;font-size:30px;margin:0 0 8px}.deck .hint{margin-bottom:26px}
.deck-track{list-style:none;margin:0;padding:6px max(22px,calc((100% - 996px)/2)) 18px;display:flex;gap:18px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 max(22px,calc((100% - 996px)/2));position:relative;overscroll-behavior-x:contain}
.deck.js .deck-track{scrollbar-width:none}.deck.js .deck-track::-webkit-scrollbar{display:none}
.deck-track:focus-visible{outline:3px solid #F58320;outline-offset:2px}
.slide{flex:0 0 min(996px,calc(100% - 64px));scroll-snap-align:start;display:grid;grid-template-columns:1.1fr .9fr;align-items:center;gap:28px;padding:34px 40px;border:1px solid #f0e4d6;border-radius:24px;background:#fff;box-shadow:0 10px 30px rgba(180,83,9,.07);min-height:460px}
.slide:nth-child(4n+2){background:linear-gradient(135deg,#fff,#fff6ec)}.slide:nth-child(4n+3){background:linear-gradient(135deg,#fff,#f4f7ff)}.slide:nth-child(4n){background:linear-gradient(135deg,#fff,#f2fbf5)}
.s-n{display:block;color:#8a8a94;font-size:13px;font-weight:700;letter-spacing:.5px;margin-bottom:10px}
.s-k{display:inline-block;background:#fff3e6;color:#B45309;font-size:13px;font-weight:800;padding:4px 11px;border-radius:999px;margin-bottom:14px}
.slide h3{font-size:30px;line-height:1.2;margin:0 0 14px;letter-spacing:-.3px}.slide p{margin:0 0 16px;color:#3a3a42;font-size:17px}
.s-more{color:#B45309;font-weight:700;font-size:15px}
.s-vis{display:flex;justify-content:center}
.s-vis img{display:block;width:240px;height:auto;border-radius:26px;border:6px solid #1a1a1d;box-shadow:0 18px 40px rgba(0,0,0,.18);background:#1a1a1d}
.push-demo{width:100%;max-width:330px;display:flex;flex-direction:column;align-items:stretch;gap:12px}
.pd-n{background:rgba(30,30,34,.92);color:#fff;border-radius:18px;padding:14px 16px;box-shadow:0 14px 30px rgba(0,0,0,.2);font-size:14px;line-height:1.4}
.pd-n b{display:block;font-size:12px;color:#c9c9d1;font-weight:700;margin-bottom:3px}
.pd-a{align-self:center;color:#B45309;font-size:26px;line-height:1}
.pd-e{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #ececf0;border-radius:16px;padding:14px 16px;box-shadow:0 10px 24px rgba(0,0,0,.07)}
.pd-i{flex:0 0 40px;height:40px;border-radius:12px;background:#fff3e6;display:flex;align-items:center;justify-content:center;font-size:20px}
.pd-t{flex:1;min-width:0;font-size:14px;line-height:1.35}.pd-t b{display:block;font-size:15px;color:#1a1a1d}.pd-t span{color:#6b6b73}
.pd-t em{display:inline-block;font-style:normal;font-size:11px;font-weight:800;color:#1f9d55;background:#e9f8ef;border-radius:999px;padding:2px 8px;margin-top:4px}
.pd-m{font-weight:800;color:#1a1a1d;white-space:nowrap}
.deck-nav{display:none;align-items:center;justify-content:center;gap:14px;margin-top:8px}.deck.js .deck-nav{display:flex}
.deck-nav>button{width:44px;height:44px;border-radius:50%;border:1px solid #e3e3e8;background:#fff;font-size:20px;font-weight:700;color:#1a1a1d;cursor:pointer}
.deck-nav>button:disabled{opacity:.35;cursor:default}.deck-nav>button:focus-visible,.deck-dots button:focus-visible{outline:3px solid #F58320;outline-offset:2px}
.deck-dots{display:flex;gap:4px}.deck-dots button{width:24px;height:24px;border:0;padding:0;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center}
.deck-dots button:after{content:"";width:8px;height:8px;border-radius:999px;background:#d8d8de;transition:width .2s}
.deck-dots button[aria-current=true]:after{width:22px;background:#B45309}
@media(max-width:760px){.slide{grid-template-columns:1fr;align-content:start;padding:24px 20px;gap:18px;min-height:0;flex-basis:calc(100% - 40px)}.slide h3{font-size:23px}.slide p{font-size:16px}.deck h2{font-size:25px}.s-vis img{width:210px}.deck-track{gap:12px;padding-left:16px;padding-right:16px;scroll-padding:0 16px}}
@media(prefers-reduced-motion:reduce){.deck-dots button:after{transition:none}}
"""  # homepage only (head(..., extra_css=DECK_CSS)), so other landing pages do not change

DECK_JS = ("(function(){var d=document.querySelector('.deck');if(!d)return;var t=d.querySelector('.deck-track'),s=t.children,"
  "n=d.querySelector('.deck-dots'),p=d.querySelector('.deck-prev'),x=d.querySelector('.deck-next');d.classList.add('js');"
  "function cur(){var l=t.getBoundingClientRect().left+parseFloat(getComputedStyle(t).paddingLeft),c=0,m=1e9;"
  "for(var i=0;i<s.length;i++){var v=Math.abs(s[i].getBoundingClientRect().left-l);if(v<m){m=v;c=i}}return c}"
  "function go(i){i=Math.max(0,Math.min(s.length-1,i));t.scrollTo({left:s[i].offsetLeft-s[0].offsetLeft,"
  "behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}"
  "for(var i=0;i<s.length;i++){var b=document.createElement('button');b.type='button';"
  "b.setAttribute('aria-label',s[i].getAttribute('aria-label'));b.onclick=(function(k){return function(){go(k)}})(i);n.appendChild(b)}"
  "function upd(){var c=cur();for(var i=0;i<n.children.length;i++)n.children[i].setAttribute('aria-current',i==c?'true':'false');"
  "p.disabled=c==0;x.disabled=c==s.length-1}"
  "p.onclick=function(){go(cur()-1)};x.onclick=function(){go(cur()+1)};"
  "t.addEventListener('keydown',function(e){if(e.key=='ArrowRight'){e.preventDefault();go(cur()+1)}"
  "else if(e.key=='ArrowLeft'){e.preventDefault();go(cur()-1)}});"
  "var r;t.addEventListener('scroll',function(){cancelAnimationFrame(r);r=requestAnimationFrame(upd)},{passive:true});upd()})();")

def check_deck():
    """Fail the build when a language's deck differs from SLIDE_KEYS (count or order), or misses copy."""
    bad = {}
    for lang, d in DECK.items():
        keys = [sl[0] for sl in d["slides"]]
        if keys != SLIDE_KEYS:
            bad[lang] = keys
        for k in ("title", "sub", "label", "prev", "next", "more", "push"):
            if not d.get(k):
                bad[lang] = f"missing {k}"
    missing = [l for l in C if l not in DECK]
    if bad or missing:
        raise SystemExit(f"Homepage deck out of step with SLIDE_KEYS: {bad} missing languages: {missing}")

def deck_shots():
    """The screenshot files the deck shows (the 'push' slide is drawn in HTML/CSS)."""
    return {v for v in SLIDE_VISUALS.values() if v != "push"}

def deck_html(lang):
    """The homepage feature deck: a horizontal scroll-snap <ol> of slides. All copy is in the HTML
    (crawlable, works without JS); DECK_JS only adds the arrows, dots and arrow-key paging."""
    d = DECK[lang]; total = len(d["slides"]); items = ""
    for i, (key, kicker, title, body) in enumerate(d["slides"]):
        vis = SLIDE_VISUALS[key]
        if vis == "push":
            nt, nb, merch, cat, amt, badge = d["push"]
            visual = (f'<div class="push-demo" aria-hidden="true"><div class="pd-n"><b>{html.escape(nt)}</b>{html.escape(nb)}</div>'
                      f'<div class="pd-a">&darr;</div><div class="pd-e"><div class="pd-i">&#9749;</div>'
                      f'<div class="pd-t"><b>{html.escape(merch)}</b><span>{html.escape(cat)}</span><br><em>{html.escape(badge)}</em></div>'
                      f'<div class="pd-m">{html.escape(amt)}</div></div></div>')
        else:
            sl = screens_lang(lang); base = os.path.splitext(vis)[0]; iw, ih = shot_dims(lang, vis)
            visual = (f'<picture><source type="image/webp" srcset="{BASE}/assets/screens/{sl}/{base}.webp">'
                      f'<img loading="lazy" decoding="async" width="{iw}" height="{ih}" src="{BASE}/assets/screens/{sl}/{vis}" '
                      f'alt="{html.escape(title)} - AI Budget Assistant"></picture>')
        pair = SLIDE_MORE.get(key)
        more = (f'<a class="s-more" href="/blog/{lang}/{BLOG_IDX[(lang, pair)][0]}/">{html.escape(d["more"])} &rarr;</a>'
                if pair and (lang, pair) in BLOG_IDX else "")
        items += (f'<li class="slide" id="f-{key}" aria-roledescription="slide" aria-label="{i+1} / {total}">'
                  f'<div class="s-txt"><span class="s-n">{i+1} / {total}</span><span class="s-k">{html.escape(kicker)}</span>'
                  f'<h3>{html.escape(title)}</h3><p>{html.escape(body)}</p>{more}</div>'
                  f'<div class="s-vis">{visual}</div></li>')
    return (f'<section class="deck" aria-roledescription="carousel" aria-labelledby="deck-h"><div class="wrap">'
            f'<h2 id="deck-h">{html.escape(d["title"])}</h2><p class="hint">{html.escape(d["sub"])}</p></div>'
            f'<ol class="deck-track" tabindex="0" aria-label="{html.escape(d["label"])}">{items}</ol>'
            f'<div class="deck-nav"><button type="button" class="deck-prev" aria-label="{html.escape(d["prev"])}">&larr;</button>'
            f'<div class="deck-dots"></div><button type="button" class="deck-next" aria-label="{html.escape(d["next"])}">&rarr;</button></div>'
            f'</section><script>{DECK_JS}</script>')

def page(lang, langs):
    t = C[lang]
    blog = bb.blog_url(lang)
    langlinks = "".join(f'<a class="{"active" if l==lang else ""}" href="{lp(l)}" data-lang="{bcp47(l)}">{LANG_NAMES[l]}</a>' for l in langs)
    langmenu = f'<details class="langmenu"><summary><span class="lang-full">{LANG_NAMES[lang]}</span><span class="lang-short">{lang.upper()}</span> &#9662;</summary><div class="langlist">{langlinks}</div></details>'
    cards, lbs = "", ""
    for i, (h, p, shot) in enumerate(t["features"]):
        cid = f"cb{i+1}"
        iw, ih = shot_dims(lang, shot)
        cards += (f'<label class="card" for="{cid}"><div class="ic"><b>{i+1}</b></div>'
                  f'<h3>{html.escape(h)}</h3><p>{html.escape(p)}</p>'
                  f'<span class="see">{html.escape(t["see"])} &rarr;</span></label>')
        lbs += (f'<input class="lbcb" type="checkbox" id="{cid}">'
                f'<div class="lb"><label class="bg" for="{cid}"></label><label class="x" for="{cid}">&times;</label>'
                f'<picture><source type="image/webp" srcset="{BASE}/assets/screens/{screens_lang(lang)}/{os.path.splitext(shot)[0]}.webp">'
                f'<img loading="lazy" width="{iw}" height="{ih}" src="{BASE}/assets/screens/{screens_lang(lang)}/{shot}" alt="{html.escape(h)} - AI Budget Assistant"></picture></div>')
    faq = "".join(f'<div class="qa"><h3>{html.escape(q)}</h3><p>{html.escape(a)}</p></div>' for q, a in t["faq"])
    fb = "".join(
        f'<li><a href="/blog/{lang}/{BLOG_IDX[(lang, pr)][0]}/">{html.escape(BLOG_IDX[(lang, pr)][1])}</a></li>'
        for pr in FROM_BLOG_PAIRS if (lang, pr) in BLOG_IDX)
    fromblog_sec = (f'<section class="sec"><div class="wrap"><h2>{html.escape(FROM_BLOG_TITLE.get(lang, FROM_BLOG_TITLE["en"]))}</h2>'
                    f'<ul class="fromblog">{fb}</ul></div></section>') if fb else ""
    return (head(lang, langs, DECK_CSS)
        + f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
          f'<nav class="nav">{langmenu}<a href="{blog}">{t["nav_blog"]}</a>'
          f'<a class="btn p" href="{app_url("nav", lang)}">{t["nav_login"]}</a></nav></div></header><main>'
        + f'<section class="hero"><div class="wrap"><h1>{html.escape(t["hero_h1"])}</h1>'
          f'<p>{html.escape(t["hero_sub"])}</p><a class="btn p" href="{app_url('hero', lang)}">{t["cta_primary"]}</a>'
          f'<a class="btn s" href="{play_url("hero", lang)}">{t["cta_secondary"]}</a></div></section>'
        + deck_html(lang)
        + f'<section class="sec intro"><div class="wrap"><h2>{html.escape(t["intro_title"])}</h2>'
          f'<p>{html.escape(t["intro"])}</p></div></section>'
        + f'<section class="sec"><div class="wrap"><h2>{html.escape(t["features_title"])}</h2>'
          f'<p class="hint">{html.escape(t["features_hint"])}</p><div class="grid">{cards}</div></div></section>'
        + f'<section class="sec"><div class="wrap"><h2>{html.escape(t["faq_title"])}</h2><div class="faq">{faq}</div></div></section>'
        + fromblog_sec
        + f'<div class="blogcta"><a href="{blog}">{t["blog_cta"]} &rarr;</a></div>'
        + f'<section class="band"><div class="wrap"><h2>{html.escape(t["cta_band"])}</h2>'
          f'<a class="btn p" href="{app_url("band", lang)}">{t["cta_band_btn"]}</a></div></section></main>'
        + footer_html(lang)
        + lbs + consent_html(lang) + '</body></html>')

# Favicons. The apex had none: /favicon.ico 404'd and no page declared an icon, so Google showed a
# grey globe beside every result. Generated from the app's own launcher icon, so the search result,
# the Play listing and the installed app all show the same mark. Google wants a square icon whose
# side is a multiple of 48px; /favicon.ico sits at the root because browsers and crawlers request it
# there without reading any <link>. The <link> tags are bb.ICON_LINKS (one definition, all 3 sites).
APP_ICON_SRC = os.path.join(ROOT, "..", "..", "..", "apps", "mobile", "assets", "icon.png")

def write_favicons():
    icon = Image.open(APP_ICON_SRC).convert("RGB")
    icon.save(os.path.join(OUT, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
    icon.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, "apple-touch-icon.png"), optimize=True)
    for side in (48, 192):
        icon.resize((side, side), Image.LANCZOS).save(
            os.path.join(OUT, "assets", f"icon-{side}.png"), optimize=True)

def copy_assets(langs):
    shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(OUT, "assets"), dirs_exist_ok=True)
    write_favicons()
    for lang in sorted({screens_lang(l) for l in langs}):
        dst = os.path.join(OUT, "assets", "screens", lang)
        os.makedirs(dst, exist_ok=True)
        for shot in {s for _, _, s in C[lang]["features"]} | deck_shots():
            base = os.path.splitext(shot)[0]
            src = next((os.path.join(FEAT, L, base + ".jpg") for L in (lang, "en", "pl")
                        if os.path.exists(os.path.join(FEAT, L, base + ".jpg"))), None)
            if not src:
                print("  MISSING screenshot:", lang, shot); continue
            img = Image.open(src).convert("RGB")
            nw = 540; nh = round(img.height * nw / img.width)
            small = img.resize((nw, nh), Image.LANCZOS)
            small.save(os.path.join(dst, shot), "PNG", optimize=True)
            # The lightbox serves this WebP through <picture>; the PNG stays as the fallback and as
            # the URL the image sitemap and the SoftwareApplication screenshots cite.
            small.save(os.path.join(dst, base + ".webp"), "WEBP", quality=82, method=6)

def legal_page(lang, kind):
    L = "pl" if lang == "pl" else "en"
    body = open(os.path.join(LEGAL_DIR, L, kind + ".html"), encoding="utf-8").read()
    title, meta = LEGAL_TITLES[kind][L], LEGAL_DESC[kind][L]
    self_url = priv_url(lang) if kind == "privacy" else terms_url(lang)
    url = SITE + self_url
    pl_path = "/privacy/" if kind == "privacy" else "/terms/"
    en_path = "/en/privacy/" if kind == "privacy" else "/en/terms/"
    alts = [("pl", SITE + pl_path), ("en", SITE + en_path), ("x-default", SITE + en_path)]
    alt_tags = "".join(f'<link rel="alternate" hreflang="{bcp47(hl)}" href="{href}">' for hl, href in alts)
    return (f'<!DOCTYPE html><html lang="{bcp47(lang)}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{html.escape(title)}</title><meta name="description" content="{html.escape(meta)}">'
            f'<link rel="canonical" href="{url}"><meta name="robots" content="{ROBOTS}">{alt_tags}{bb.ICON_LINKS}'
            f'<style>{CSS}</style></head><body>'
            f'<header><div class="wrap"><a class="brand" href="{lp(lang)}">AI <span>Budget</span> Assistant</a>'
            f'<nav class="nav"><a class="btn p" href="{app_url("nav", lang)}">{C[lang]["nav_login"]}</a></nav></div></header>'
            f'<main class="wrap legal">{body}</main>'
            + footer_html(lang) + consent_html(lang) + '</body></html>')

# Per-language intro line for a llms-full-<lang>.txt mirror (ABA GEO follow-up). English
# stays the canonical `llms-full.txt` (unchanged filename/content-shape, referenced from
# llms.txt) so nothing that already links to it breaks; these are ADDITIVE siblings only,
# picked for markets where AEO/GEO coverage was requested (DE/NL/PL/RU) rather than all 9,
# to keep this a bounded, reviewable change -- add more languages here later the same way.
LLMS_FULL_INTRO = {
    "en": ("English", "English markdown mirror of the ai-budget.pl blog and help center, for AI "
           "answer engines. See llms.txt for the product summary."),
    "de": ("Deutsch", "Deutschsprachiger Markdown-Spiegel des ai-budget.pl-Blogs und -Hilfecenters, "
           "für KI-Antwortmaschinen. Siehe llms.txt für die Produktzusammenfassung (Englisch)."),
    "nl": ("Nederlands", "Nederlandstalige markdown-spiegel van de ai-budget.pl blog en het "
           "helpcentrum, voor AI-antwoordmachines. Zie llms.txt voor de productsamenvatting (Engels)."),
    "pl": ("Polski", "Polskojęzyczne lustro markdown bloga i centrum pomocy ai-budget.pl, dla "
           "silników odpowiedzi AI. Podsumowanie produktu (po angielsku) w llms.txt."),
    "ru": ("Русский", "Зеркало "
           "в markdown блога и центра "
           "помощи ai-budget.pl на русском "
           "языке, для AI-поисковых "
           "систем. Краткое описание "
           "продукта (на английском) "
           "в llms.txt."),
    "es": ("Español", "Espejo en markdown del blog y el centro de ayuda de ai-budget.pl en "
           "español, para motores de respuesta de IA. Consulta llms.txt para el resumen del "
           "producto (en inglés)."),
    "fr": ("Français", "Miroir markdown en français du blog et du centre d'aide ai-budget.pl, "
           "pour les moteurs de réponse IA. Voir llms.txt pour le résumé du produit (en "
           "anglais)."),
    "ua": ("Українська", "Дзеркало у форматі markdown блогу та центру допомоги ai-budget.pl "
           "українською мовою, для AI-пошукових систем. Короткий опис продукту (англійською) "
           "в llms.txt."),
    "be": ("Беларуская", "Люстэрка ў фармаце markdown блога і цэнтра дапамогі ai-budget.pl на "
           "беларускай мове, для AI-пошукавых сістэм. Кароткае апісанне прадукту (на "
           "англійскай) у llms.txt."),
    # pt/br mirrors carry the help center and the pt/br blog articles.
    "pt": ("Português (Portugal)", "Espelho em markdown do blogue e do centro de ajuda do ai-budget.pl em português "
           "europeu, para motores de resposta de IA. Consulte o llms.txt para o resumo do produto "
           "(em inglês)."),
    "br": ("Português (Brasil)", "Espelho em markdown do blog e da central de ajuda do ai-budget.pl em português "
           "do Brasil, para mecanismos de resposta de IA. Veja o llms.txt para o resumo do produto "
           "(em inglês)."),
}
# Languages that get a llms-full-<lang>.txt sibling, beyond the canonical English one.
LLMS_FULL_LANGS = ["de", "nl", "pl", "ru", "es", "fr", "ua", "be", "pt", "br"]

# The ONE English feature list (ABA-674). llms.txt renders it under "## Key Features", the
# SoftwareApplication featureList is this plus two product facts, and every
# LLMS_TXT_I18N[<lang>]["features"] translates it item for item -- check_feature_lists() fails
# the build when a translation has a different length. They used to be three hand-kept copies
# that drifted (ABA-638), and a shipped feature went missing from all of them (ABA-672). Check a
# claim against the wiki before adding it, never list a flag-gated-off feature, and never name
# the AI model. A new item goes at the same index in all nine lists.
FEATURES_EN = [
    "Voice expense capture: log expenses by speaking naturally, transcribed by AI",
    "Receipt scanning: photograph a receipt to extract amount, merchant and category via OCR",
    "Bank notification capture: Android app intercepts bank push notifications and creates expenses on-device (40+ European banks, no credentials required)",
    "Bank import: CSV and PDF statements from Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; statements from any other bank are read by the AI import",
    "Migration from Monefy, Wallet by BudgetBakers and Money Manager, keeping your own categories",
    "Bill splitting: friends get a guest link with their share, no app install needed",
    "Trip wallet: temporary shared account with multi-way splits and settle-up",
    "Shared expense groups (flat, trip, groceries): friends without an account join from a browser link, see who owes whom and settle up",
    "Shared shopping lists",
    "Personal inflation index and Inflation Shield from your own receipt prices",
    "Financial Wrapped: a year-in-review card deck",
    "Debt tracking with due-date reminders",
    "Exchange-rate alerts",
    "AI chat assistant: ask financial questions and give commands in natural language",
    "Shared family accounts with owner/editor/viewer roles and live activity feed",
    "Group purchase voting and approval workflows",
    "Category budgets with history, alerts and period tracking",
    "Savings goals with contribution log",
    "Subscription manager with renewal reminders and auto-charge simulation",
    "Telegram, WhatsApp and Slack bots",
    "Offline-first architecture; optional end-to-end encryption",
    "Safe-to-spend engine: daily spendable amount from balance minus upcoming obligations",
    "Anomaly detection: duplicate charges, price increases, spending spikes",
    "Receipt category split: a supermarket receipt's line items are split across expense categories",
    "Two-level categories: subcategories roll up into their parent category's budget",
    "Expense map: expenses placed on a map from the receipt address, a manual pin or GPS",
    "Real Salary: whether your pay keeps up with your own personal inflation",
    "Weekly voice digest of your spending from the Telegram, WhatsApp or Slack bot (opt-in)",
    "Totals of bottle deposits paid and discounts received, from scanned receipts",
    "MCP connector for AI assistants: after your consent it reads expenses with receipt items, incomes, budgets, debts, shopping lists and savings goals; read-only by default, it can change expenses, incomes and shopping lists only if you allow it, for assistants that support custom MCP connectors (https://api.ai-budget.pl/mcp)",
]

# Localized llms-<lang>.txt manifests (product summary, mirrors the canonical English
# llms.txt written inline in build()). ADDITIVE ONLY: the English llms.txt is untouched by
# this dict/function, so a mistake here cannot regress the file every crawler already
# reads. Section headers (## Product / ## Key Features / ## Documentation / ## Links) stay
# in English on purpose, matching the "# Blog" / "# Help center" headers LLMS_FULL_INTRO's
# mirrors already keep untranslated -- only the prose that carries product information is
# localized. Feature-bullet wording reuses terms already established on this site (the
# DE/NL blog articles' own vocabulary: "Bankauszug-Import", "Bankafschrift importeren",
# etc.) rather than inventing fresh translations.
LLMS_TXT_I18N = {
    "de": {
        "tagline": "Kostenlose KI-gestützte Haushaltsbuch-App für Einzelpersonen und Familien. "
                   "Erfasse Ausgaben per Sprache oder Kassenbon-Foto, plane Budgets und Sparziele, "
                   "verwalte Abos, importiere Bankauszüge und führe gemeinsam in Echtzeit "
                   "Haushaltsbuch. Mehrwährungsfähig, 11 Sprachen, Android und Web.",
        "name_label": "Name", "launched_label": "Start", "pricing_label": "Preise",
        "platforms_label": "Plattformen", "languages_label": "Sprachen", "currencies_label": "Währungen",
        "pricing_value": "Kostenloser Kern; Pro- und Business-Abo",
        "features": [
            "Spracherfassung von Ausgaben: Ausgaben durch natürliches Sprechen erfassen, per KI transkribiert",
            "Kassenbon-Scan: einen Kassenbon fotografieren, um Betrag, Händler und Kategorie per OCR zu erkennen",
            "Bank-Benachrichtigungs-Erfassung: Die Android-App liest Bank-Push-Benachrichtigungen mit und legt Ausgaben direkt auf dem Gerät an (40+ europäische Banken, keine Zugangsdaten nötig)",
            "Bankauszug-Import: CSV- und PDF-Auszüge von Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; Auszüge anderer Banken liest der KI-Import",
            "Umzug von Monefy, Wallet by BudgetBakers und Money Manager mit den eigenen Kategorien",
            "Rechnung teilen: Freunde erhalten einen Gast-Link mit ihrem Anteil, ohne die App zu installieren",
            "Reisekasse: gemeinsames Konto auf Zeit mit Aufteilung und Abrechnung",
            "Gemeinsame Ausgabengruppen (WG, Reise, Einkäufe): Freunde ohne Konto machen per Browser-Link mit, sehen, wer wem was schuldet, und gleichen ab",
            "Gemeinsame Einkaufslisten",
            "Persönlicher Inflationsindex und Inflation Shield aus den eigenen Kassenbon-Preisen",
            "Financial Wrapped: Jahresrückblick in Karten",
            "Schulden verfolgen mit Fälligkeitserinnerungen",
            "Wechselkurs-Alarme",
            "KI-Chat-Assistent: Finanzfragen stellen und Befehle in normaler Sprache geben",
            "Geteilte Familienkonten mit Rollen (Inhaber/Bearbeiter/Betrachter) und Live-Aktivitätsfeed",
            "Gemeinsame Kaufanfragen mit Abstimmung und Freigabe",
            "Kategorie-Budgets mit Verlauf, Warnungen und Zeitraum-Tracking",
            "Sparziele mit Beitragsverlauf",
            "Abonnement-Manager mit Verlängerungserinnerungen und Abbuchungssimulation",
            "Telegram-, WhatsApp- und Slack-Bots",
            "Offline-first-Architektur; optionale Ende-zu-Ende-Verschlüsselung",
            "Safe-to-Spend-Rechner: täglich verfügbarer Betrag aus Kontostand minus anstehenden Verpflichtungen",
            "Anomalie-Erkennung: doppelte Abbuchungen, Preiserhöhungen, Ausgabenspitzen",
            "Kassenbon-Aufteilung nach Kategorien: die Positionen eines Supermarkt-Bons werden auf Ausgabenkategorien verteilt",
            "Zweistufige Kategorien: Unterkategorien fließen in das Budget der Oberkategorie ein",
            "Ausgabenkarte: Ausgaben auf der Karte, aus der Bon-Adresse, einer manuellen Markierung oder GPS",
            "Realgehalt: ob dein Gehalt mit deiner persönlichen Inflation Schritt hält",
            "Wöchentliche Sprachzusammenfassung deiner Ausgaben über den Telegram-, WhatsApp- oder Slack-Bot (optional)",
            "Summen gezahlter Flaschenpfänder und erhaltener Rabatte aus gescannten Kassenbons",
            "MCP-Connector für KI-Assistenten: liest nach deiner Zustimmung Ausgaben mit Bonpositionen, Einnahmen, Budgets, Schulden, Einkaufslisten und Sparziele; standardmäßig nur Lesezugriff, Änderungen an Ausgaben, Einnahmen und Einkaufslisten nur, wenn du sie erlaubst, für Assistenten mit Unterstützung für eigene MCP-Connectors (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "Anleitungen zu Haushaltsbuch, Ausgaben-Tracking und Sparen in 9 Sprachen",
        "help_desc": "so nutzt du jede Funktion der App",
        "pricing_desc": "Kostenlos-, Pro- und Business-Tarif",
        "full_desc": "deutschsprachiges Markdown-Spiegel von Blog und Hilfecenter",
        "full_en_note": "Englische Version",
        "webapp_desc": "in AI Budget Assistant im Browser anmelden und nutzen",
        "play_desc": "Android-App",
        "company_desc": "das Unternehmen hinter der App",
        "sitemap_desc": "alle indexierbaren URLs",
    },
    "nl": {
        "tagline": "Gratis AI-gestuurde budget-app voor individuen en gezinnen. Leg uitgaven vast "
                   "via spraak of een foto van het bonnetje, plan budgetten en spaardoelen, beheer "
                   "abonnementen, importeer bankafschriften en budgetteer samen in realtime. "
                   "Meerdere valuta, 11 talen, Android en web.",
        "name_label": "Naam", "launched_label": "Gelanceerd", "pricing_label": "Prijzen",
        "platforms_label": "Platforms", "languages_label": "Talen", "currencies_label": "Valuta",
        "pricing_value": "Gratis kern; Pro- en Business-abonnement",
        "features": [
            "Spraakinvoer van uitgaven: uitgaven vastleggen door natuurlijk te spreken, getranscribeerd door AI",
            "Bonnetjes scannen: fotografeer een bonnetje om bedrag, winkel en categorie via OCR te herkennen",
            "Bankmelding-detectie: de Android-app leest bank-pushmeldingen mee en maakt uitgaven op het toestel zelf aan (40+ Europese banken, geen inloggegevens nodig)",
            "Bankimport: CSV- en PDF-afschriften van Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; afschriften van andere banken leest de AI-import",
            "Overstappen van Monefy, Wallet by BudgetBakers en Money Manager met je eigen categorieën",
            "Rekening delen: vrienden krijgen een gastlink met hun deel, zonder de app te installeren",
            "Reisportemonnee: tijdelijke gedeelde rekening met verdeling en verrekening",
            "Gedeelde uitgavengroepen (huis, reis, boodschappen): vrienden zonder account doen mee via een browserlink, zien wie wie wat schuldig is en rekenen af",
            "Gedeelde boodschappenlijsten",
            "Persoonlijke inflatie-index en Inflation Shield op basis van je eigen bonprijzen",
            "Financial Wrapped: jaaroverzicht in kaarten",
            "Schulden bijhouden met herinneringen op de vervaldatum",
            "Wisselkoersalarmen",
            "AI-chatassistent: stel financiële vragen en geef opdrachten in gewone taal",
            "Gedeelde gezinsaccounts met rollen (eigenaar/bewerker/kijker) en live activiteitenfeed",
            "Gezamenlijke aankoopverzoeken met stemmen en goedkeuring",
            "Categoriebudgetten met geschiedenis, meldingen en periode-tracking",
            "Spaardoelen met bijdragegeschiedenis",
            "Abonnementenbeheerder met verlengingsherinneringen en incasso-simulatie",
            "Telegram-, WhatsApp- en Slack-bots",
            "Offline-first-architectuur; optionele end-to-end-encryptie",
            "Safe-to-spend-motor: dagelijks besteedbaar bedrag op basis van saldo minus aankomende verplichtingen",
            "Anomaliedetectie: dubbele afschrijvingen, prijsstijgingen, uitgavenpieken",
            "Bon opsplitsen per categorie: de regels van een supermarktbon worden over uitgavencategorieën verdeeld",
            "Categorieën op twee niveaus: subcategorieën tellen mee in het budget van de hoofdcategorie",
            "Uitgavenkaart: uitgaven op de kaart, vanuit het adres op de bon, een handmatige pin of gps",
            "Echt salaris: of je loon je persoonlijke inflatie bijhoudt",
            "Wekelijkse gesproken samenvatting van je uitgaven via de Telegram-, WhatsApp- of Slack-bot (optioneel)",
            "Totalen van betaald statiegeld en ontvangen kortingen uit gescande bonnen",
            "MCP-connector voor AI-assistenten: leest na jouw toestemming uitgaven met bonregels, inkomsten, budgetten, schulden, boodschappenlijsten en spaardoelen; standaard alleen-lezen, uitgaven, inkomsten en boodschappenlijsten wijzigen kan alleen als je dat toestaat, voor assistenten die eigen MCP-connectors ondersteunen (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "gidsen over budgetteren, uitgaven bijhouden en sparen in 9 talen",
        "help_desc": "hoe je elke functie van de app gebruikt",
        "pricing_desc": "Gratis, Pro en Business",
        "full_desc": "Nederlandstalige markdown-spiegel van blog en helpcentrum",
        "full_en_note": "Engelse versie",
        "webapp_desc": "log in en gebruik AI Budget Assistant in de browser",
        "play_desc": "Android-app",
        "company_desc": "het bedrijf achter de app",
        "sitemap_desc": "alle indexeerbare URL's",
    },
    "pl": {
        "tagline": "Darmowa aplikacja budżetowa oparta na AI dla osób i rodzin. Dodawaj wydatki "
                   "głosem lub zdjęciem paragonu, planuj budżety i cele oszczędnościowe, zarządzaj "
                   "subskrypcjami, importuj wyciągi bankowe i prowadź wspólny budżet w czasie "
                   "rzeczywistym. Wiele walut, 11 języków, Android i przeglądarka.",
        "name_label": "Nazwa", "launched_label": "Premiera", "pricing_label": "Cena",
        "platforms_label": "Platformy", "languages_label": "Języki", "currencies_label": "Waluty",
        "pricing_value": "darmowy rdzeń; plany Pro i Business",
        "features": [
            "Dodawanie wydatków głosem: rejestruj wydatki, mówiąc naturalnie - AI transkrybuje i kategoryzuje",
            "Skanowanie paragonów: zrób zdjęcie paragonu, aby OCR odczytał kwotę, sprzedawcę i kategorię",
            "Wykrywanie powiadomień bankowych: aplikacja na Androida odczytuje powiadomienia push z banku i tworzy wydatki lokalnie na urządzeniu (40+ europejskich banków, bez podawania danych logowania)",
            "Import wyciągów bankowych: pliki CSV i PDF z Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; wyciągi z innych banków odczytuje import AI",
            "Przeprowadzka z Monefy, Wallet by BudgetBakers i Money Manager razem z własnymi kategoriami",
            "Dzielenie rachunku: znajomi dostają link gościa ze swoją częścią, bez instalowania aplikacji",
            "Portfel wyjazdowy: tymczasowe wspólne konto z podziałem kosztów i rozliczeniem",
            "Wspólne grupy wydatków (mieszkanie, wyjazd, zakupy): znajomi bez konta dołączają przez link w przeglądarce, widzą, kto komu ile winien, i się rozliczają",
            "Wspólne listy zakupów",
            "Osobisty wskaźnik inflacji i Tarcza antyinflacyjna z cen z własnych paragonów",
            "Financial Wrapped: podsumowanie roku w kartach",
            "Śledzenie długów z przypomnieniami o terminie",
            "Alerty kursów walut",
            "Asystent czatu AI: zadawaj pytania finansowe i wydawaj polecenia zwykłym językiem",
            "Wspólne konta rodzinne z rolami (właściciel/edytor/obserwator) i kanałem aktywności na żywo",
            "Głosowanie nad wspólnymi zakupami i zatwierdzanie",
            "Budżety kategorii z historią, alertami i śledzeniem okresu",
            "Cele oszczędnościowe z historią wpłat",
            "Menedżer subskrypcji z przypomnieniami o odnowieniu i symulacją obciążenia",
            "Boty na Telegramie, WhatsApp i Slacku",
            "Architektura offline-first; opcjonalne szyfrowanie end-to-end",
            "Silnik Safe-to-Spend: dzienna kwota do wydania na podstawie salda pomniejszonego o nadchodzące zobowiązania",
            "Wykrywanie anomalii: podwójne obciążenia, podwyżki cen, skoki wydatków",
            "Podział paragonu na kategorie: pozycje paragonu ze sklepu trafiają do różnych kategorii wydatków",
            "Kategorie dwupoziomowe: podkategorie wliczają się do budżetu kategorii nadrzędnej",
            "Mapa wydatków: wydatki na mapie, z adresu na paragonie, ręcznej pinezki lub GPS",
            "Realna pensja: czy twoja pensja nadąża za twoją osobistą inflacją",
            "Cotygodniowe podsumowanie głosowe wydatków od bota w Telegramie, WhatsAppie lub Slacku (opcjonalne)",
            "Sumy zapłaconych kaucji za butelki i otrzymanych rabatów z zeskanowanych paragonów",
            "Konektor MCP dla asystentów AI: po Twojej zgodzie czyta wydatki z pozycjami paragonów, przychody, budżety, długi, listy zakupów i cele oszczędnościowe; domyślnie tylko do odczytu, wydatki, przychody i listy zakupów zmienia tylko wtedy, gdy na to zezwolisz, dla asystentów obsługujących własne konektory MCP (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "poradniki o budżetowaniu, kontroli wydatków i oszczędzaniu w 9 językach",
        "help_desc": "jak korzystać z każdej funkcji aplikacji",
        "pricing_desc": "Darmowy, Pro i Business",
        "full_desc": "polskojęzyczne lustro bloga i centrum pomocy",
        "full_en_note": "wersja angielska",
        "webapp_desc": "zaloguj się i korzystaj z AI Budget Assistant w przeglądarce",
        "play_desc": "aplikacja na Androida",
        "company_desc": "firma stojąca za aplikacją",
        "sitemap_desc": "wszystkie indeksowalne adresy URL",
    },
    "ru": {
        "tagline": "Бесплатное AI-приложение для ведения бюджета — для отдельных пользователей и семей. Добавляйте расходы голосом или фото чека, планируйте бюджеты и накопительные цели, управляйте подписками, импортируйте банковские выписки и ведите общий бюджет в реальном времени. Мультивалютность, 11 языков, Android и веб.",
        "name_label": "Название", "launched_label": "Запуск",
        "pricing_label": "Цена", "platforms_label": "Платформы",
        "languages_label": "Языки", "currencies_label": "Валюты",
        "pricing_value": "бесплатное ядро; тарифы Pro и Business",
        "features": [
            "Голосовой ввод расходов: добавляйте расходы, просто произнося их вслух — AI распознаёт и категоризирует",
            "Сканирование чеков: сфотографируйте чек, чтобы OCR распознал сумму, продавца и категорию",
            "Распознавание банковских уведомлений: приложение на Android перехватывает push-уведомления банка и создаёт расход прямо на устройстве (40+ европейских банков, без ввода логина и пароля)",
            "Импорт банковских выписок: файлы CSV и PDF из Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; выписки других банков читает AI-импорт",
            "Переезд из Monefy, Wallet by BudgetBakers и Money Manager вместе со своими категориями",
            "Разделение счёта: друзья получают гостевую ссылку со своей долей, без установки приложения",
            "Кошелёк поездки: временный общий счёт с разделением расходов и взаиморасчётом",
            "Общие группы расходов (квартира, поездка, продукты): друзья без аккаунта участвуют по ссылке в браузере, видят, кто кому должен, и рассчитываются",
            "Общие списки покупок",
            "Личный индекс инфляции и Inflation Shield по ценам из ваших чеков",
            "Financial Wrapped: итоги года в карточках",
            "Учёт долгов с напоминаниями о сроке",
            "Оповещения о курсе валют",
            "AI-чат-ассистент: задавайте финансовые вопросы и отдавайте команды обычным языком",
            "Общие семейные счета с ролями (владелец/редактор/наблюдатель) и лентой активности в реальном времени",
            "Голосование за групповые покупки и их одобрение",
            "Бюджеты по категориям с историей, оповещениями и отслеживанием периода",
            "Накопительные цели с историей взносов",
            "Менеджер подписок с напоминаниями о продлении и симуляцией автосписания",
            "Боты в Telegram, WhatsApp и Slack",
            "Офлайн-архитектура; сквозное шифрование по желанию",
            "Safe-to-Spend: сколько можно потратить сегодня, исходя из баланса за вычетом предстоящих обязательств",
            "Обнаружение аномалий: повторные списания, рост цен, всплески расходов",
            "Разбивка чека по категориям: позиции чека из магазина распределяются по категориям расходов",
            "Двухуровневые категории: подкатегории входят в бюджет родительской категории",
            "Карта расходов: расходы на карте, по адресу из чека, ручной метке или GPS",
            "Реальная зарплата: успевает ли ваша зарплата за вашей личной инфляцией",
            "Еженедельная голосовая сводка расходов от бота в Telegram, WhatsApp или Slack (по желанию)",
            "Суммы уплаченных залогов за бутылки и полученных скидок из отсканированных чеков",
            "MCP-коннектор для ИИ-ассистентов: после вашего согласия читает расходы с позициями чеков, доходы, бюджеты, долги, списки покупок и цели накоплений; по умолчанию только чтение, менять расходы, доходы и списки покупок может, только если вы разрешите, для ассистентов с поддержкой собственных MCP-коннекторов (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "статьи о бюджете, учёте расходов и накоплениях на 9 языках",
        "help_desc": "как пользоваться каждой функцией приложения",
        "pricing_desc": "бесплатный, Pro и Business",
        "full_desc": "зеркало блога и центра помощи на русском языке",
        "full_en_note": "английская версия",
        "webapp_desc": "войдите и пользуйтесь AI Budget Assistant в браузере",
        "play_desc": "приложение для Android",
        "company_desc": "компания, стоящая за приложением",
        "sitemap_desc": "все индексируемые URL",
    },
    "es": {
        "tagline": "Aplicación de presupuesto gratuita con IA para personas y familias. Registra "
                   "gastos por voz o foto del recibo, planifica presupuestos y metas de ahorro, "
                   "gestiona suscripciones, importa extractos bancarios y lleva un presupuesto "
                   "compartido en tiempo real. Múltiples divisas, 11 idiomas, Android y web.",
        "name_label": "Nombre", "launched_label": "Lanzamiento", "pricing_label": "Precio",
        "platforms_label": "Plataformas", "languages_label": "Idiomas", "currencies_label": "Divisas",
        "pricing_value": "Núcleo gratuito; planes Pro y Business",
        "features": [
            "Registro de gastos por voz: registra un gasto hablando de forma natural, transcrito por IA",
            "Escaneo de recibos: fotografía un recibo para extraer el importe, el comercio y la categoría mediante OCR",
            "Detección de notificaciones bancarias: la app de Android lee las notificaciones push del banco y crea el gasto directamente en el dispositivo (40+ bancos europeos, sin credenciales)",
            "Importación de extractos bancarios: archivos CSV y PDF de Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; los de otros bancos los lee la importación con IA",
            "Cambio desde Monefy, Wallet by BudgetBakers y Money Manager conservando tus categorías",
            "Dividir cuentas: tus amigos reciben un enlace de invitado con su parte, sin instalar la app",
            "Monedero de viaje: cuenta compartida temporal con reparto de gastos y liquidación",
            "Grupos de gastos compartidos (piso, viaje, compras): amigos sin cuenta participan desde un enlace en el navegador, ven quién debe a quién y liquidan",
            "Listas de la compra compartidas",
            "Índice de inflación personal e Inflation Shield con los precios de tus propios tickets",
            "Financial Wrapped: resumen del año en tarjetas",
            "Seguimiento de deudas con recordatorios de vencimiento",
            "Alertas de tipo de cambio",
            "Asistente de chat con IA: haz preguntas financieras y da órdenes en lenguaje natural",
            "Cuentas familiares compartidas con roles (propietario/editor/observador) y un feed de actividad en tiempo real",
            "Votación y aprobación de compras en grupo",
            "Presupuestos por categoría con historial, alertas y seguimiento por periodo",
            "Metas de ahorro con historial de aportaciones",
            "Gestor de suscripciones con recordatorios de renovación y simulación de cobro",
            "Bots de Telegram, WhatsApp y Slack",
            "Arquitectura offline-first; cifrado de extremo a extremo opcional",
            "Motor Safe-to-Spend: cuánto puedes gastar hoy según el saldo menos las obligaciones próximas",
            "Detección de anomalías: cargos duplicados, subidas de precio, picos de gasto",
            "División del ticket por categorías: las líneas de un ticket del súper se reparten entre categorías de gasto",
            "Categorías de dos niveles: las subcategorías cuentan en el presupuesto de su categoría principal",
            "Mapa de gastos: gastos en el mapa, desde la dirección del ticket, un pin manual o el GPS",
            "Salario real: si tu sueldo sigue el ritmo de tu inflación personal",
            "Resumen semanal de tus gastos por voz desde el bot de Telegram, WhatsApp o Slack (opcional)",
            "Totales de depósitos de envases pagados y descuentos obtenidos, a partir de tickets escaneados",
            "Conector MCP para asistentes de IA: tras tu consentimiento lee gastos con las líneas de los tickets, ingresos, presupuestos, deudas, listas de la compra y metas de ahorro; por defecto solo lectura, cambia gastos, ingresos y listas de la compra solo si lo permites, para asistentes que admiten conectores MCP personalizados (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "guías sobre presupuesto, control de gastos y ahorro en 9 idiomas",
        "help_desc": "cómo usar cada función de la app",
        "pricing_desc": "Gratis, Pro y Business",
        "full_desc": "espejo en markdown del blog y el centro de ayuda en español",
        "full_en_note": "versión en inglés",
        "webapp_desc": "inicia sesión y usa AI Budget Assistant en el navegador",
        "play_desc": "app para Android",
        "company_desc": "la empresa detrás de la app",
        "sitemap_desc": "todas las URL indexables",
    },
    "fr": {
        "tagline": "Application de budget gratuite propulsée par l'IA pour particuliers et "
                   "familles. Enregistrez vos dépenses par la voix ou en photographiant un "
                   "ticket de caisse, planifiez budgets et objectifs d'épargne, gérez vos "
                   "abonnements, importez vos relevés bancaires et gérez un budget partagé en "
                   "temps réel. Multidevises, 11 langues, Android et web.",
        "name_label": "Nom", "launched_label": "Lancement", "pricing_label": "Tarifs",
        "platforms_label": "Plateformes", "languages_label": "Langues", "currencies_label": "Devises",
        "pricing_value": "Cœur gratuit ; formules Pro et Business",
        "features": [
            "Saisie vocale des dépenses : enregistrez une dépense en parlant naturellement, transcrite par l'IA",
            "Scan de tickets de caisse : photographiez un ticket pour en extraire le montant, le commerçant et la catégorie par OCR",
            "Détection des notifications bancaires : l'appli Android lit les notifications push de la banque et crée la dépense directement sur l'appareil (40+ banques européennes, sans identifiants)",
            "Import de relevés bancaires : fichiers CSV et PDF de Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior ; ceux des autres banques sont lus par l'import IA",
            "Migration depuis Monefy, Wallet by BudgetBakers et Money Manager en gardant vos catégories",
            "Partage d'addition : vos amis reçoivent un lien invité avec leur part, sans installer l'appli",
            "Cagnotte de voyage : compte partagé temporaire avec répartition des dépenses et règlement",
            "Groupes de dépenses partagées (colocation, voyage, courses) : les amis sans compte participent depuis un lien dans le navigateur, voient qui doit quoi à qui et règlent",
            "Listes de courses partagées",
            "Indice d'inflation personnel et Inflation Shield à partir des prix de vos propres tickets",
            "Financial Wrapped : le bilan de l'année en cartes",
            "Suivi des dettes avec rappels d'échéance",
            "Alertes de taux de change",
            "Assistant de chat IA : posez des questions financières et donnez des commandes en langage naturel",
            "Comptes familiaux partagés avec des rôles (propriétaire/éditeur/observateur) et un fil d'activité en temps réel",
            "Vote et approbation des achats de groupe",
            "Budgets par catégorie avec historique, alertes et suivi par période",
            "Objectifs d'épargne avec historique des contributions",
            "Gestionnaire d'abonnements avec rappels de renouvellement et simulation de prélèvement",
            "Bots Telegram, WhatsApp et Slack",
            "Architecture offline-first ; chiffrement de bout en bout en option",
            "Moteur Safe-to-Spend : montant dépensable aujourd'hui à partir du solde moins les engagements à venir",
            "Détection d'anomalies : doublons de charges, hausses de prix, pics de dépenses",
            "Ventilation du ticket par catégorie : les lignes d'un ticket de supermarché sont réparties entre catégories de dépenses",
            "Catégories à deux niveaux : les sous-catégories comptent dans le budget de leur catégorie parente",
            "Carte des dépenses : dépenses placées sur une carte, depuis l'adresse du ticket, une épingle manuelle ou le GPS",
            "Salaire réel : votre salaire suit-il votre inflation personnelle",
            "Résumé vocal hebdomadaire de vos dépenses par le bot Telegram, WhatsApp ou Slack (sur demande)",
            "Totaux des consignes payées et des remises obtenues, à partir des tickets scannés",
            "Connecteur MCP pour assistants IA : avec votre accord, lit les dépenses avec les lignes des tickets, les revenus, les budgets, les dettes, les listes de courses et les objectifs d’épargne ; en lecture seule par défaut, ne modifie dépenses, revenus et listes de courses que si vous l’autorisez, pour les assistants qui prennent en charge les connecteurs MCP personnalisés (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "guides sur le budget, le suivi des dépenses et l'épargne en 9 langues",
        "help_desc": "comment utiliser chaque fonctionnalité de l'appli",
        "pricing_desc": "Gratuit, Pro et Business",
        "full_desc": "miroir markdown du blog et du centre d'aide en français",
        "full_en_note": "version anglaise",
        "webapp_desc": "connectez-vous et utilisez AI Budget Assistant dans le navigateur",
        "play_desc": "appli Android",
        "company_desc": "l'entreprise derrière l'appli",
        "sitemap_desc": "toutes les URL indexables",
    },
    "ua": {
        "tagline": "Безкоштовний AI-застосунок для ведення бюджету — для окремих користувачів і "
                   "родин. Додавайте витрати голосом або фото чека, плануйте бюджети та "
                   "накопичувальні цілі, керуйте підписками, імпортуйте банківські виписки та "
                   "ведіть спільний бюджет у реальному часі. Мультивалютність, 11 мов, Android і веб.",
        "name_label": "Назва", "launched_label": "Запуск", "pricing_label": "Ціна",
        "platforms_label": "Платформи", "languages_label": "Мови", "currencies_label": "Валюти",
        "pricing_value": "безкоштовне ядро; тарифи Pro та Business",
        "features": [
            "Голосове введення витрат: додавайте витрати, просто промовляючи їх — AI розпізнає й категоризує",
            "Сканування чеків: сфотографуйте чек, щоб OCR розпізнав суму, продавця і категорію",
            "Розпізнавання банківських сповіщень: застосунок на Android перехоплює push-сповіщення банку і створює витрату прямо на пристрої (40+ європейських банків, без введення логіна і пароля)",
            "Імпорт банківських виписок: файли CSV і PDF з Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; виписки інших банків читає AI-імпорт",
            "Переїзд з Monefy, Wallet by BudgetBakers і Money Manager разом із власними категоріями",
            "Розділення рахунку: друзі отримують гостьове посилання зі своєю часткою, без встановлення застосунку",
            "Гаманець подорожі: тимчасовий спільний рахунок з розподілом витрат і взаєморозрахунком",
            "Спільні групи витрат (квартира, подорож, продукти): друзі без акаунта долучаються за посиланням у браузері, бачать, хто кому винен, і розраховуються",
            "Спільні списки покупок",
            "Особистий індекс інфляції та Inflation Shield за цінами з ваших чеків",
            "Financial Wrapped: підсумки року в картках",
            "Облік боргів з нагадуваннями про строк",
            "Сповіщення про курс валют",
            "AI-чат-асистент: ставте фінансові питання та віддавайте команди звичайною мовою",
            "Спільні сімейні рахунки з ролями (власник/редактор/спостерігач) і стрічкою активності в реальному часі",
            "Голосування за групові покупки та їх схвалення",
            "Бюджети за категоріями з історією, сповіщеннями та відстеженням періоду",
            "Накопичувальні цілі з історією внесків",
            "Менеджер підписок з нагадуваннями про продовження та симуляцією автосписання",
            "Боти в Telegram, WhatsApp і Slack",
            "Офлайн-архітектура; наскрізне шифрування за бажанням",
            "Safe-to-Spend: скільки можна витратити сьогодні, виходячи з балансу за вирахуванням майбутніх зобов'язань",
            "Виявлення аномалій: повторні списання, зростання цін, сплески витрат",
            "Розподіл чека за категоріями: позиції чека з магазину розподіляються за категоріями витрат",
            "Дворівневі категорії: підкатегорії входять до бюджету батьківської категорії",
            "Карта витрат: витрати на карті, за адресою з чека, ручною міткою або GPS",
            "Реальна зарплата: чи встигає ваша зарплата за вашою особистою інфляцією",
            "Щотижневий голосовий підсумок витрат від бота в Telegram, WhatsApp або Slack (за бажанням)",
            "Суми сплачених застав за пляшки й отриманих знижок зі сканованих чеків",
            "MCP-конектор для ШІ-асистентів: після вашої згоди читає витрати з позиціями чеків, доходи, бюджети, борги, списки покупок і цілі заощаджень; типово лише читання, змінювати витрати, доходи та списки покупок може, лише якщо ви дозволите, для асистентів із підтримкою власних MCP-конекторів (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "статті про бюджет, облік витрат і накопичення на 9 мовах",
        "help_desc": "як користуватися кожною функцією застосунку",
        "pricing_desc": "безкоштовний, Pro та Business",
        "full_desc": "дзеркало блогу і центру допомоги українською мовою",
        "full_en_note": "англійська версія",
        "webapp_desc": "увійдіть і користуйтеся AI Budget Assistant у браузері",
        "play_desc": "застосунок для Android",
        "company_desc": "компанія, що стоїть за застосунком",
        "sitemap_desc": "усі індексовані URL",
    },
    "be": {
        "tagline": "Бясплатны дадатак для вядзення бюджэту на аснове ШІ — для асобных "
                   "карыстальнікаў і сем'яў. Дадавайце выдаткі голасам або фота чэка, плануйце "
                   "бюджэты і мэты па назапашванні, кіруйце падпіскамі, імпартуйце банкаўскія "
                   "выпіскі і вядзіце супольны бюджэт у рэальным часе. Розныя валюты, 11 моў, "
                   "Android і вэб.",
        "name_label": "Назва", "launched_label": "Запуск", "pricing_label": "Цана",
        "platforms_label": "Платформы", "languages_label": "Мовы", "currencies_label": "Валюты",
        "pricing_value": "бясплатнае ядро; тарыфы Pro і Business",
        "features": [
            "Галасавая фіксацыя выдаткаў: дадавайце выдаткі, проста прамаўляючы іх услых — ШІ распазнае і катэгарызуе",
            "Сканаванне чэкаў: сфатаграфуйце чэк, каб OCR распазнаў суму, прадаўца і катэгорыю",
            "Распазнаванне банкаўскіх апавяшчэнняў: дадатак на Android перахоплівае push-апавяшчэнні банка і стварае выдатак проста на прыладзе (40+ еўрапейскіх банкаў, без уводу логіна і пароля)",
            "Імпарт банкаўскіх выпісак: файлы CSV і PDF з Wise, mBank, PKO BP, ING, Millennium, Pekao, Revolut, Erste, Alior; выпіскі іншых банкаў чытае AI-імпарт",
            "Пераезд з Monefy, Wallet by BudgetBakers і Money Manager разам з уласнымі катэгорыямі",
            "Падзел рахунку: сябры атрымліваюць гасцявую спасылку са сваёй доляй, без усталявання дадатку",
            "Кашалёк паездкі: часовы агульны рахунак з падзелам выдаткаў і ўзаемаразлікам",
            "Агульныя групы выдаткаў (кватэра, паездка, прадукты): сябры без акаўнта далучаюцца па спасылцы ў браўзеры, бачаць, хто каму вінен, і разлічваюцца",
            "Агульныя спісы пакупак",
            "Асабісты індэкс інфляцыі і Inflation Shield па цэнах з вашых чэкаў",
            "Financial Wrapped: вынікі года ў картках",
            "Улік даўгоў з напамінамі пра тэрмін",
            "Апавяшчэнні пра курс валют",
            "Чат-асістэнт са ШІ: задавайце фінансавыя пытанні і аддавайце каманды звычайнай мовай",
            "Супольныя сямейныя рахункі з ролямі (уладальнік/рэдактар/назіральнік) і стужкай актыўнасці ў рэальным часе",
            "Галасаванне за групавыя пакупкі і іх зацвярджэнне",
            "Бюджэты па катэгорыях з гісторыяй, апавяшчэннямі і адсочваннем перыяду",
            "Мэты па назапашванні з гісторыяй унёскаў",
            "Мэнэджар падпісак з напамінамі аб падаўжэнні і сімуляцыяй спісання",
            "Боты ў Telegram, WhatsApp і Slack",
            "Афлайн-архітэктура; скразное шыфраванне па жаданні",
            "Safe-to-Spend: колькі можна патраціць сёння, зыходзячы з балансу за вылікам будучых абавязацельстваў",
            "Выяўленне анамалій: паўторныя спісанні, рост цэн, ускокі выдаткаў",
            "Разбіўка чэка па катэгорыях: пазіцыі чэка з крамы размяркоўваюцца па катэгорыях выдаткаў",
            "Двухузроўневыя катэгорыі: падкатэгорыі ўваходзяць у бюджэт бацькоўскай катэгорыі",
            "Карта выдаткаў: выдаткі на карце, па адрасе з чэка, ручной метцы або GPS",
            "Рэальны заробак: ці паспявае ваш заробак за вашай асабістай інфляцыяй",
            "Штотыднёвая галасавая зводка выдаткаў ад бота ў Telegram, WhatsApp або Slack (па жаданні)",
            "Сумы заплачаных залогаў за бутэлькі і атрыманых зніжак са сканаваных чэкаў",
            "MCP-канектар для ШІ-асістэнтаў: пасля вашай згоды чытае выдаткі з пазіцыямі чэкаў, даходы, бюджэты, даўгі, спісы пакупак і мэты зберажэнняў; па змаўчанні толькі чытанне, змяняць выдаткі, даходы і спісы пакупак можа, толькі калі вы дазволіце, для асістэнтаў з падтрымкай уласных MCP-канектараў (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "артыкулы пра бюджэт, улік выдаткаў і назапашванне на 9 мовах",
        "help_desc": "як карыстацца кожнай функцыяй дадатку",
        "pricing_desc": "бясплатны, Pro і Business",
        "full_desc": "люстэрка блога і цэнтра дапамогі на беларускай мове",
        "full_en_note": "англійская версія",
        "webapp_desc": "увайдзіце і карыстайцеся AI Budget Assistant у браўзеры",
        "play_desc": "дадатак для Android",
        "company_desc": "кампанія, якая стаіць за дадаткам",
        "sitemap_desc": "усе індэксуемыя URL",
    },
    "pt": {
        "tagline": "Aplicação de orçamento gratuita com IA para pessoas e famílias. Registe despesas "
                   "por voz ou com uma fotografia do talão, planeie orçamentos e objetivos de poupança, "
                   "faça a gestão de subscrições, importe extratos bancários e partilhe um orçamento em "
                   "tempo real. Várias moedas, 11 idiomas, Android e web.",
        "name_label": "Nome", "launched_label": "Lançamento", "pricing_label": "Preço",
        "platforms_label": "Plataformas", "languages_label": "Idiomas", "currencies_label": "Moedas",
        "pricing_value": "núcleo gratuito; planos Pro e Business",
        "features": [
            "Registo de despesas por voz: registe despesas a falar naturalmente, com transcrição por IA",
            "Digitalização de talões: fotografe um talão para extrair o valor, o comerciante e a categoria por OCR",
            "Captura de notificações bancárias: a aplicação Android lê as notificações push do banco e cria despesas no próprio dispositivo (mais de 40 bancos europeus, ainda sem bancos portugueses; sem credenciais)",
            "Importação bancária: extratos CSV e PDF da Wise, do Revolut e de bancos polacos (mBank, PKO BP, ING, Millennium, Pekao, Erste, Alior); os extratos de qualquer outro banco, incluindo os portugueses, são lidos pela importação com IA",
            "Migração do Monefy, Wallet by BudgetBakers e Money Manager, mantendo as suas próprias categorias",
            "Divisão de contas: os amigos recebem um link de convidado com a parte de cada um, sem instalar a aplicação",
            "Carteira de viagem: conta partilhada temporária com divisão entre várias pessoas e acerto de contas",
            "Grupos de despesas partilhadas (casa, viagem, compras): amigos sem conta entram por um link no navegador, veem quem deve a quem e acertam contas",
            "Listas de compras partilhadas",
            "Índice de inflação pessoal e Inflation Shield a partir dos preços dos seus próprios talões",
            "Resumo financeiro do ano, em cartões",
            "Controlo de dívidas com lembretes de vencimento",
            "Alertas de taxa de câmbio",
            "Assistente de chat com IA: faça perguntas sobre finanças e dê comandos em linguagem natural",
            "Contas familiares partilhadas com papéis de proprietário/editor/leitor e feed de atividade em tempo real",
            "Votação e aprovação de compras em grupo",
            "Orçamentos por categoria com histórico, alertas e acompanhamento por período",
            "Objetivos de poupança com registo de contribuições",
            "Gestor de subscrições com lembretes de renovação e simulação de cobrança automática",
            "Bots de Telegram, WhatsApp e Slack",
            "Arquitetura offline-first; encriptação ponta a ponta opcional",
            "Disponível para gastar: quanto pode gastar por dia, a partir do saldo menos os compromissos futuros",
            "Deteção de anomalias: cobranças duplicadas, aumentos de preço, picos de despesa",
            "Divisão do talão por categoria: as linhas de um talão de supermercado são distribuídas por categorias de despesa",
            "Categorias em dois níveis: as subcategorias contam para o orçamento da categoria principal",
            "Mapa de despesas: despesas no mapa a partir da morada do talão, de um pin manual ou do GPS",
            "Salário real: se o seu salário acompanha a sua inflação pessoal",
            "Resumo semanal por voz das suas despesas no bot de Telegram, WhatsApp ou Slack (opcional)",
            "Totais de depósitos de embalagens pagos e de descontos recebidos, a partir dos talões digitalizados",
            "Conector MCP para assistentes de IA: após o seu consentimento, lê despesas com as linhas dos talões, receitas, orçamentos, dívidas, listas de compras e objetivos de poupança; por predefinição só de leitura, altera despesas, receitas e listas de compras apenas se o permitir, para assistentes que suportem conectores MCP personalizados (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "guias sobre orçamento, controlo de despesas e poupança",
        "help_desc": "como usar cada funcionalidade da aplicação",
        "pricing_desc": "planos Free, Pro e Business",
        "full_desc": "espelho em markdown do blogue e do centro de ajuda em português (Portugal)",
        "full_en_note": "versão em inglês",
        "webapp_desc": "inicie sessão e use o AI Budget Assistant no navegador",
        "play_desc": "aplicação Android",
        "company_desc": "a empresa por trás da aplicação",
        "sitemap_desc": "todos os URL indexáveis",
    },
    "br": {
        "tagline": "App de orçamento gratuito com IA para pessoas e famílias. Registre despesas por voz "
                   "ou com uma foto do recibo, planeje orçamentos e metas de economia, gerencie "
                   "assinaturas, importe extratos bancários e compartilhe um orçamento em tempo real. "
                   "Várias moedas, 11 idiomas, Android e web.",
        "name_label": "Nome", "launched_label": "Lançamento", "pricing_label": "Preço",
        "platforms_label": "Plataformas", "languages_label": "Idiomas", "currencies_label": "Moedas",
        "pricing_value": "núcleo gratuito; planos Pro e Business",
        "features": [
            "Registro de despesas por voz: registre despesas falando naturalmente, com transcrição por IA",
            "Leitura de recibos: tire uma foto de um recibo para extrair valor, estabelecimento e categoria por OCR",
            "Captura de notificações do banco: o app Android lê as notificações push do banco e cria despesas no próprio aparelho (mais de 40 bancos europeus, sem precisar de senha)",
            "Importação de extratos: extratos CSV e PDF da Wise, do Revolut e de bancos poloneses (mBank, PKO BP, ING, Millennium, Pekao, Erste, Alior); extratos de qualquer outro banco, inclusive brasileiro, são lidos pela importação com IA",
            "Migração do Monefy, Wallet by BudgetBakers e Money Manager, mantendo suas próprias categorias",
            "Divisão de contas: os amigos recebem um link de convidado com a parte de cada um, sem instalar o app",
            "Carteira de viagem: conta compartilhada temporária com divisão entre várias pessoas e acerto de contas",
            "Grupos de despesas compartilhadas (casa, viagem, mercado): amigos sem conta entram por um link no navegador, veem quem deve a quem e acertam as contas",
            "Listas de compras compartilhadas",
            "Índice de inflação pessoal e Inflation Shield com base nos preços dos seus próprios recibos",
            "Resumo financeiro do ano: a retrospectiva em cards",
            "Controle de dívidas com lembretes de vencimento",
            "Alertas de cotação",
            "Assistente de chat com IA: faça perguntas sobre finanças e dê comandos em linguagem natural",
            "Contas familiares compartilhadas com papéis de proprietário/editor/visualizador e feed de atividades em tempo real",
            "Votação e aprovação de compras em grupo",
            "Orçamentos por categoria com histórico, alertas e acompanhamento por período",
            "Metas de economia com registro de contribuições",
            "Gerenciador de assinaturas com lembretes de renovação e simulação de cobrança automática",
            "Bots de Telegram, WhatsApp e Slack",
            "Arquitetura offline-first; criptografia de ponta a ponta opcional",
            "Livre para gastar: quanto dá para gastar por dia, a partir do saldo menos os compromissos futuros",
            "Detecção de anomalias: cobranças duplicadas, aumentos de preço, picos de gastos",
            "Divisão do recibo por categoria: os itens de um recibo de supermercado são distribuídos entre categorias de despesa",
            "Categorias em dois níveis: as subcategorias entram no orçamento da categoria principal",
            "Mapa de despesas: despesas no mapa a partir do endereço do recibo, de um pin manual ou do GPS",
            "Salário real: se o seu salário acompanha a sua inflação pessoal",
            "Resumo semanal por voz dos seus gastos pelo bot do Telegram, WhatsApp ou Slack (opcional)",
            "Totais de vasilhame pago e de descontos recebidos, a partir dos recibos escaneados",
            "Conector MCP para assistentes de IA: após o seu consentimento, lê despesas com os itens dos recibos, receitas, orçamentos, dívidas, listas de compras e metas de economia; por padrão somente leitura, altera despesas, receitas e listas de compras apenas se você permitir, para assistentes que aceitem conectores MCP personalizados (https://api.ai-budget.pl/mcp)",
        ],
        "blog_desc": "guias sobre orçamento, controle de gastos e economia",
        "help_desc": "como usar cada recurso do app",
        "pricing_desc": "planos Free, Pro e Business",
        "full_desc": "espelho em markdown da central de ajuda em português (Brasil)",
        "full_en_note": "versão em inglês",
        "webapp_desc": "entre e use o AI Budget Assistant no navegador",
        "play_desc": "app para Android",
        "company_desc": "a empresa por trás do app",
        "sitemap_desc": "todas as URLs indexáveis",
    },
}

# The API line of each llms-<lang>.txt (ABA-710).
LLMS_API_DESC = {
    "de": "kostenlose REST-API mit OAuth 2.0 (PKCE) für Ausgaben, Kassenbons und Kategorien; MCP-Connector für KI-Assistenten: https://api.ai-budget.pl/mcp",
    "nl": "gratis REST API met OAuth 2.0 (PKCE) voor uitgaven, bonnetjes en categorieën; MCP-connector voor AI-assistenten: https://api.ai-budget.pl/mcp",
    "pl": "bezpłatne REST API z OAuth 2.0 (PKCE) do wydatków, paragonów i kategorii; konektor MCP dla asystentów AI: https://api.ai-budget.pl/mcp",
    "ru": "бесплатное REST API с OAuth 2.0 (PKCE) для расходов, чеков и категорий; MCP-коннектор для ИИ-ассистентов: https://api.ai-budget.pl/mcp",
    "es": "API REST gratuita con OAuth 2.0 (PKCE) para gastos, tickets y categorías; conector MCP para asistentes de IA: https://api.ai-budget.pl/mcp",
    "fr": "API REST gratuite avec OAuth 2.0 (PKCE) pour les dépenses, les tickets et les catégories ; connecteur MCP pour assistants IA : https://api.ai-budget.pl/mcp",
    "ua": "безкоштовне REST API з OAuth 2.0 (PKCE) для витрат, чеків і категорій; MCP-конектор для ШІ-асистентів: https://api.ai-budget.pl/mcp",
    "be": "бясплатнае REST API з OAuth 2.0 (PKCE) для выдаткаў, чэкаў і катэгорый; MCP-канектар для ШІ-асістэнтаў: https://api.ai-budget.pl/mcp",
    "pt": "API REST gratuita com OAuth 2.0 (PKCE) para despesas, talões e categorias; conector MCP para assistentes de IA: https://api.ai-budget.pl/mcp",
    "br": "API REST gratuita com OAuth 2.0 (PKCE) para despesas, recibos e categorias; conector MCP para assistentes de IA: https://api.ai-budget.pl/mcp",
}

def check_feature_lists():
    """Fail the build when a translated feature list is not item-for-item with FEATURES_EN."""
    bad = {l: len(v["features"]) for l, v in LLMS_TXT_I18N.items() if len(v["features"]) != len(FEATURES_EN)}
    if bad:
        raise SystemExit(f"LLMS_TXT_I18N features out of step with FEATURES_EN ({len(FEATURES_EN)}): {bad}")

check_feature_lists()
check_deck()

# llms.txt pricing and limitations. An answer engine asked "how much does it cost" or "is there an
# iPhone app" otherwise has nothing on our own pages to quote and borrows a figure from elsewhere.
# Prices come from pricing-data.json via tier_price_display, never hand-typed.
def llms_pricing_line(lang, unit_lang=None):
    """Prices in `lang`'s market currency, with /month and /year worded in `unit_lang`
    (default `lang`) -- the English llms.txt quotes the PLN and EUR prices in English."""
    pm, py = PRICING[unit_lang or lang]["per_month"], PRICING[unit_lang or lang]["per_year"]
    pro_m, pro_y = tier_price_display(lang, "pro")
    biz_m, biz_y = tier_price_display(lang, "business")
    return f"Pro {pro_m}{pm} / {pro_y}{py}; Business {biz_m}{pm} / {biz_y}{py}"

LLMS_LIMITS = {
    "en": ("Limitations", "No native iOS app: on an iPhone the web app runs in Safari and can be added to the Home Screen. "
           "No direct bank-account connection (open banking): transactions come from manual entry, voice, receipt photos, "
           "bank statement imports (CSV/PDF) and, on Android, bank push notifications."),
    "pl": ("Ograniczenia", "Brak natywnej aplikacji na iOS: na iPhonie aplikacja webowa działa w Safari i można ją dodać do ekranu początkowego. "
           "Brak bezpośredniego połączenia z kontem bankowym (open banking): transakcje pochodzą z ręcznego wpisu, głosu, zdjęć paragonów, "
           "importu wyciągów (CSV/PDF) oraz, na Androidzie, z powiadomień push banku."),
    "de": ("Einschränkungen", "Keine native iOS-App: Auf dem iPhone läuft die Web-App in Safari und lässt sich zum Home-Bildschirm hinzufügen. "
           "Keine direkte Bankkonto-Anbindung (Open Banking): Buchungen kommen aus manueller Eingabe, Sprache, Kassenbon-Fotos, "
           "Kontoauszug-Importen (CSV/PDF) und auf Android aus Bank-Push-Benachrichtigungen."),
    "es": ("Limitaciones", "No hay app nativa para iOS: en el iPhone la app web funciona en Safari y se puede añadir a la pantalla de inicio. "
           "No hay conexión directa con la cuenta bancaria (open banking): las transacciones vienen de la entrada manual, la voz, fotos de tickets, "
           "la importación de extractos (CSV/PDF) y, en Android, las notificaciones push del banco."),
    "fr": ("Limites", "Pas d’application iOS native : sur iPhone, l’application web fonctionne dans Safari et peut être ajoutée à l’écran d’accueil. "
           "Pas de connexion directe au compte bancaire (open banking) : les opérations viennent de la saisie manuelle, de la voix, des photos de tickets, "
           "de l’import de relevés (CSV/PDF) et, sur Android, des notifications push de la banque."),
    "ru": ("Ограничения", "Нативного приложения для iOS нет: на iPhone веб-приложение работает в Safari и добавляется на экран «Домой». "
           "Прямого подключения к банковскому счёту (open banking) нет: операции поступают из ручного ввода, голоса, фото чеков, "
           "импорта выписок (CSV/PDF) и, на Android, из push-уведомлений банка."),
    "ua": ("Обмеження", "Нативного застосунку для iOS немає: на iPhone вебзастосунок працює в Safari і додається на початковий екран. "
           "Прямого підключення до банківського рахунку (open banking) немає: операції надходять із ручного введення, голосу, фото чеків, "
           "імпорту виписок (CSV/PDF) і, на Android, із push-сповіщень банку."),
    "be": ("Абмежаванні", "Натыўнай праграмы для iOS няма: на iPhone вэб-праграма працуе ў Safari і дадаецца на экран «Дадому». "
           "Прамога падключэння да банкаўскага рахунку (open banking) няма: аперацыі паступаюць з ручнога ўводу, голасу, фота чэкаў, "
           "імпарту выпісак (CSV/PDF) і, на Android, з push-апавяшчэнняў банка."),
    "nl": ("Beperkingen", "Geen native iOS-app: op een iPhone draait de webapp in Safari en kun je hem op het beginscherm zetten. "
           "Geen directe bankkoppeling (open banking): transacties komen uit handmatige invoer, spraak, bonfoto’s, "
           "import van afschriften (CSV/PDF) en, op Android, pushmeldingen van de bank."),
    "pt": ("Limitações", "Não há app nativa para iOS: no iPhone a app web funciona no Safari e pode ser adicionada ao ecrã principal. "
           "Não há ligação direta à conta bancária (open banking): as transações vêm da introdução manual, da voz, de fotos de talões, "
           "da importação de extratos (CSV/PDF) e, no Android, das notificações push do banco."),
    "br": ("Limitações", "Não há app nativo para iOS: no iPhone o app web funciona no Safari e pode ser adicionado à Tela de Início. "
           "Não há conexão direta com a conta bancária (open banking): as transações vêm de lançamento manual, voz, fotos de notas fiscais, "
           "importação de extratos (CSV/PDF) e, no Android, das notificações push do banco."),
}

def write_llms_txt_localized(lang):
    """llms-<lang>.txt: a localized sibling of the canonical (English) llms.txt written
    inline in build(). Purely additive -- does not touch llms.txt itself, so this can only
    ever add a discovery surface, never regress the one every crawler already knows about."""
    t = LLMS_TXT_I18N[lang]
    langs_line = ", ".join(LANG_NAMES.values())
    out = (
        f"# AI Budget Assistant\n\n"
        f"> {t['tagline']}\n\n"
        f"## Product\n\n"
        f"- {t['name_label']}: AI Budget Assistant\n"
        f"- {t['launched_label']}: 2026-04\n"
        f"- {t['pricing_label']}: {t['pricing_value']} ({llms_pricing_line(lang)})\n"
        f"- {t['platforms_label']}: Android, Web\n"
        f"- {t['languages_label']}: {langs_line}\n"
        f"- {t['currencies_label']}: USD, EUR, PLN, GBP, CHF, CZK, HUF, RON, SEK, NOK, DKK, UAH, BYN, RUB, BRL\n"
        f"- {LLMS_LIMITS[lang][0]}: {LLMS_LIMITS[lang][1]}\n\n"
        f"## Key Features\n\n"
        + "".join(f"- {feat}\n" for feat in t["features"])
        + "\n"
        f"## Documentation\n\n"
        f"- [Blog]({SITE}{bb.blog_url(lang)}): {t['blog_desc']}\n"
        f"- [{HELP_LABELS.get(lang, 'Help')}]({SITE}/help/{lang}/): {t['help_desc']}\n"
        f"- [{PRICING_LABELS.get(lang, 'Pricing')}]({SITE}{pricing_url(lang)}): {t['pricing_desc']}\n"
        f"- [{DEV_LABELS[lang]}]({SITE}{dev_url(lang)}): {LLMS_API_DESC[lang]}; "
        f"[API]({api_docs_url(lang)}), [OpenAPI]({API_OPENAPI})\n"
        f"- [llms-full-{lang}.txt]({SITE}/llms-full-{lang}.txt): {t['full_desc']}\n"
        f"- [llms.txt]({SITE}/llms.txt): {t['full_en_note']}\n\n"
        f"## Links\n\n"
        f"- [{APP.split('//')[1]}]({APP}): {t['webapp_desc']}\n"
        f"- [Google Play]({PLAY}): {t['play_desc']}\n"
        f"- [{COMPANY}]({COMPANY_URL}): {t['company_desc']}\n"
        f"- [Sitemap]({SITE}/sitemap.xml): {t['sitemap_desc']}\n"
    )
    open(os.path.join(OUT, f"llms-{lang}.txt"), "w", encoding="utf-8", newline="\n").write(out)

def write_llms_full(lang="en"):
    """llms-full.txt (English, canonical) / llms-full-<lang>.txt (mirrors): a markdown
    mirror of the blog + help content in ONE language so AI answer engines (ChatGPT /
    Perplexity / Claude / Gemini) can ground and cite answers in that language. Built from
    the same markdown sources on disk. Per-language files are purely additive siblings of
    the English one -- they change nothing about llms.txt, robots.txt or any other
    language's output, so adding one can't regress another market's SEO/AEO/GEO."""
    def _strip(md):
        md = re.sub(r"^#[^\n]*\n", "", md.lstrip(), count=1)   # drop the leading H1 (re-added as ## header)
        md = re.sub(r"!\[[^\]]*\]\([^)]+\)\n?", "", md)        # drop image markdown
        return md.strip()
    label, intro = LLMS_FULL_INTRO.get(lang, LLMS_FULL_INTRO["en"])
    filename = "llms-full.txt" if lang == "en" else f"llms-full-{lang}.txt"
    out = [f"# AI Budget Assistant - Full content ({label})", "",
           f"> {intro}", "",
           f"Source: {SITE}/llms.txt",
           f"Public API (OAuth 2.0): {SITE}{dev_url(lang)} - reference {api_docs_url(lang)}, OpenAPI {API_OPENAPI}", ""]
    try:
        blog_lang = sorted((a for a in bb.read_articles() if a["lang"] == lang),
                            key=lambda a: a["m"]["slug"])
    except Exception:
        blog_lang = []
    if blog_lang:
        out += ["", "# Blog", ""]
        for a in blog_lang:
            out += [f"## {a['m'].get('title', a['m']['slug'])}",
                    f"URL: {SITE}/blog/{lang}/{a['m']['slug']}/", "", _strip(a["body"]), ""]
    help_lang = []
    for section in bh.SECTIONS:
        p = os.path.join(bh.DOCS, lang, f"{section}.md")
        if os.path.isfile(p):
            title, _desc, raw = bh.parse_doc(p)
            if title:
                help_lang.append((bh.slug_of(section), title, raw))
    if help_lang:
        out += ["", "# Help center", ""]
        for slug, title, raw in help_lang:
            out += [f"## {title}", f"URL: {SITE}/help/{lang}/{slug}/", "", _strip(raw), ""]
    open(os.path.join(OUT, filename), "w", encoding="utf-8", newline="\n").write("\n".join(out))

def build():
    shutil.rmtree(OUT, ignore_errors=True)
    langs = list(C.keys())
    copy_assets(langs)
    for lang in langs:
        d = OUT if lang == DEFAULT_LANG else os.path.join(OUT, lang)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(page(lang, langs))
    # Cookie Policy pages (pl + en; other languages link to /en/cookies/)
    for lang in ("pl", "en"):
        d = os.path.join(OUT, "cookies") if lang == "pl" else os.path.join(OUT, "en", "cookies")
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(cookies_page(lang))
    # About page (every language)
    for lang in [l for l in LANG_NAMES if l in ABOUT]:
        sub = "about" if lang == "pl" else os.path.join(lang, "about")
        d = os.path.join(OUT, sub)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(about_page(lang))
    # Developers / public API page (every language, ABA-710)
    for lang in [l for l in LANG_NAMES if l in DEVELOPERS]:
        sub = "developers" if lang == "pl" else os.path.join(lang, "developers")
        d = os.path.join(OUT, sub)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(developers_page(lang))
    # MCP connector page (pl + en, ABA-1078)
    for lang in MCP_PAGE:
        d = os.path.join(OUT, "mcp" if lang == "pl" else os.path.join(lang, "mcp"))
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(mcp_page(lang))
    # Pricing page (every language)
    for lang in [l for l in LANG_NAMES if l in PRICING]:
        sub = "pricing" if lang == "pl" else os.path.join(lang, "pricing")
        d = os.path.join(OUT, sub)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(pricing_page(lang))
    # Privacy + Terms pages (pl + en), copied on-domain from the GitHub Pages legal docs
    for kind in ("privacy", "terms"):
        for lang in ("pl", "en"):
            sub = kind if lang == "pl" else os.path.join("en", kind)
            d = os.path.join(OUT, sub)
            os.makedirs(d, exist_ok=True)
            open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(legal_page(lang, kind))

    # Google OAuth relay for native Android sign-in (ABA-282): Google Console only
    # accepts HTTPS redirect URIs, so Google redirects here, and this page JS-forwards
    # the id_token (returned in the URL fragment) to budget://oauth?... — a
    # navigation->intent that Chrome Custom Tab dispatches reliably. Always emitted
    # (the redirect_uri is hardcoded to https://ai-budget.pl/oauth/callback).
    d = os.path.join(OUT, "oauth", "callback")
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="\n").write(
        '<!DOCTYPE html><html><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<meta name="robots" content="noindex, nofollow"><title>Signing in...</title>'
        '<style>body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;'
        'display:flex;flex-direction:column;align-items:center;justify-content:center;'
        'height:100vh;margin:0;background:#000;color:#fff;text-align:center}'
        'p{opacity:.7;font-size:16px}'
        'a{display:none;margin-top:18px;padding:12px 22px;background:#F58320;color:#fff;'
        'text-decoration:none;border-radius:10px;font-weight:700;font-size:16px}</style></head>'
        '<body><p id="m">Signing in, please wait...</p>'
        '<a id="b" href="#">Open the app</a><script>'
        "var h=window.location.hash.replace(/^#/,'');"
        "var s=window.location.search.replace(/^\\?/,'');"
        "var p=h||s;"
        "if(p){var t='budget://oauth?'+p;var b=document.getElementById('b');b.href=t;"
        # Auto-redirect first; if the Custom Tab blocks the JS navigation to the
        # custom scheme (some Chrome versions require a user gesture), reveal the
        # button so the user can tap to finish.
        "window.location.replace(t);"
        "setTimeout(function(){b.style.display='inline-block';"
        "document.getElementById('m').textContent='Tap to finish signing in';},1200);}"
        '</script></body></html>\n')

    # apex cutover build (BASE==""): emit sitemap.xml (landing + blog + help) + robots.txt
    if not BASE:
        landing_py = os.path.abspath(__file__)
        lp_date = git_date(landing_py)  # landing/pricing/about pages share this generator
        # landing-side entries: (url, lastmod, changefreq, priority)
        entries = []
        landing_urls = {}  # url -> lang, so the homepage's own feature screenshots can be
                            # attached as <image:image> entries below (Google Images channel).
                            # Scoped to the homepage only -- it's the one page whose images are
                            # verified real, distinct, alt-texted content (the per-language
                            # feature lightbox screenshots); about/pricing/legal pages carry no
                            # equivalent content images, so they're deliberately not claimed here.
        for l in langs:
            u = SITE + lp(l)
            entries.append((u, lp_date, "weekly", "1.0" if u == SITE + "/" else "0.8"))
            landing_urls[u] = l
        entries += [(SITE + about_url(l), lp_date, "monthly", "0.5") for l in LANG_NAMES if l in ABOUT]
        entries += [(SITE + pricing_url(l), lp_date, "monthly", "0.7") for l in LANG_NAMES if l in PRICING]
        entries += [(SITE + dev_url(l), lp_date, "monthly", "0.5") for l in LANG_NAMES if l in DEVELOPERS]
        entries += [(SITE + mcp_url(l), lp_date, "monthly", "0.6") for l in MCP_PAGE]
        for k in ("cookies", "privacy", "terms"):                        # legal (pl + en)
            src = os.path.join(LEGAL_DIR, "en", k + ".html") if k in ("privacy", "terms") else landing_py
            kdate = git_date(src, lp_date)
            entries += [(f"{SITE}/{k}/", kdate, "yearly", "0.3"), (f"{SITE}/en/{k}/", kdate, "yearly", "0.3")]

        def landing_image_xml(lang):
            """<image:image> entries for a language's homepage feature-lightbox screenshots
            (copy_assets() publishes them at /assets/screens/<lang>/<shot>). Caption mirrors
            the same alt text the <img> itself already carries, so the two never disagree."""
            parts = []
            for h, _desc, shot in C[lang]["features"]:
                loc = f"{SITE}/assets/screens/{screens_lang(lang)}/{shot}"
                caption = html.escape(f"{h} - AI Budget Assistant")
                parts.append(f'<image:image><image:loc>{loc}</image:loc>'
                             f'<image:caption>{caption}</image:caption></image:image>')
            return "".join(parts)

        sm = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
              'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
        for u, lm, cf, pr in entries:
            img_xml = landing_image_xml(landing_urls[u]) if u in landing_urls else ""
            sm.append(f'<url><loc>{u}</loc><lastmod>{lm}</lastmod>'
                      f'<changefreq>{cf}</changefreq><priority>{pr}</priority>{img_xml}</url>')
        # blog + help: carry their per-URL <lastmod>/<changefreq>/<priority> through verbatim
        # (the blog/help generators compute real git dates; don't flatten them on merge)
        for sub, needle in ((os.path.join(ROOT, "..", "seo", "site", "sitemap.xml"), "/blog/"),
                            (os.path.join(ROOT, "..", "help", "site", "sitemap.xml"), "/help/")):
            if os.path.exists(sub):
                txt = open(sub, encoding="utf-8").read()
                for m in re.finditer(r"<url>.*?</url>", txt, re.S):
                    if needle in m.group(0):
                        sm.append(m.group(0))
        sm.append('</urlset>')
        open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8", newline="\n").write("\n".join(sm))
        # The same <url> blocks split per section into /sitemaps/<section>.xml (ABA-689), each
        # submitted to Search Console on its own, so the Pages report can be filtered to one
        # section and language. /sitemap.xml stays the complete list robots.txt names; a URL
        # listed in two sitemaps is allowed.
        split_dir = os.path.join(OUT, "sitemaps")
        os.makedirs(split_dir, exist_ok=True)
        for old in os.listdir(split_dir):
            os.remove(os.path.join(split_dir, old))
        groups = {}
        for block in sm[2:-1]:
            path = re.search(r"<loc>([^<]+)</loc>", block).group(1)[len(SITE):]
            m = re.match(r"/(blog|help)/([a-z]{2})/", path)
            groups.setdefault(f"{m.group(1)}-{m.group(2)}" if m else "landing", []).append(block)
        for name, blocks in sorted(groups.items()):
            open(os.path.join(split_dir, name + ".xml"), "w", encoding="utf-8", newline="\n").write(
                "\n".join(sm[:2] + blocks + ["</urlset>"]))
        # robots.txt — allow all, with explicit named AI-crawler groups (documents intent
        # and prevents a future Disallow under User-agent:* from accidentally catching them).
        ai_bots = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "anthropic-ai",
                   "Claude-Web", "PerplexityBot", "Perplexity-User", "Google-Extended", "CCBot"]
        rb = ["User-agent: *", "Allow: /", ""]
        for bot in ai_bots:
            rb += [f"User-agent: {bot}", "Allow: /", ""]
        rb += [f"Sitemap: {SITE}/sitemap.xml", ""]
        open(os.path.join(OUT, "robots.txt"), "w", encoding="utf-8", newline="\n").write("\n".join(rb))
        open(os.path.join(OUT, "llms.txt"), "w", encoding="utf-8", newline="\n").write(
            f"# AI Budget Assistant\n\n"
            f"> Free AI-powered budget app for individuals and families. "
            f"Track expenses by voice or receipt photo, plan budgets and savings goals, "
            f"manage subscriptions, import bank statements, and budget together in real time. "
            f"Multi-currency, 11 languages, Android and web.\n\n"
            f"## Product\n\n"
            f"- Name: AI Budget Assistant\n"
            f"- Launched: April 2026\n"
            f"- Pricing: Free core; {llms_pricing_line('en')}. Local prices: Poland {llms_pricing_line('pl', 'en')}; eurozone {llms_pricing_line('de', 'en')}\n"
            f"- Platforms: Android, Web\n"
            f"- Languages: English, Polish, German, Spanish, French, Russian, Ukrainian, Belarusian, Dutch, Portuguese (Portugal), Portuguese (Brazil)\n"
            f"- Currencies: USD, EUR, PLN, GBP, CHF, CZK, HUF, RON, SEK, NOK, DKK, UAH, BYN, RUB, BRL\n"
            f"- {LLMS_LIMITS['en'][0]}: {LLMS_LIMITS['en'][1]}\n\n"
            f"## Key Features\n\n"
            + "".join(f"- {feat}\n" for feat in FEATURES_EN)
            + "\n"
            f"## Documentation\n\n"
            f"- [Blog]({SITE}/blog/en/): budgeting, expense-tracking and saving guides in 9 languages\n"
            f"- [Help center]({SITE}/help/en/): how to use every feature of the app\n"
            f"- [Pricing]({SITE}/pricing/): Free, Pro and Business plans\n"
            f"- [Public API for developers]({SITE}{dev_url('en')}): free REST API with OAuth 2.0 (PKCE) for expenses, "
            f"receipts and categories; [API reference]({API_DOCS}/en), [OpenAPI schema]({API_OPENAPI})"
            f"\n- [MCP connector for AI assistants]({SITE}{mcp_url('en')}): read-only by default, changes only if the user "
            f"allows them on the OAuth consent page; address {MCP_URL}\n"
            f"- [Full content for LLMs]({SITE}/llms-full.txt): English markdown mirror of the blog and help center\n"
            f"- Full content mirrors in other languages: "
            + ", ".join(f"[{LLMS_FULL_INTRO[l][0]}]({SITE}/llms-full-{l}.txt)"
                         for l in LLMS_FULL_LANGS) + "\n\n"
            f"## Links\n\n"
            f"- [Web app]({APP}): sign in and use AI Budget Assistant in the browser\n"
            f"- [Google Play]({PLAY}): Android app\n"
            f"- [Company: {COMPANY}]({COMPANY_URL}): the company behind the app\n"
            f"- [Sitemap]({SITE}/sitemap.xml): all indexable URLs\n"
        )
        write_llms_full()  # canonical English llms-full.txt, unchanged shape/filename
        for l in LLMS_FULL_LANGS:
            write_llms_full(l)  # additive llms-full-<lang>.txt siblings
            write_llms_txt_localized(l)  # additive llms-<lang>.txt manifest siblings
        open(os.path.join(OUT, "404.html"), "w", encoding="utf-8", newline="\n").write(
            '<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<meta name="robots" content="noindex"><title>404 - AI Budget Assistant</title>'
            '<style>body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;display:flex;'
            'min-height:100vh;align-items:center;justify-content:center;margin:0;text-align:center;color:#1a1a1d}'
            '.box{padding:24px}h1{font-size:72px;margin:0;color:#F58320}p{color:#5b5b66;font-size:18px}'
            'a{color:#B45309;font-weight:700;text-decoration:none;margin:0 10px}</style></head>'
            '<body><div class="box"><h1>404</h1><p>Strona nie znaleziona &middot; Page not found</p>'
            '<p><a href="/">Strona główna</a><a href="/blog/">Blog</a></p></div></body></html>\n')
    print(f"built SEO landing for {len(langs)} langs ({','.join(langs)}) BASE='{BASE}' ROBOTS='{ROBOTS}' -> {OUT}")

if __name__ == "__main__":
    build()
