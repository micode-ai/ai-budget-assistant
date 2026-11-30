# -*- coding: utf-8 -*-
"""
Render the Google Play phone screenshots (1080x1920, headline + floating device) for the
"unique features" listing set, in all 11 languages. Same story and order as the homepage deck
(docs/marketing/landing/deck_copy.py); the copy here is shorter because it sits on a phone-sized
plaque.

Sources: docs/marketing/feature_graphics/by-language/<lang>/<screen>.jpg
Output:  docs/marketing/feature_graphics/play/<lang>/NN-<screen>.png  (NN = listing order)

Usage (from the repo root):
    python docs/marketing/scripts/build_play_screens.py            # all languages
    python docs/marketing/scripts/build_play_screens.py pl en      # some

Truth rules are the deck's: see the deck_copy.py docstring. The bank-push auto-capture shot
(00-autocapture) is rendered first when a real Android capture exists at
feature_graphics/by-language/<lang>/00-autocapture.jpg; it cannot be shot from the web build.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_store_assets as sa  # noqa: E402  (design helpers; importing runs nothing)

ROOT = sa.ROOT
SRC = os.path.join(ROOT, "feature_graphics", "by-language")
OUT = os.path.join(ROOT, "feature_graphics", "play")

def _font(cands, size):
    for c in cands:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    raise SystemExit(f"no font found among {cands}")

HEAD_FONTS = [sa.HEAD_FONT, "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
SUB_FONTS = [sa.SUB_FONT, "/usr/share/fonts/opentype/inter/Inter-Regular.otf",
             "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]

# (copy key, source screenshot): the chat and import shots were re-taken in the light theme as 13/14
ORDER = [("00-autocapture", "00-autocapture"), ("12-receipt-items", "12-receipt-items"),
         ("08-safe-to-spend", "08-safe-to-spend"), ("09-inflation", "09-inflation"), ("02-ai-chat", "13-ai-chat"),
         ("10-group-split", "10-group-split"), ("11-family-feed", "11-family-feed"), ("06-bank-import", "14-bank-import")]

COPY = {
 "pl": {
  "00-autocapture": ("Płacisz kartą - wydatek już jest", "Powiadomienie z banku zamienia się w wydatek, bez logowania do banku"),
  "12-receipt-items": ("Jeden paragon, kilka kategorii", "AI odczyta każdą pozycję i sama podzieli kwotę"),
  "08-safe-to-spend": ("Ile mogę dziś wydać?", "Jedna liczba: saldo minus rachunki i cele"),
  "09-inflation": ("Twoja własna inflacja", "Liczona z cen na Twoich paragonach"),
  "02-ai-chat": ("Napisz „kawa 12 zł” - gotowe", "Zapis po potwierdzeniu, pomyłkę cofniesz jednym słowem"),
  "10-group-split": ("Kto komu ile - bez kłótni", "Znajomi rozliczają się z linku, bez instalacji"),
  "11-family-feed": ("Większy zakup? Rodzina głosuje", "Wspólne konto i kanał rodziny na żywo"),
  "06-bank-import": ("Wyciąg z banku w minutę", "Polskie banki, Revolut i Wise - CSV lub PDF, resztę odczyta AI"),
 },
 "en": {
  "00-autocapture": ("Pay by card - it's already logged", "A bank push becomes an expense, no bank login needed"),
  "12-receipt-items": ("One receipt, several categories", "The AI reads every line and splits the total"),
  "08-safe-to-spend": ("How much can I spend today?", "One number: your balance minus bills and goals"),
  "09-inflation": ("Your own inflation", "Built from the prices on your receipts"),
  "02-ai-chat": ("Type “coffee 4.50” - done", "Saved after you confirm, undone with one word"),
  "10-group-split": ("Who owes whom, without the awkwardness", "Friends settle up from a link, no app needed"),
  "11-family-feed": ("Big purchase? The family votes", "A shared account and a live family feed"),
  "06-bank-import": ("Your bank statement in a minute", "Wise, Revolut and European banks - CSV or PDF, the AI reads the rest"),
 },
 "de": {
  "00-autocapture": ("Mit Karte zahlen - schon erfasst", "Die Push-Nachricht der Bank wird zur Ausgabe, ohne Bank-Login"),
  "12-receipt-items": ("Ein Bon, mehrere Kategorien", "Die KI liest jede Position und teilt den Betrag auf"),
  "08-safe-to-spend": ("Wie viel kann ich heute ausgeben?", "Eine Zahl: Kontostand minus Rechnungen und Ziele"),
  "09-inflation": ("Deine eigene Inflation", "Berechnet aus den Preisen auf deinen Kassenbons"),
  "02-ai-chat": ("Schreib „Kaffee 3,50“ - fertig", "Gebucht nach Bestätigung, mit einem Wort rückgängig"),
  "10-group-split": ("Wer schuldet wem? Ganz entspannt", "Freunde rechnen per Link ab, ohne App"),
  "11-family-feed": ("Größerer Kauf? Die Familie stimmt ab", "Gemeinsames Konto und Familien-Feed in Echtzeit"),
  "06-bank-import": ("Kontoauszug in einer Minute", "Sparkasse, DKB, ING, N26, Wise - CSV oder PDF, den Rest liest die KI"),
 },
 "es": {
  "00-autocapture": ("Pagas con tarjeta y ya está anotado", "La notificación del banco se convierte en gasto, sin claves del banco"),
  "12-receipt-items": ("Un ticket, varias categorías", "La IA lee cada línea y reparte el total"),
  "08-safe-to-spend": ("¿Cuánto puedo gastar hoy?", "Un número: tu saldo menos facturas y metas"),
  "09-inflation": ("Tu propia inflación", "Calculada con los precios de tus tickets"),
  "02-ai-chat": ("Escribe «café 2,50» y listo", "Se guarda al confirmar y se deshace con una palabra"),
  "10-group-split": ("Quién debe a quién, sin discusiones", "Tus amigos saldan cuentas desde un enlace, sin app"),
  "11-family-feed": ("¿Una compra grande? La familia vota", "Cuenta compartida y muro familiar en directo"),
  "06-bank-import": ("Tu extracto bancario en un minuto", "Wise, Revolut y bancos europeos - CSV o PDF, la IA lee el resto"),
 },
 "fr": {
  "00-autocapture": ("Vous payez, c'est déjà noté", "La notification de la banque devient une dépense, sans identifiants"),
  "12-receipt-items": ("Un ticket, plusieurs catégories", "L'IA lit chaque ligne et répartit le total"),
  "08-safe-to-spend": ("Combien dépenser aujourd'hui ?", "Un chiffre : votre solde moins factures et objectifs"),
  "09-inflation": ("Votre propre inflation", "Calculée avec les prix de vos tickets"),
  "02-ai-chat": ("Écrivez « café 2,50 », c'est fait", "Enregistré après confirmation, annulé d'un mot"),
  "10-group-split": ("Qui doit combien à qui, sans gêne", "Vos amis règlent depuis un lien, sans appli"),
  "11-family-feed": ("Un gros achat ? La famille vote", "Compte partagé et fil familial en direct"),
  "06-bank-import": ("Votre relevé bancaire en une minute", "Wise, Revolut et banques européennes - CSV ou PDF, l'IA lit le reste"),
 },
 "ru": {
  "00-autocapture": ("Заплатили картой - уже записано", "Пуш банка становится расходом, без логина от банка"),
  "12-receipt-items": ("Один чек, несколько категорий", "ИИ прочитает каждую позицию и разнесёт сумму"),
  "08-safe-to-spend": ("Сколько можно потратить сегодня?", "Одно число: остаток минус счета и цели"),
  "09-inflation": ("Ваша личная инфляция", "По ценам из ваших чеков"),
  "02-ai-chat": ("Напишите «кофе 250» - готово", "Запись после подтверждения, отмена одним словом"),
  "10-group-split": ("Кто кому сколько - без неловкости", "Друзья рассчитываются по ссылке, без приложения"),
  "11-family-feed": ("Крупная покупка? Семья голосует", "Общий счёт и семейная лента в реальном времени"),
  "06-bank-import": ("Выписка из банка за минуту", "Wise, Revolut и банки Европы - CSV или PDF, остальное прочитает ИИ"),
 },
 "ua": {
  "00-autocapture": ("Заплатили карткою - вже записано", "Пуш банку стає витратою, без логіна від банку"),
  "12-receipt-items": ("Один чек, кілька категорій", "ШІ прочитає кожну позицію й розподілить суму"),
  "08-safe-to-spend": ("Скільки можна витратити сьогодні?", "Одне число: залишок мінус рахунки та цілі"),
  "09-inflation": ("Ваша особиста інфляція", "За цінами з ваших чеків"),
  "02-ai-chat": ("Просто напишіть витрату - готово", "Запис після підтвердження, скасування одним словом"),
  "10-group-split": ("Хто кому скільки - без незручностей", "Друзі розраховуються за посиланням, без застосунку"),
  "11-family-feed": ("Велика покупка? Сім'я голосує", "Спільний рахунок і сімейна стрічка наживо"),
  "06-bank-import": ("Виписка з банку за хвилину", "Wise, Revolut і банки Європи - CSV або PDF, решту прочитає ШІ"),
 },
 "be": {
  "00-autocapture": ("Заплацілі карткай - ужо запісана", "Пуш банка становіцца выдаткам, без логіна ад банка"),
  "12-receipt-items": ("Адзін чэк, некалькі катэгорый", "ШІ прачытае кожную пазіцыю і размяркуе суму"),
  "08-safe-to-spend": ("Колькі можна выдаткаваць сёння?", "Адна лічба: рэшта мінус рахункі і мэты"),
  "09-inflation": ("Ваша асабістая інфляцыя", "Па цэнах з вашых чэкаў"),
  "02-ai-chat": ("Проста напішыце выдатак - гатова", "Запіс пасля пацверджання, адмена адным словам"),
  "10-group-split": ("Хто каму колькі - без няёмкасці", "Сябры разлічваюцца па спасылцы, без праграмы"),
  "11-family-feed": ("Буйная пакупка? Сям'я галасуе", "Агульны рахунак і сямейная стужка ў рэальным часе"),
  "06-bank-import": ("Выпіска з банка за хвіліну", "Wise, Revolut і банкі Еўропы - CSV ці PDF, астатняе прачытае ШІ"),
 },
 "nl": {
  "00-autocapture": ("Betaald met je pas - al genoteerd", "De melding van je bank wordt een uitgave, zonder bank-login"),
  "12-receipt-items": ("Eén bon, meerdere categorieën", "De AI leest elke regel en verdeelt het totaal"),
  "08-safe-to-spend": ("Hoeveel kan ik vandaag uitgeven?", "Eén getal: je saldo min rekeningen en doelen"),
  "09-inflation": ("Je eigen inflatie", "Berekend uit de prijzen op je bonnetjes"),
  "02-ai-chat": ("Typ „koffie 3,50” - klaar", "Opgeslagen na bevestiging, met één woord ongedaan"),
  "10-group-split": ("Wie wie wat schuldig is, zonder gedoe", "Vrienden rekenen af via een link, zonder app"),
  "11-family-feed": ("Grote aankoop? Het gezin stemt", "Gedeelde rekening en live gezinsfeed"),
  "06-bank-import": ("Je bankafschrift in een minuut", "Wise, Revolut en Europese banken - CSV of PDF, de AI leest de rest"),
 },
 "pt": {
  "00-autocapture": ("Pagou com cartão - já está registado", "A notificação do banco vira despesa, sem dados de acesso"),
  "12-receipt-items": ("Um talão, várias categorias", "A IA lê cada linha e reparte o total"),
  "08-safe-to-spend": ("Quanto posso gastar hoje?", "Um número: o saldo menos contas e objetivos"),
  "09-inflation": ("A sua própria inflação", "Calculada com os preços dos seus talões"),
  "02-ai-chat": ("Escreva «café 1,20» e pronto", "Guardado após confirmar, anulado com uma palavra"),
  "10-group-split": ("Quem deve a quem, sem constrangimentos", "Os amigos acertam contas por link, sem app"),
  "11-family-feed": ("Uma compra grande? A família vota", "Conta partilhada e feed da família em tempo real"),
  "06-bank-import": ("O seu extrato bancário num minuto", "Wise, Revolut e bancos europeus - CSV ou PDF, a IA lê o resto"),
 },
 "br": {
  "00-autocapture": ("Pagou no cartão - já está anotado", "A notificação do banco vira gasto, sem senha do banco"),
  "12-receipt-items": ("Um cupom, várias categorias", "A IA lê cada item e divide o total"),
  "08-safe-to-spend": ("Quanto posso gastar hoje?", "Um número: seu saldo menos contas e metas"),
  "09-inflation": ("A sua inflação", "Calculada com os preços dos seus cupons"),
  "02-ai-chat": ("Escreva “café 8 reais” e pronto", "Registrado após confirmar, desfeito com uma palavra"),
  "10-group-split": ("Quem deve para quem, sem climão", "Os amigos acertam pelo link, sem instalar nada"),
  "11-family-feed": ("Compra grande? A família vota", "Conta compartilhada e feed da família ao vivo"),
  "06-bank-import": ("Seu extrato bancário em um minuto", "Wise, Revolut e bancos europeus - CSV ou PDF, a IA lê o resto"),
 },
}

W, H, M = sa.W, sa.H, sa.MARGIN

def wrap(d, text, font, maxw):
    """Like sa.wrap, but breaks only at ordinary spaces, so a no-break space (French « … ») holds."""
    words, lines, cur = text.split(" "), [], ""
    for w in words:
        t = (cur + " " + w).strip(" ")
        if d.textlength(t, font=font) <= maxw: cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    return lines

def build(src, headline, subtitle, out):
    canvas = sa.vgradient((44, 28, 15), (11, 11, 14))
    canvas = sa.glow(canvas, (540, 690), (560, 520), sa.ORANGE, 165, 200)
    canvas = sa.glow(canvas, (150, 1500), (380, 360), (255, 90, 60), 60, 220)
    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle([M, 120, M + 96, 130], radius=5, fill=sa.ORANGE)
    # headline: at most two lines -- shrink until it fits, so long languages never hit the device
    for size in (76, 70, 64, 58, 54):
        hf = _font(HEAD_FONTS, size)
        lines = wrap(d, headline, hf, W - 2 * M)
        if len(lines) <= 2:
            break
    y = 156
    for ln in lines:
        d.text((M, y), ln, font=hf, fill=sa.WHITE); y += round(size * 1.18)
    sf = _font(SUB_FONTS, 34); y += 6
    for ln in wrap(d, subtitle, sf, W - 2 * M - 40)[:2]:
        d.text((M, y), ln, font=sf, fill=sa.GREY); y += 46
    if y > sa.DEV_TOP - 16:
        raise SystemExit(f"text overflows the device on {out}")
    shot = Image.open(src).convert("RGB")
    dev_h = round(shot.height * sa.DEV_W / shot.width)
    shot = sa.round_img(shot.resize((sa.DEV_W, dev_h), Image.LANCZOS), sa.RADIUS)
    dx, dy = (W - sa.DEV_W) // 2, sa.DEV_TOP
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    blk = Image.new("RGBA", (sa.DEV_W, dev_h), (0, 0, 0, 0))
    ImageDraw.Draw(blk).rounded_rectangle([0, 0, sa.DEV_W - 1, dev_h - 1], radius=sa.RADIUS, fill=(0, 0, 0, 170))
    shadow.alpha_composite(blk, (dx, dy + 34))
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(48)))
    canvas.alpha_composite(shot, (dx, dy))
    ImageDraw.Draw(canvas).rounded_rectangle([dx, dy, dx + sa.DEV_W - 1, dy + dev_h - 1],
                                             radius=sa.RADIUS, outline=(255, 255, 255, 48), width=4)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    canvas.convert("RGB").save(out, "PNG", optimize=True)

def main(langs):
    for lang in langs:
        n = 0
        outdir = os.path.join(OUT, lang)
        if os.path.isdir(outdir):
            for f in os.listdir(outdir):
                os.remove(os.path.join(outdir, f))
        for screen, shot in ORDER:
            src = os.path.join(SRC, lang, shot + ".jpg")
            if not os.path.exists(src):
                if screen != "00-autocapture":
                    print(f"  MISSING {lang}/{screen}")
                continue
            n += 1
            head, sub = COPY[lang][screen]
            build(src, head, sub, os.path.join(outdir, f"{n:02d}-{screen[3:]}.png"))
        print(f"  {lang}: {n} screenshots")

if __name__ == "__main__":
    main(sys.argv[1:] or list(COPY))
