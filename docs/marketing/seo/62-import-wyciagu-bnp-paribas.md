---
title: "Wyciąg z BNP Paribas: pobierz PDF lub XLS do budżetu"
meta_description: "Jak pobrać wyciąg z BNP Paribas w GOonline (PDF, XLS), czy jest CSV, co z aplikacją GOmobile i jak dodać historię transakcji do budżetu domowego."
target_keyword: "jak pobrać wyciąg z bnp paribas"
slug: "import-wyciagu-bnp-paribas"
pair: "import-bnp-paribas"
lang: "pl"
date: "2026-12-23"
---

# Jak pobrać wyciąg z BNP Paribas (PDF, XLS, CSV) i dodać go do budżetu

Historię konta w BNP Paribas pobierzesz w bankowości internetowej GOonline: wejdź w zakładkę **Historia** i przy napisie **Pobierz historię** wybierz **XLS** albo **PDF**. Pobierania CSV bank w swoim przewodniku nie opisuje. W AI Budget Assistant plik XLS zapisz najpierw jako XLSX lub CSV, a potem wgraj go przez **Ustawienia → Importuj transakcje → Rozpoznaj automatycznie (dowolny bank)**.

Ten poradnik dotyczy klientów indywidualnych BNP Paribas Bank Polska. Aplikacja nie ma dla tego banku osobnego czytnika, więc układ pliku rozpoznaje AI.

## Jak pobrać historię transakcji w GOonline?

Według [przewodnika banku po GOonline](https://www.bnpparibas.pl/_fileserver/item/1526894) (udostępnionego na [stronie GOonline](https://www.bnpparibas.pl/klienci-indywidualni/bankowosc-internetowa/goonline); stan na grudzień 2026):

1. Zaloguj się do GOonline i otwórz zakładkę **Historia**.
2. W polu **Konta i karty** wybierz rachunek. Do importu zaznacz tylko jeden.
3. W polu **Zakres dat** ustaw okres, na przykład ostatnie 90 dni albo ostatni rok.
4. Pod polem **Konta i karty** znajdź napis **Pobierz historię** i kliknij **XLS** lub **PDF**.

Przewodnik pochodzi z 2022 roku, więc wygląd ekranu mógł się od tego czasu zmienić.

## Gdzie jest wyciąg z konta i z karty?

Wyciąg to coś innego niż historia: dotyczy okresu rozliczeniowego, a historię pobierasz za wybrany przez siebie zakres.

- **Konto:** przewodnik banku wskazuje zakładkę **Moje Finanse**, podzakładkę **Konta** i rozwijane **Szczegóły** przy rachunku, gdzie znajdziesz wyciąg transakcji.
- **Karta:** **Moje Finanse**, potem **Karty**, **Szczegóły**, **Zestawienie transakcji (Wyciągi)** i przycisk **Pobierz** przy wybranym okresie.

W obu przypadkach przewodnik nie podaje formatu pliku.

## Czy wyciąg pobierzesz w aplikacji GOmobile?

Nie znaleźliśmy takiej opisanej ścieżki. Strona banku o [historii transakcji w GOmobile](https://www.bnpparibas.pl/aplikacja-mobilna-go-mobile/funkcje-aplikacji/historia-transakcji) (stan na grudzień 2026) opisuje przeglądanie historii (sekcja **Historia** na ekranie głównym, **Pokaż wszystko** lub **Pełna Historia**), wyszukiwarkę, filtry i szczegóły operacji. Jedyny plik, o którym wspomina, to potwierdzenie przelewu w PDF.

Potwierdzenie jednego przelewu to nie wyciąg, więc do importu użyj GOonline.

## Czy BNP Paribas daje wyciąg w CSV?

W przewodniku po GOonline przy historii są tylko **XLS** i **PDF**. Jeśli potrzebujesz CSV, możesz go zrobić sam z pliku XLS:

1. Otwórz pobrany plik w arkuszu kalkulacyjnym (Excel, LibreOffice Calc, Arkusze Google).
2. Jeżeli nad nazwami kolumn są dodatkowe wiersze (tytuł, dane posiadacza), usuń je. Nazwy kolumn powinny być w pierwszym wierszu.
3. Zapisz plik jako **XLSX** albo **CSV UTF-8**.

Aplikacja czyta pliki CSV, XLSX i PDF. Starszego binarnego formatu XLS nie odczytuje, dlatego ten krok warto wykonać zawsze.

## Jak dodać historię z BNP Paribas do budżetu?

1. W AI Budget Assistant wejdź w **Ustawienia → Importuj transakcje**.
2. Wybierz **Rozpoznaj automatycznie (dowolny bank)** i wskaż plik (do 5 MB).
3. Jeśli format nie jest jeszcze znany, aplikacja poprosi o zgodę na użycie AI. Dla CSV i XLSX do zewnętrznego dostawcy AI trafiają nazwy kolumn i do 10 przykładowych wierszy. Zgodę dajesz raz dla konta, a zamiast niej możesz sam przypisać kolumny.
4. W podglądzie sprawdź daty, kwoty, walutę i opisy. Popraw kolumny, jeśli coś się nie zgadza.
5. Odznacz zbędne wiersze i dotknij **Importuj**.

Z pliku XLSX czytany jest tylko pierwszy arkusz. Import CSV i XLSX nie wymaga planu Pro.

## A jeśli wolisz wgrać PDF?

PDF z BNP Paribas odczytuje AI, a to funkcja planu Pro. Wymaga zgody, a tekst wyciągu trafia do zewnętrznego dostawcy AI. Plik musi mieć warstwę tekstową, więc skan ani zdjęcie nie zadziałają. Aplikacja próbuje porównać sumę operacji z saldem początkowym i końcowym. Gdy nie może tego potwierdzić, pokaże ostrzeżenie — wtedy porównaj pozycje z oryginałem.

## XLS czy PDF — co wybrać?

| Kwestia | XLS zapisany jako XLSX lub CSV | PDF |
|---|---|---|
| Plan | bez Pro | Pro |
| Przygotowanie pliku | otwarcie i ponowny zapis | brak |
| Co robi AI | dopasowuje kolumny | odczytuje transakcje z tekstu |
| Co sprawdzić | kolumny i walutę | kompletność i kwoty |

W obu przypadkach aplikacja porównuje datę, kwotę i walutę z transakcjami, które już masz, i odznacza powtórki. Cały import cofniesz w historii importów przez 30 dni.

Nie testowaliśmy importu na plikach z BNP Paribas, dlatego przed zatwierdzeniem porównaj kilka pozycji z bankiem. Jak działa rozpoznawanie nieznanych formatów, opisujemy w artykule [Co zrobić, gdy twojego banku nie ma na liście](/blog/pl/import-wyciagu-z-dowolnego-banku/).

Ogólny przewodnik: [Jak zaimportować wyciąg bankowy i nadrobić miesiące w kilka minut](/blog/pl/jak-zaimportowac-wyciag-bankowy/). O tym, jak uporządkować wydatki po imporcie, przeczytasz w artykule [Kontrola wydatków w aplikacji](/blog/pl/kontrola-wydatkow-aplikacja/). Aplikację wypróbujesz na [ai-budget.pl](https://ai-budget.pl).

## FAQ: Wyciąg z BNP Paribas

**Jak pobrać wyciąg z BNP Paribas w PDF?**

W GOonline otwórz zakładkę **Historia**, wybierz rachunek i zakres dat, a przy napisie **Pobierz historię** kliknij **PDF**. Wyciąg za okres rozliczeniowy przewodnik banku wskazuje w **Moje Finanse**, w szczegółach konta lub karty.

**Czy BNP Paribas pozwala pobrać historię w CSV?**

W przewodniku po GOonline nie ma takiej opcji, są XLS i PDF. Plik CSV zrobisz sam, zapisując XLS w arkuszu kalkulacyjnym jako CSV UTF-8.

**Czy wyciąg pobiorę w aplikacji GOmobile?**

Strona banku o historii w GOmobile tego nie opisuje. Wspomina o potwierdzeniu przelewu w PDF, które nie zastępuje wyciągu.

**Czy import z BNP Paribas jest darmowy?**

Pliki CSV i XLSX zaimportujesz bez planu Pro. Odczyt PDF przez AI wymaga planu Pro.

**Czy muszę podawać aplikacji hasło do banku?**

Nie. Plik pobierasz sam z GOonline i wgrywasz go do aplikacji, bez łączenia jej z kontem bankowym.
