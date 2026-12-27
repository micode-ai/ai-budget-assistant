# Dane referencyjne

> Kategorie, sklepy, tagi i projekty to podstawa organizacji wydatków. Zarządzaj nimi z jednego miejsca: **Ustawienia → Dane referencyjne**.

## Przegląd

Wszystkie cztery typy danych referencyjnych zarządzane są z jednego miejsca w Ustawieniach. Interfejs jest spójny: **dotknij wiersza, aby edytować**, dotknij **+** aby dodać, dotknij **ikony kosza** aby usunąć.

![Centrum danych referencyjnych z kategoriami, sklepami, tagami i projektami](../img/reference-data.jpg)

> **Rola Obserwatora**: członkowie z rolą Obserwatora mogą przeglądać dane referencyjne, ale nie mogą dodawać, zmieniać nazw ani usuwać.

## Kategorie

Kategorie klasyfikują wydatki i dochody. Każda ma nazwę i kolor.

- Dotknij wiersza kategorii, aby zmienić nazwę lub kolor
- Nazwy kategorii muszą być unikalne w obrębie typu, więc zmiana nazwy na taką, której używa już inna kategoria, zostanie odrzucona wraz z wyjaśnieniem
- Dotknij **+** przy „Kategorie wydatków" lub „Kategorie dochodów" aby utworzyć nową
- Dotknij ikony kosza aby usunąć kategorię
  - Usunięcie jest zablokowane, jeśli kategoria jest używana przez aktywne wydatki lub budżety
  - Kategorii systemowych (predefiniowanych) nie można usunąć
- Jeśli przypisana kategoria nie pojawia się na innych urządzeniach, otwórz aplikację raz z dostępem do internetu — przypisania zostaną wysłane ponownie automatycznie
- Kategorii używanej przez wydatki, budżety lub podkategorie nie można usunąć — najpierw usuń je lub przypisz gdzie indziej

### Scalanie kategorii

Aby połączyć dwie kategorie, otwórz kategorię, stuknij **Scal z inną kategorią** i wybierz kategorię, która wszystko przejmie. Trafiają tam transakcje, podkategorie i limity budżetów (limity w tym samym budżecie są sumowane). Następnie scalona kategoria zostaje usunięta. Tej operacji nie można cofnąć i wymaga ona połączenia z internetem.

Gdy usunięcie kategorii jest zablokowane, bo jest ona nadal używana, komunikat proponuje **Scal z inną kategorią** jako wyjście. Scalać mogą tylko właściciele i edytorzy, i tylko kategorie tego samego typu (wydatek z wydatkiem, przychód z przychodem). Kategorii domyślnych nie można scalić z inną, ale inne kategorie można scalić z nimi.

### Archiwizowanie kategorii

Nie używasz już kategorii, ale chcesz zachować jej historię? Otwórz ją i dotknij **Archiwizuj**. Zniknie z list wyboru przy dodawaniu transakcji i budżetów, a automatyczna kategoryzacja przestanie ją wybierać. Podkategorie są archiwizowane razem z nią. Dawne wpisy, analityka, budżety i płatności cykliczne pozostają bez zmian.

Zarchiwizowane kategorie są na dole ekranu; dotknij **Przywróć**, aby którąś odzyskać. Utworzenie kategorii o tej samej nazwie również ją przywraca. Reguła sklepu wskazująca zarchiwizowaną kategorię jest wstrzymana, dopóki nie przywrócisz kategorii lub nie usuniesz reguły. Archiwizacja wymaga połączenia z internetem.

## Sklepy

Sklepy są tworzone automatycznie podczas dodawania wydatków. Ekran Sklepy służy do usuwania duplikatów i poprawiania błędów.

- Dotknij wiersza sklepu, aby zmienić jego nazwę
- Zmiana nazwy łączy wszystkie wydatki ze starą nazwą pod nową (masowa aktualizacja)
- Usunięcie usuwa nazwę sklepu ze wszystkich pasujących wydatków (same wydatki pozostają)

> Sklepów nie można tworzyć ręcznie — pojawiają się automatycznie przy dodawaniu wydatków.

### Reguły kategorii

Aplikacja uczy się na podstawie Twoich poprawek. Za każdym razem, gdy zmienisz kategorię wydatku z nazwą sklepu, automatycznie zapisywana jest **reguła kategorii**. Gdy ten sklep pojawi się ponownie — w zaimportowanym wyciągu bankowym lub CSV Wise, na zeskanowanym paragonie albo w automatycznie przechwyconym powiadomieniu bankowym (Android) — aplikacja zastosuje Twoją regułę i przypisze kategorię bez ręcznej korekty.

- Jeden nietypowy zakup nie zmienia reguły: jeśli sklep ma już swoją stałą kategorię, nowa zostanie zapamiętana dopiero wtedy, gdy trafią do niej trzy z jego ostatnich dziesięciu wydatków
- Nauczone reguły wyświetlają się w sekcji **Reguły kategorii** na dole ekranu Sklepy
- Dotknij ikony kosza, aby usunąć regułę
- Dotknij ikony odświeżania obok reguły, aby ją **ponownie zastosować** — znajdzie to wydatki tego sklepu już przypisane do innej kategorii i zaproponuje przeniesienie ich także do kategorii reguły, dzięki czemu starsze wydatki nadrobią reguły nauczone później
- Reguły są przechowywane na serwerze i synchronizowane na wszystkich Twoich urządzeniach

### Miesięczne limity w sklepach

Ustaw miesięczny limit dla sklepu na ekranie Sprzedawcy (dotknij **+** w karcie *Miesięczne limity w sklepach*). Cienki pasek pokazuje wydatki w tym miesiącu, a powiadomienie dostaniesz przy 80% i 100%. Limity nie zmieniają budżetów.

- Dotknij strzałki **›** przy sprzedawcy (albo nazwy sprzedawcy w wydatku lub w Analityce), aby otworzyć jego stronę: łączne wydatki, ten rok, średni koszyk, wizyty, pierwszy i ostatni zakup, wykres z 12 miesięcy, reguła kategorii i limit miesięczny oraz wszystkie zakupy

## Tagi

Tagi pozwalają oznaczać wydatki dowolnymi słowami kluczowymi, niezależnie od kategorii.

- Dotknij **+** aby utworzyć tag (wpisz nazwę i wybierz kolor)
- Dotknij wiersza tagu, aby zmienić nazwę lub kolor
- Dotknij ikony kosza aby usunąć tag ze wszystkich wydatków

**Wskazówka:** Używaj tagów do tymczasowego śledzenia: „Wyjazd służbowy", „Remont", „Prezenty".

## Projekty

Projekty grupują wydatki według celu lub działania.

- Dotknij **+** aby utworzyć projekt (nazwa, opis, kolor, opcjonalny budżet)
- Dotknij wiersza projektu aby otworzyć ekran szczegółów
  - Przeglądaj wszystkie powiązane wydatki, łączną kwotę i pozostały budżet
  - Użyj **ikony ołówka** (góra prawa) aby edytować
  - Użyj **ikony kosza** (góra prawa) aby usunąć
- Aby powiązać wydatek z projektem, otwórz wydatek i wybierz projekt

---

*Zobacz też: [Wydatki i dochody](./03-expenses-and-income.md) | [Analityka](./06-analytics.md) | [Ustawienia](./11-settings.md)*
