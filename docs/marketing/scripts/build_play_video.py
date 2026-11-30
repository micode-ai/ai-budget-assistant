# -*- coding: utf-8 -*-
"""
Render the Google Play promo video (landscape 1920x1080, 30 fps, silent, ~40 s) in all 11
languages: an intro card, the eight "unique features" scenes in the order of the homepage deck,
and an outro. Play shows a YouTube link: upload the MP4 to YouTube (unlisted is enough) and paste
the URL into the store listing of that language.

Copy comes from the two places that already hold it, so the video never says something the
listing and the site do not: build_play_screens.COPY (headline + subtitle per screen) and
landing/deck_copy.DECK (deck title, slide kickers, the bank-push illustration strings).
Scene 1 (Android bank-push auto-capture) is an animated illustration, not a screenshot: the web
build has no such screen.

Output: docs/marketing/feature_graphics/play/video/promo-<lang>.mp4

Usage (repo root):  python docs/marketing/scripts/build_play_video.py [lang ...]
"""
import os, sys, subprocess, shutil
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "landing"))
import build_play_screens as ps   # noqa: E402
from deck_copy import DECK        # noqa: E402

ROOT = ps.ROOT
SRC = ps.SRC
OUT = os.path.join(ROOT, "feature_graphics", "play", "video")
ICON = os.path.join(ROOT, "..", "..", "apps", "mobile", "assets", "icon.png")

W, H, FPS = 1920, 1080, 30
ORANGE = (245, 131, 42); DARK_ORANGE = (180, 83, 9)
WHITE = (250, 250, 252); GREY = (205, 207, 214)

# scene -> (screenshot preference list, deck slide key for the kicker)
SCENES = [
    ("00-autocapture", None, "autocapture"),
    ("12-receipt-items", ["12-receipt-items"], "receipt"),
    ("08-safe-to-spend", ["08-safe-to-spend"], "safe"),
    ("09-inflation", ["09-inflation"], "prices"),
    ("02-ai-chat", ["13-ai-chat"], "chat"),
    ("10-group-split", ["10-group-split"], "split"),
    ("11-family-feed", ["11-family-feed"], "family"),
    ("06-bank-import", ["14-bank-import"], "everywhere"),
]

OUTRO = {
    "pl": ("Zacznij za darmo", "Google Play  ·  app.ai-budget.pl"),
    "en": ("Start free", "Google Play  ·  app.ai-budget.pl"),
    "de": ("Kostenlos starten", "Google Play  ·  app.ai-budget.pl"),
    "es": ("Empieza gratis", "Google Play  ·  app.ai-budget.pl"),
    "fr": ("Commencez gratuitement", "Google Play  ·  app.ai-budget.pl"),
    "ru": ("Начните бесплатно", "Google Play  ·  app.ai-budget.pl"),
    "ua": ("Почніть безкоштовно", "Google Play  ·  app.ai-budget.pl"),
    "be": ("Пачніце бясплатна", "Google Play  ·  app.ai-budget.pl"),
    "nl": ("Begin gratis", "Google Play  ·  app.ai-budget.pl"),
    "pt": ("Comece grátis", "Google Play  ·  app.ai-budget.pl"),
    "br": ("Comece grátis", "Google Play  ·  app.ai-budget.pl"),
}

INTRO_S, SCENE_S, OUTRO_S, FADE_S = 3.2, 4.6, 3.6, 0.45

def F(bold, size):
    return ps._font(ps.HEAD_FONTS if bold else ps.SUB_FONTS, size)

def ease(t):
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3

def background():
    bg = Image.new("RGB", (W, H), (12, 12, 15))
    d = ImageDraw.Draw(bg)
    for y in range(H):
        k = y / (H - 1)
        d.line([(0, y), (W, y)], fill=(int(40 - 28 * k), int(26 - 14 * k), int(15 - 3 * k)))
    bg = bg.convert("RGBA")
    for (cx, cy, rx, ry, col, a, blur) in [(1420, 520, 620, 520, ORANGE, 120, 230),
                                           (220, 980, 420, 300, (255, 90, 60), 50, 220)]:
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=col + (a,))
        bg = Image.alpha_composite(bg, layer.filter(ImageFilter.GaussianBlur(blur)))
    return bg

def wrap(d, text, font, maxw):
    words, lines, cur = text.split(" "), [], ""
    for w in words:
        t = (cur + " " + w).strip(" ")
        if d.textlength(t, font=font) <= maxw: cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    return lines

def text_layer(kicker, head, sub, idx, total):
    """Left column for one scene, rendered once (RGBA)."""
    L = Image.new("RGBA", (900, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    x = 140
    kf = F(True, 28); kw = d.textlength(kicker, font=kf)
    hsize = 68
    for hsize in (68, 62, 56, 50):
        hf = F(True, hsize); hl = wrap(d, head, hf, 700)
        if len(hl) <= 3: break
    sf = F(False, 34); sl = wrap(d, sub, sf, 680)[:3]
    block = 56 + 22 + len(hl) * round(hsize * 1.16) + 18 + len(sl) * 46
    y = (H - block) // 2
    d.rounded_rectangle([x, y, x + kw + 40, y + 50], radius=25, fill=(255, 243, 230, 255))
    d.text((x + 20, y + 9), kicker, font=kf, fill=DARK_ORANGE)
    y += 50 + 26
    for ln in hl:
        d.text((x, y), ln, font=hf, fill=WHITE); y += round(hsize * 1.16)
    y += 18
    for ln in sl:
        d.text((x, y), ln, font=sf, fill=GREY); y += 46
    nf = F(True, 24)
    d.text((x, H - 110), f"{idx} / {total}", font=nf, fill=(160, 162, 170))
    return L

def phone(src, height=930):
    shot = Image.open(src).convert("RGB")
    w = round(shot.width * height / shot.height)
    shot = shot.resize((w, height), Image.LANCZOS)
    pad, r = 14, 52
    P = Image.new("RGBA", (w + 2 * pad, height + 2 * pad), (0, 0, 0, 0))
    ImageDraw.Draw(P).rounded_rectangle([0, 0, P.width - 1, P.height - 1], radius=r + pad, fill=(22, 22, 26, 255))
    m = Image.new("L", shot.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, height - 1], radius=r, fill=255)
    P.paste(shot, (pad, pad), m)
    ImageDraw.Draw(P).rounded_rectangle([0, 0, P.width - 1, P.height - 1], radius=r + pad, outline=(255, 255, 255, 60), width=3)
    sh = Image.new("RGBA", (P.width + 160, P.height + 160), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([80, 110, 80 + P.width, 110 + P.height], radius=r + pad, fill=(0, 0, 0, 160))
    sh = sh.filter(ImageFilter.GaussianBlur(40))
    sh.alpha_composite(P, (80, 80))
    return sh

def push_cards(push):
    """The two cards of the bank-push illustration (notification, expense row)."""
    title, body, merch, cat, amt, badge = push
    n = Image.new("RGBA", (640, 150), (0, 0, 0, 0)); d = ImageDraw.Draw(n)
    d.rounded_rectangle([0, 0, 639, 149], radius=34, fill=(38, 38, 44, 245))
    d.text((34, 26), title, font=F(True, 24), fill=(200, 200, 208))
    bl = wrap(d, body, F(False, 30), 570)[:2]
    for i, ln in enumerate(bl): d.text((34, 62 + i * 38), ln, font=F(False, 30), fill=WHITE)
    e = Image.new("RGBA", (640, 170), (0, 0, 0, 0)); d = ImageDraw.Draw(e)
    d.rounded_rectangle([0, 0, 639, 169], radius=30, fill=(255, 255, 255, 255))
    d.rounded_rectangle([28, 45, 108, 125], radius=22, fill=(255, 243, 230, 255))
    d.text((52, 58), "☕", font=ps._font(["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"], 44), fill=DARK_ORANGE)
    af = F(True, 34); aw = d.textlength(amt, font=af)
    d.text((136, 32), merch, font=F(True, 32), fill=(26, 26, 29))
    d.text((136, 76), cat, font=F(False, 26), fill=(107, 107, 115))
    bf = F(True, 20); bw = d.textlength(badge, font=bf)
    d.rounded_rectangle([136, 116, 136 + bw + 28, 148], radius=16, fill=(233, 248, 239, 255))
    d.text((150, 120), badge, font=bf, fill=(31, 157, 85))
    d.text((640 - 32 - aw, 64), amt, font=af, fill=(26, 26, 29))
    return n, e

def with_alpha(img, a):
    if a >= 1: return img
    img = img.copy(); img.putalpha(img.getchannel("A").point(lambda v: int(v * a))); return img

def brand_mark(icon):
    B = Image.new("RGBA", (520, 80), (0, 0, 0, 0)); d = ImageDraw.Draw(B)
    if icon: B.alpha_composite(icon.resize((56, 56)), (0, 12))
    d.text((72, 22), "AI Budget Assistant", font=F(True, 30), fill=WHITE)
    return B

def render(lang):
    bg = background()
    icon = None
    if os.path.exists(ICON):
        ic = Image.open(ICON).convert("RGBA"); m = Image.new("L", ic.size, 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, ic.width - 1, ic.height - 1], radius=ic.width // 5, fill=255)
        ic.putalpha(m); icon = ic
    mark = brand_mark(icon)
    deck = DECK[lang]; kick = {k: kk for (k, kk, _t, _b) in deck["slides"]}
    scenes = []
    for i, (copy_key, shots, slide) in enumerate(SCENES):
        head, sub = ps.COPY[lang][copy_key]
        txt = text_layer(kick[slide], head, sub, i + 1, len(SCENES))
        src = next((os.path.join(SRC, lang, s + ".jpg") for s in (shots or [])
                    if os.path.exists(os.path.join(SRC, lang, s + ".jpg"))), None)
        if shots and not src:
            raise SystemExit(f"missing screenshot for {lang} {copy_key}")
        scenes.append((txt, phone(src) if src else None))
    n_card, e_card = push_cards(deck["push"])
    otitle, osub = OUTRO[lang]

    def scene_frame(k, t):
        txt, ph = scenes[k]
        f = bg.copy()
        a = ease(t / 0.7)
        f.alpha_composite(with_alpha(txt, a), (0, int(24 * (1 - a))))
        if ph is not None:
            x = 1420 - ph.width // 2 + int(260 * (1 - ease(t / 0.8)))
            y = (H - ph.height) // 2 + 10 - int(12 * t / SCENE_S)
            f.alpha_composite(with_alpha(ph, ease(t / 0.5)), (x, y))
        else:  # animated bank push -> expense
            cx = 1420 - 320
            an = ease((t - 0.2) / 0.6)
            f.alpha_composite(with_alpha(n_card, an), (cx, 300 - int(120 * (1 - an))))
            aa = ease((t - 1.1) / 0.4)
            if aa > 0:
                d = ImageDraw.Draw(f)
                d.text((1420 - 14, 480), "↓", font=ps._font(["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"], 56),
                       fill=ORANGE + (int(255 * aa),))
            ae = ease((t - 1.5) / 0.6)
            f.alpha_composite(with_alpha(e_card, ae), (cx, 580 + int(60 * (1 - ae))))
        f.alpha_composite(mark, (140, 60))
        return f

    def intro_frame(t):
        f = bg.copy(); a = ease(t / 0.9); d = ImageDraw.Draw(f)
        if icon:
            f.alpha_composite(with_alpha(icon.resize((180, 180)), a), ((W - 180) // 2, 250 - int(30 * (1 - a))))
        nf = F(True, 72); nm = "AI Budget Assistant"
        d.text(((W - d.textlength(nm, font=nf)) // 2, 470), nm, font=nf, fill=WHITE + (int(255 * a),))
        b = ease((t - 0.6) / 0.8)
        tf = F(False, 44); tl = wrap(d, deck["title"], tf, 1500)
        for i, ln in enumerate(tl):
            d.text(((W - d.textlength(ln, font=tf)) // 2, 600 + i * 58), ln, font=tf, fill=ORANGE + (int(255 * b),))
        return f

    def outro_frame(t):
        f = bg.copy(); a = ease(t / 0.8); d = ImageDraw.Draw(f)
        if icon:
            f.alpha_composite(with_alpha(icon.resize((160, 160)), a), ((W - 160) // 2, 260))
        tf = F(True, 80)
        d.text(((W - d.textlength(otitle, font=tf)) // 2, 470), otitle, font=tf, fill=WHITE + (int(255 * a),))
        sf = F(False, 40)
        d.text(((W - d.textlength(osub, font=sf)) // 2, 600), osub, font=sf, fill=GREY + (int(255 * a),))
        return f

    timeline = [("intro", INTRO_S)] + [(k, SCENE_S) for k in range(len(scenes))] + [("outro", OUTRO_S)]

    def frame_at(seg, t):
        return intro_frame(t) if seg == "intro" else outro_frame(t) if seg == "outro" else scene_frame(seg, t)

    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, f"promo-{lang}.mp4")
    ff = shutil.which("ffmpeg")
    if not ff:
        import imageio_ffmpeg; ff = imageio_ffmpeg.get_ffmpeg_exe()
    p = subprocess.Popen([ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
                          "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for si, (seg, dur) in enumerate(timeline):
        nxt = timeline[si + 1][0] if si + 1 < len(timeline) else None
        for fi in range(int(dur * FPS)):
            t = fi / FPS
            fr = frame_at(seg, t)
            if nxt is not None and t > dur - FADE_S:  # crossfade into the next segment
                k = (t - (dur - FADE_S)) / FADE_S
                fr = Image.blend(fr, frame_at(nxt, 0.0), k)
            p.stdin.write(fr.convert("RGB").tobytes())
    p.stdin.close(); p.wait()
    print("  built", os.path.relpath(out, ROOT))

if __name__ == "__main__":
    for lang in (sys.argv[1:] or list(ps.COPY)):
        render(lang)
