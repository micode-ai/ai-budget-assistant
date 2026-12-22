# Eksport i raporty

> Generuj raporty PDF, Excel i CSV swoich finansow. Przegladaj miesieczne podsumowania wydatkow, twórz zaszyfrowane kopie zapasowe i otrzymuj automatyczne podsumowania e-mail.

## Przeglad

Ekran **Eksport i raporty** umozliwia generowanie raportow finansowych, przegladanie miesiecznych podsumowań, pobieranie/udostepnianie raportow i zarzadzanie kopiami zapasowymi danych. Uzyskaj dostep z zakladki Analityka za pomoca przycisku **Eksportuj raport** lub z **Ustawienia** > **Raporty i e-mail** > **Generuj raport**.

![Ekran Danych i raportów z synchronizacją, podsumowaniami e-mail i kopią zapasową](../img/data-reports.jpg)

## Formaty raportow

Dostepne sa trzy formaty eksportu:

| Format | Opis | Dostepnosc |
|---|---|---|
| **CSV** | Wartosci rozdzielane przecinkami, kompatybilne z Excel i Google Sheets | Wszystkie plany |
| **PDF** | Sformatowany raport z podsumowaniem, podzialem na kategorie i lista transakcji | Wszystkie plany |
| **Excel** | Skoroszyt wieloarkuszowy z arkuszami Podsumowanie, Wydatki i Przychody | Wszystkie plany |

Generowanie raportow i tworzenie kopii zapasowych jest bezplatne we wszystkich planach. Platne jest tylko automatyczne wysylanie e-mailem, opisane ponizej.

Sumy sa podawane w **Twojej walucie wyswietlania** — tej z przycisku na ekranie glownym, a nie w walucie jednej z transakcji. Kwoty zapisane w innej walucie sa przeliczane po aktualnych kursach, zanim cokolwiek zostanie zsumowane, i raport o tym informuje. Kazda transakcja na liscie zachowuje swoja wlasna walute, wiec zawsze widzisz, co faktycznie zostalo zapisane. Jesli kurs jest niedostepny, taka kwota nie wchodzi do sum, zamiast byc policzona w zlej walucie — i raport rowniez to zaznacza.

## Generowanie raportu

1. Wybierz **format** (CSV, PDF lub Excel)
2. Wybierz **okres czasu**:
   - **Ostatni tydzien** — ostatnie 7 dni
   - **Ten miesiac** — od 1. dnia miesiaca do dzisiaj
   - **Ostatni kwartal** — ostatni *pelny* kwartal kalendarzowy (w sierpniu to kwiecien-czerwiec). Okres zamkniety, wiec jego liczby sie nie zmieniaja
   - **Ten rok** — od 1 stycznia do dzisiaj
   - **Konkretny miesiac** — dowolny pojedynczy caly miesiac z ostatnich 24
   - **Wlasny zakres** — wlasna data poczatkowa i koncowa
3. Dotknij **Generuj**
4. Raport zostaje wygenerowany i **zapisany**. Na Androidzie otwiera sie wybor folderu i plik ladowany jest tam, gdzie wskazesz - aplikacja pokaze potem sciezke. Na iOS otwiera sie arkusz udostepniania, wiec mozesz uzyc "Zapisz w Plikach". W wersji przegladarkowej plik po prostu sie pobiera. Jesli anulujesz wybor folderu, nic nie zostanie zapisane - raport nadal czeka na liscie ponizej.
5. Raport pojawi sie takze w **Ostatnich raportach** w celu pozniejszego dostepu

Jeśli konto ma **Miesiąc finansowy** (na przykład od dnia wypłaty, 10.), **Ten miesiąc** zaczyna się tego dnia, a **Konkretny miesiąc** obejmuje ten okres — *październik* to 10 października – 9 listopada. Tydzień, kwartał i rok pozostają kalendarzowe.

Pod przyciskami widac dokladne daty, ktore obejmie raport — te same daty sa wpisane w naglowku pliku. Jesli wlasny zakres jest niepelny albo jego poczatek jest po koncu, przycisk **Generuj** pozostaje nieaktywny.

Otwarcie tego ekranu przyciskiem **Eksportuj raport** na zakladce Analityka przenosi tu okres, ktory wlasnie ogladasz - jesli cofnales sie tam do czerwca, raport bedzie przygotowany za czerwiec, a nie za biezacy miesiac. Okres trwajacy konczy sie na dzisiaj, zakonczony obejmuje caly swoj zakres.

Raporty sa przechowywane przez 7 dni, a nastepnie automatycznie usuwane.

## Zakres raportu

W polu **Raport obejmuje** wybierz, co zawiera plik:

- **To konto** - konto, w którym jesteś (domyślnie).
- **Wszystkie konta** - wszystkie twoje konta, oprócz tych wyłączonych na ekranie Wszystkie konta.
- **Grupa** - jedna z twoich grup kont (Pro).

Raport z wielu kont ma kolumny **Konto** i **Uwaga** oraz podsumowanie dla każdego konta. Wiersze z uwagą - wydatki planowane, kwoty z podziału rachunku i przelewy między własnymi kontami - są wypisane, żebyś je widział, ale **nie** wchodzą do żadnej sumy. W pełni zaszyfrowane konta są pominięte i wymienione na końcu raportu. Liczby zgadzają się z ekranem Wszystkie konta. Taki raport jest przechowywany 7 dni, jak każdy inny, i otworzysz go z dowolnego konta.

## Podsumowanie miesieczne

Migawka aktywnosci finansowej biezacego miesiaca:

- **Lacznie przychodow** i **Lacznie wydatkow**
- **Stopa oszczednosci** — procent zaoszczedzonego dochodu
- **Glowne kategorie** — Twoje najwieksze kategorie wydatkow z kwotami
- Dane sa buforowane przez 7 dni i odswiezaja sie automatycznie
- Zawsze **biezacy** miesiac — nie zalezy od okresu wybranego powyzej

## Ostatnie raporty

Lista ostatnio wygenerowanych raportow pokazujaca:

- Ikona formatu (CSV/PDF/Excel)
- Nazwa pliku i data utworzenia
- Rozmiar pliku
- Przycisk **Pobierz** — zapisuje plik bezposrednio na urzadzeniu (Android: wybierz folder przez SAF; iOS: zapisz w Plikach)
- Przycisk **Udostepnij** — otwiera systemowy arkusz udostepniania, aby wyslac raport e-mailem, przez komunikator lub inne aplikacje

## Kopia zapasowa danych

Dostepne na **wszystkich planach**:

- **Eksportuj kopie zapasowa** — tworzy pelna kopie zapasowa JSON danych Twojego konta (wydatki, przychody, budzety, kategorie, tagi, projekty, portfele itp.)
  - **Gdzie zapisywany jest plik:** W systemie Android otwiera sie wybor folderu, a kopia zapasowa jest zapisywana w wybranym folderze — aplikacja pokazuje nastepnie dokladna sciezke. Jesli pominiesz wybor folderu (lub w systemie iOS), otworzy sie systemowe menu udostepniania, dzieki czemu mozesz "Zapisac w Plikach", Pobranych lub na dysku w chmurze. Komunikat o powodzeniu pojawia sie dopiero po faktycznym zapisaniu lub udostepnieniu pliku.
- **Przywroc kopie zapasowa** — importuj wczesniej wyeksportowana kopie zapasowa
- Jesli szyfrowanie jest wlaczone, zaszyfrowane pola sa uwzgledniane w kopii zapasowej w stanie niezmienionym
- **Ostatnia kopia** — wiersz nad przyciskiem pokazuje, jak stara jest najnowsza kopia tego konta, i ostrzega, gdy jej brak lub ma ponad 3 miesiące. Konta z ponad 100 transakcjami (w pełni szyfrowane: ponad 20) dostają też kartę z przypomnieniem na ekranie głównym; po zamknięciu znika na 60 dni. Nie wysyłamy e-maili ani powiadomień push.

Uzyskaj dostep do kopii zapasowej z **Ustawienia** > **Raporty i e-mail**.

## Eksportuj wszystkie moje dane

Zabierz wszystko ze **wszystkich kont** naraz: **Ustawienia** > **Dane i raporty** > **Eksportuj wszystkie moje dane**. Dostępne we wszystkich planach.

Otrzymasz jeden plik ZIP z profilem i ustawieniami, tabelą CSV wszystkich wydatków i przychodów, pozostałymi danymi (czaty, cele, listy zakupów, inwestycje i inne) oraz kopią zapasową każdego konta, którą można wczytać przez **Przywroc kopie zapasowa**.

- Z kont należących do innej osoby trafiają tylko Twoje własne wpisy.
- Zdjęcia paragonów i załączniki są dołączane tylko po włączeniu tej opcji, do 100 MB.
- Konta szyfrowane end-to-end są eksportowane w postaci zaszyfrowanej i odczyta je tylko aplikacja z Twoim kluczem. Przed odejściem zapisz czytelne raporty.
- Plik powstaje na serwerze, więc najpierw zsynchronizuj. Do 5 eksportów na godzinę.

## Raporty e-mail

Automatyczne podsumowania e-mail dostarczane do Twojej skrzynki odbiorczej:

| Funkcja | Opis | Wymagany plan |
|---|---|---|
| **Tygodniowe podsumowanie e-mail** | Tygodniowy przeglad wydatkow z glownymi kategoriami | Business |
| **Miesieczny raport e-mail** | Miesieczne podsumowanie z porownaniem miesiac do miesiaca | Pro i Business |

Miesięczne podsumowanie przychodzi 1. dnia za właśnie zakończony miesiąc kalendarzowy. Jeśli konto ma **Miesiąc finansowy** (na przykład od dnia wypłaty, 10.), przychodzi w tym dniu i obejmuje właśnie zakończony okres — 10 października – 9 listopada — w porównaniu z poprzednim.

Skonfiguruj te opcje w **Ustawienia** > **Raporty i e-mail**:

- Przelacz tygodniowe/miesieczne e-maile wlacz/wylacz
- Wybierz dzien tygodnia dla raportow tygodniowych (domyslnie poniedzialek)

## Szyfrowanie i raporty

- **Poziom 0** (bez szyfrowania) — wszystkie dane wyswietlane poprawnie w raportach
- **Poziom 1** (szyfrowanie tekstu) — kwoty wyswietlaja sie poprawnie; nazwy kategorii i opisy moga pojawiac sie puste w raportach generowanych na serwerze. Podsumowanie miesieczne rozwiazuje nazwy kategorii z danych lokalnych urzadzenia
- **Poziom 2** (pelne szyfrowanie) — raporty sa niedostepne (kwoty sa zaszyfrowane po stronie serwera)

## FAQ

- **P: Dlaczego widze puste nazwy kategorii w moim raporcie PDF?**
  **O:** Jesli masz wlaczone E2EE (Poziom 1), nazwy kategorii sa zaszyfrowane na serwerze. Raport generowany na serwerze nie moze ich odszyfrowac. Kwoty pozostaja dokladne.

- **P: Jak dlugo sa przechowywane raporty?**
  **O:** Raporty sa automatycznie usuwane po 7 dniach. Pobierz je niezwlocznie po wygenerowaniu.

- **P: Czy moge eksportowac dane ze wspolnego konta?**
  **O:** Tak, kazdy czlonek konta moze generowac raporty i kopie zapasowe dla wspolnego konta.

- **P: Co jest uwzglednione w kopii zapasowej?**
  **O:** Wszystko: wydatki, przychody, budzety, kategorie, tagi, projekty, portfele, transfery i wymiany walut dla biezacego konta.

---

*Zobacz takze: [Analityka](./06-analytics.md) | [Ustawienia](./11-settings.md) | [Plany subskrypcji](./12-subscription.md) | [Szyfrowanie](./15-encryption.md)*
