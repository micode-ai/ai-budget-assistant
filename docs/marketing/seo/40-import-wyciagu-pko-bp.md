---
title: "Jak pobrać wyciąg z iPKO (CSV) i dodać go do budżetu"
meta_description: "Jak pobrać historię i wyciąg z konta PKO BP w iPKO jako CSV i wgrać go do aplikacji budżetowej: sprzedawcy z płatności kartą, bez duplikatów."
target_keyword: "jak pobrać wyciąg z ipko"
slug: "import-wyciagu-pko-bp"
pair: "import-pko"
lang: "pl"
date: "2026-10-07"
---

# Jak pobrać wyciąg z iPKO (CSV) i dodać go do budżetu

Aby zaimportować historię z PKO BP, wyeksportuj operacje z bankowości internetowej do pliku CSV, a w AI Budget Assistant wybierz Ustawienia → Importuj transakcje → PKO BP i wskaż plik. Aplikacja odczyta kwoty ze znakiem, wyciągnie nazwy sklepów z płatności kartą, podpowie kategorie i pominie to, co już zaimportowałeś.

Czytnik PKO BP powstał na prawdziwym eksporcie, więc obsługuje jego specyficzny układ, w którym szczegóły operacji są rozrzucone po kilku kolumnach bez nazw.

## Jak pobrać wyciąg z iPKO?

Według [strony PKO BP o wyciągach](https://www.pkobp.pl/klient-indywidualny/aplikacja-iko-ipko/zmien-wyciag) (stan na grudzień 2026) miesięczny wyciąg pobierzesz w serwisie internetowym iPKO:

1. W zakładce **Moje produkty** wybierz konto, z którego chcesz pobrać wyciąg.
2. Wybierz **Szczegóły** → **Korespondencja z banku**.
3. Kliknij **Pobierz wyciąg** i wybierz dokument.

### Jak pobrać wyciąg z PKO na telefonie, w aplikacji IKO?

Według [centrum wsparcia PKO BP](https://www.pkobp.pl/klient-indywidualny/aplikacja-iko-ipko/centrum-wsparcia-bankowosci-elektronicznej/korzystanie) (stan na grudzień 2026) wyciąg z konta pobierzesz w serwisie internetowym iPKO, a w aplikacji mobilnej tylko **potwierdzenie przelewu** w PDF. Jeśli masz pod ręką sam telefon, zaloguj się do iPKO w przeglądarce telefonu.

W IKO pod **Ustawienia → Dane i personalizacja → Moje dane → Korespondencja z banku** zmienisz formę wyciągu z papierowej na elektroniczną, ale nie pobierzesz dokumentu.

### Wyciąg za 3 miesiące albo inny okres

Miesięczny wyciąg obejmuje stały okres. Gdy potrzebujesz trzech miesięcy do własnych rozliczeń, ustaw zakres dat w historii operacji i pobierz ją jako CSV (niżej). Jeśli dokument ma trafić do banku lub urzędu, najpierw zapytaj, czy przyjmą historię operacji, czy wymagają wyciągów. Opłat za wyciąg na żądanie nie podajemy, bo nie znaleźliśmy ich na stronach pomocy PKO BP. Sprawdź aktualną taryfę banku.

### Historia operacji w CSV, czyli plik do importu

Do budżetu wygodniej wgrać historię operacji niż miesięczny wyciąg: wybierasz dowolny zakres dat, a czytnik PKO BP w aplikacji jest napisany właśnie pod plik CSV z historii. Historię znajdziesz w iPKO w **Moje produkty** → konto → **Operacje na koncie**, a w IKO w **Szczegóły konta → Historia** ([PKO BP o historii konta](https://www.pkobp.pl/aktualnosci/bankowosc-elektroniczna/zmiany-w-historii-konta-aplikacja-serwis)). Ustaw zakres dat i pobierz listę operacji w formacie CSV. Strony banku nie podają nazwy przycisku eksportu dla kont osobistych, więc jeśli zobaczysz kilka formatów, wybierz CSV. Opcja **Pobierz raport JPK_WB** spod trzech kropek to raport dla urzędu skarbowego w XML, nie historia do budżetu.

Pobierz od razu dłuższy okres, na przykład trzy miesiące, bo nakładające się zakresy nie powodują duplikatów.

## Jak otworzyć CSV z PKO BP w Excelu?

Plik CSV z iPKO ma pola rozdzielone **przecinkami**, a kwoty z **kropką** dziesiętną, np. `-64.10`. Polski Excel zwykle oczekuje średnika i przecinka, więc po dwukrotnym kliknięciu wszystko może trafić do jednej kolumny, a kwoty zostaną tekstem. Zamiast tego:

1. Otwórz pusty arkusz i wybierz **Dane → Z pliku tekstowego/CSV**.
2. Wskaż plik i ustaw ogranicznik **Przecinek**. Jeśli polskie litery są zniekształcone, zmień **Pochodzenie pliku**, np. na UTF-8.
3. Kliknij **Przekształć dane**. Dla kolumny **Kwota** wybierz zmianę typu **Używając ustawień regionalnych**: liczba dziesiętna, angielski (Stany Zjednoczone).
4. Załaduj dane do arkusza.

Nazwy sklepów szukaj w kolumnach bez nagłówka na końcu wiersza. PKO wpisuje tam lokalizację płatności kartą. Do importu w aplikacji używaj oryginalnego pliku, nie kopii zapisanej w Excelu, bo Excel może zmienić separator i zapis kwot.

## Jak zaimportować plik z PKO BP?

1. **Pobierz plik CSV** z historii operacji.
2. W aplikacji wejdź w **Ustawienia → Importuj transakcje**.
3. Wybierz **PKO BP** (albo **Rozpoznaj automatycznie (dowolny bank)** — układ pliku zostanie rozpoznany po kolumnach „Data operacji”, „Kwota” i „Typ transakcji”).
4. Wskaż plik i poczekaj na podgląd.
5. Sprawdź wiersze i kategorie, odznacz zbędne i dotknij **Importuj**.

## Co aplikacja czyta z pliku PKO BP?

| Element | Jak jest traktowany |
|---|---|
| Format | CSV rozdzielany przecinkami, wszystkie pola w cudzysłowie, nagłówek w pierwszym wierszu |
| Kolumny | Data operacji, Data waluty, Typ transakcji, Kwota, Waluta, Saldo po transakcji, Opis transakcji oraz dodatkowe kolumny bez nazw |
| Kwota | Jedna kolumna ze znakiem, np. `-64.10` lub `+6600.00`, z kropką dziesiętną |
| Data | Z kolumny Data operacji |
| Waluta | Z kolumny Waluta, w razie braku PLN |
| Sprzedawca | Z dodatkowych kolumn: adres lokalizacji przy płatności kartą, nazwa odbiorcy lub nadawcy przy przelewie, w ostateczności tytuł lub typ transakcji |

Typowe problemy: tytuł płatności kartą bywa tylko ciągiem cyfr, więc nazwa sklepu pochodzi z pola lokalizacji. Jeśli ten sam sklep wygląda inaczej w różnych wierszach, popraw kategorię raz, a aplikacja zapamięta wybór.

## Jak uniknąć duplikatów?

Każdy wiersz dostaje unikalny identyfikator z daty, kwoty i opisu, więc ten sam plik zaimportowany po raz drugi niczego nie zdubluje. Dodatkowo aplikacja porównuje datę, kwotę i walutę z transakcjami, które masz już w koncie, także dodanymi ręcznie lub z paragonu. Wiersze uznane za znane są odznaczone i opisane jako „Już zaimportowano”. Dwa identyczne zakupy tego samego dnia pozostają dwiema transakcjami. Cały import możesz cofnąć w historii importów w ciągu 30 dni.

Więcej ogólnych wskazówek znajdziesz w poradniku [Jak zaimportować wyciąg bankowy i nadrobić miesiące w kilka minut](/blog/pl/jak-zaimportowac-wyciag-bankowy/). Jeśli plik z PKO wygląda inaczej niż opisano, przeczytaj [import wyciągu z dowolnego banku](/blog/pl/import-wyciagu-z-dowolnego-banku/). Aplikację wypróbujesz za darmo na [ai-budget.pl](https://ai-budget.pl).

## FAQ: Import historii z PKO BP

**Jak wyeksportować historię z PKO BP do CSV?**

W iPKO wejdź w Moje produkty, wybierz konto i otwórz Operacje na koncie, ustaw zakres dat i pobierz listę operacji jako CSV. Miesięczny wyciąg jest w innym miejscu: Moje produkty → konto → Szczegóły → Korespondencja z banku → Pobierz wyciąg. Do importu lepsza jest historia w CSV.

**Czy wyciąg z PKO pobiorę w aplikacji IKO?**

Nie. Według centrum wsparcia PKO BP wyciąg pobiera się w serwisie internetowym iPKO. W aplikacji pobierzesz potwierdzenie przelewu w PDF.

**Dlaczego CSV z PKO otwiera się w jednej kolumnie?**

Pola w pliku rozdziela przecinek, a polski Excel zwykle oczekuje średnika. Otwórz plik przez Dane → Z pliku tekstowego/CSV i wybierz ogranicznik Przecinek.

**Czy aplikacja czyta kwoty z PKO ze znakiem plus i minus?**

Tak. Plik PKO ma jedną kolumnę Kwota ze znakiem. Ujemna to wydatek, dodatnia to dochód, a kropka dziesiętna jest obsługiwana bez żadnych ustawień.

**Skąd aplikacja bierze nazwę sklepu przy płatnościach kartą?**

Z dodatkowych kolumn pliku, w których PKO zapisuje lokalizację operacji, na przykład adres sklepu. Znane sieci są dodatkowo ujednolicane do jednej nazwy.

**Czy import z PKO BP zdubluje transakcje, które dodałem ręcznie?**

Nie powinien. Aplikacja porównuje datę, kwotę i walutę z istniejącymi wydatkami i dochodami, także ręcznymi, i odznacza powtórki w podglądzie. Warto jednak rzucić okiem na podgląd, zanim klikniesz Importuj.

**Czy mogę cofnąć import?**

Tak, w historii importów na dole ekranu importu, przez 30 dni od importu. Po cofnięciu możesz wgrać ten sam plik jeszcze raz.
