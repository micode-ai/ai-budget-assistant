# Czat-boty — Telegram, WhatsApp i Slack

> Zarządzaj finansami bezpośrednio z Telegrama, WhatsAppa lub Slacka. Rozmawiaj z AI, dodawaj wydatki, skanuj paragony i wysyłaj wiadomości głosowe — bez otwierania aplikacji.

## Przegląd

Połącz konto z **Telegramem**, **WhatsAppem**, **Slackiem** lub dowolną kombinacją jednocześnie. Wszystkie trzy boty oferują identyczne funkcje — używaj tego komunikatora, który preferujesz.

Aby połączyć: **Ustawienia → Czat-boty**.

## Łączenie konta

### Telegram
1. Dotknij **Połącz Telegrama** — pojawi się 8-znakowy kod (ważny 10 minut)
2. Otwórz Telegrama i znajdź bota
3. Wyślij `/link TWÓJ_KOD` (np. `/link A3F2B1`)
4. Zobaczysz „Konto połączone pomyślnie!"

### WhatsApp
1. Dotknij **Połącz WhatsApp** — pojawi się kod i kod QR
2. Dotknij **Otwórz WhatsApp** (wiadomość jest już wypełniona) lub zeskanuj kod QR
3. Wyślij `link TWÓJ_KOD` do bota
4. Zobaczysz „Konto połączone pomyślnie!"

### Slack
1. Dotknij **Połącz Slacka** — pojawi się 8-znakowy kod (ważny 10 minut)
2. Otwórz Slacka, znajdź aplikację **AI Budget Assistant** i otwórz z nią wiadomość bezpośrednią
3. Wyślij `link TWÓJ_KOD` (np. `link A3F2B1`)
4. Zobaczysz „Konto połączone pomyślnie!"

> Telegram, WhatsApp i Slack mogą być wszystkie połączone jednocześnie z tym samym kontem.

## Co możesz robić

- **Dodawać wydatki i dochody**: pisz naturalnie lub używaj poleceń
- **Czat z AI**: zadawaj dowolne pytania finansowe — ten sam AI co w aplikacji
- **Wiadomości głosowe**: mów swój wydatek lub pytanie (2 zapytania AI za wiadomość)
- **Zdjęcia paragonów**: wyślij zdjęcie do automatycznego skanowania (2 zapytania AI)
- **Sprawdzić użycie AI**: `/usage`
- **Przełączyć konto**: `/account`

## Polecenia

| Polecenie | Co robi |
|---|---|
| `/link KOD` | Połącz komunikator z aplikacją |
| `/expense 50 obiad` | Dodaj wydatek |
| `/group 120 pizza` | Dodaj wydatek do wspólnej grupy |
| `/income 3000 wynagrodzenie` | Dodaj dochód |
| `/category expense Jedzenie` | Utwórz kategorię |
| `/usage` | Sprawdź użycie AI |
| `/account` | Przełącz aktywne konto |
| `/newchat` | Rozpocznij nową rozmowę z AI |
| `/unlink` | Rozłącz bota |
| `/help` | Pokaż wszystkie polecenia |

> W **WhatsApp** i **Slacku** polecenia działają z `/` lub bez. Możesz też wpisać tylko kwotę i opis: `50 obiad`.

## Wydatek we wspólnej grupie

Wyślij `/group 120 pizza`, aby dodać wydatek do jednej ze swoich wspólnych grup (w WhatsAppie i Slacku działa też `group 120 pizza`). Jeśli należysz do kilku grup, bot zapyta, do której — wybierz ją z listy. Potem sprawdź kartę: grupa, kwota, opis, *płacisz ty*, *po równo* — i dotknij **Potwierdź** albo **Anuluj**, żeby nic nie dodawać. Płacącym jesteś zawsze ty, a wydatek zawsze dzieli się po równo między wszystkich członków; jeśli płacił ktoś inny albo podział ma być inny, dodaj wydatek w aplikacji. Aby podać inną walutę, wpisz ją po kwocie (`/group 25 EUR taksówka`): wydatek zostanie przeliczony na walutę grupy po dzisiejszym kursie, a jeśli kursu nie ma, bot o tym poinformuje i niczego nie doda. Zarchiwizowane grupy nie są proponowane, a to nie zużywa zapytań AI.

## Skanowanie paragonów

1. Zrób zdjęcie paragonu i wyślij je do bota
2. Bot rozpozna kwotę, datę i sprzedawcę
3. Jeśli data jest błędna — wyślij poprawną w formacie `DD.MM.RRRR`
4. Potwierdź lub anuluj

### Poprawianie zeskanowanych pozycji

OCR czasem źle odczyta cenę, wymyśli pozycję albo jakąś pominie. Dotknij **✏️ Pozycje** (w WhatsApp: **✏️ Popraw → Pozycje**) i wysyłaj po jednej poprawce w wiadomości:

| Wiadomość | Co robi |
|---|---|
| `3 = 14,69` | ustawia cenę pozycji 3 |
| `3: Chleb żytni` | zmienia nazwę pozycji 3 |
| `3 -` | usuwa pozycję 3 |
| `+ Chleb 5,99` | dodaje pozycję |
| `= 233,98` | poprawia sumę paragonu |

Działa i `14,69`, i `14.69`. Po każdej poprawce bot ponownie wysyła numerowaną listę oraz wiersz `Pozycje: … · suma paragonu: …` — jeśli te dwie liczby się nie zgadzają, coś na paragonie nadal jest źle odczytane. Podział na kategorie jest przeliczany z poprawionych pozycji, więc przy zmianie ceny popraw też sumę.

Gdy skończysz, dotknij **Dodaj wydatek** — nic nie jest zapisywane wcześniej, a anulowanie odrzuca wszystkie poprawki. Tutaj można poprawić tylko pozycje i sumę; aby zmienić kategorię pozycji, otwórz wydatek w aplikacji.

### Paragon ze stacji → dziennik paliwa

Jeśli zeskanowany paragon pochodzi ze stacji paliw, a litry i cena za litr zostały odczytane wyraźnie, bot zaraz po zapisaniu wydatku proponuje **⛽ Dodaj do dziennika paliwa (Twoje auto)** (na WhatsAppie przycisk brzmi **⛽ Do dziennika**, a auto jest podane w wiadomości). Stuknij go i wpisz stan licznika w km, np. `123456`; tankowanie zostanie zapisane dla tego auta jako do pełna. Auto jest wybierane tak samo jak w aplikacji: jedyne auto, w przeciwnym razie to, dla którego ostatnio zapisano tankowanie, w przeciwnym razie jedyne auto z tym rodzajem paliwa — gdy nadal nie wiadomo, przycisk się nie pojawia. **Pomiń** zostawia wydatek bez tankowania; każda inna wiadomość trafia do czatu jak zwykle. Obserwatorzy nie mogą zapisywać tankowań.

## Wiele kont

- Wspomnij nazwę konta w wiadomości: „Pokaż wydatki na koncie Rodzinnym" — AI zapyta to konto tylko dla tej wiadomości
- Użyj `/account` aby trwale zmienić domyślne konto

## Koszt zapytań AI

| Działanie | Zapytania AI |
|---|---|
| Wiadomość tekstowa / czat AI | 1 |
| Wiadomość głosowa | 2 |
| Zdjęcie paragonu | 2 |

Po przekroczeniu limitu bot powiadomi Cię zamiast przetwarzać zapytanie. Użyj `/usage` aby sprawdzić pozostały limit.

## Obsługa walut

Bot rozpoznaje symbole: ₴ (UAH), $ (USD), € (EUR), zł (PLN), £ (GBP), ₽ (RUB).

## Wykresy

Poproś bota o obrazek ze swoimi wydatkami. Wyślij `/stats` w Telegramie (albo `stats` w WhatsAppie i w wiadomości prywatnej na Slacku), wybierz wykres, a potem okres.

| Wykres | Plan |
|---|---|
| Wydatki w okresie | Bezpłatny |
| Według kategorii | Bezpłatny |
| Miesiąc do miesiąca | Pro |
| Budżety | Pro |
| Bezpieczna kwota do wydania | Pro |
| Przychody i wydatki (6 miesięcy) | Pro |
| Top sklepy | Pro |
| Kalendarz wydatków (miesiąc po dniach) | Pro |
| Trendy kategorii (6 miesięcy) | Pro |
| Nadchodzące opłaty (30 dni) | Pro |
| Wg osób (konta wspólne) | Pro |
| Cele i długi | Pro |

Wybór wykresu jest pogrupowany: **Wydatki**, **Budżet i pieniądze** oraz **Rodzina i cele**. Pod wykresem widać wykresy jego grupy i trzy przyciski grup; dotknij grupy, aby przełączyć — wykres zostaje na ekranie, a okres pozostaje zaznaczony.

Uwagi: kalendarz wydatków pokazuje miesiąc (bieżący lub poprzedni), przyszłe dni zostają puste. Trendy kategorii, nadchodzące opłaty oraz cele i długi pomijają okres. „Wg osób” działa tylko na kontach wspólnych, firmowych i podróżnych z co najmniej dwiema osobami. Przy średnim poziomie szyfrowania trendy kategorii, nadchodzące opłaty oraz cele i długi również są niedostępne.

**Okresy:** ten tydzień, ten miesiąc, poprzedni miesiąc, ostatnie 3 miesiące. Własny zakres dat to funkcja Pro: poproś o niego na czacie, np. „pokaż moje wydatki od 1 do 20 października”.

**Zapytaj na czacie:** możesz też napisać „pokaż, na co poszły moje pieniądze w tym miesiącu” — bot odpowie i wyśle wykres po swojej odpowiedzi.

**Dowolny wykres na pytanie:** poproś o wykres projektu, kategorii, sklepu lub słowa („kawa tydzień po tygodniu jako linia") albo swoich przychodów, a bot wyśle go jako obraz. Bezpłatne są tylko wydatki według kategorii za ten tydzień lub miesiąc, reszta to Pro.

**Szyfrowanie:** przy najwyższym poziomie szyfrowania wykresy nie są dostępne, a przy średnim brak wykresów według kategorii, budżetów i top sklepów (nazwy są zaszyfrowane).

Liczby pochodzą z Twoich danych, nigdy od AI. Jeśli za dany okres nie ma danych, bot to powie zamiast rysować pusty wykres. Na Slacku wykresy działają tylko w wiadomościach prywatnych. Możesz poprosić o maksymalnie 10 wykresów na 10 minut.

## FAQ

**P: Czy można połączyć Telegrama, WhatsApp i Slacka?**
Tak — są to niezależne połączenia i wszystkie działają jednocześnie.

**P: W jakim języku odpowiada bot?**
W języku ustawionym w Ustawienia → Wygląd.

---

*Zobacz też: [Czat AI](./07-ai-chat.md) | [Konta](./09-accounts.md) | [Ustawienia](./11-settings.md)*
