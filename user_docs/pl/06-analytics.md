# Analityka

> Wizualizuj wzorce wydatkow za pomoca interaktywnych wykresow. Filtruj wedlug okresu i waluty, zaglebaj sie w szczegoly i korzystaj z wniosków opartych na AI, aby lepiej zrozumiec swoje finanse.

## Przeglad

Zakladka **Analityka** zapewnia kompleksowy widok Twoich wydatkow poprzez wykresy, wnioski i eksploracje danych. Wszystkie dane bazuja na wydatkach z wybranego konta.

![Ekran analityki z historią wydatków i przychodami według kategorii](../img/analytics.jpg)

## Zakres czasowy i filtry

U gory ekranu Analityki:

- **Przelacznik zakresu czasowego**: **Tydzien** | **Miesiac** | **Rok**
- **Filtr waluty**: **Wszystkie** waluty lub wybierz konkretna (USD, EUR, PLN itd.)

Jeśli konto ma ustawiony **Miesiąc finansowy** (na przykład od dnia wypłaty, 10.), widok **Miesiąc** go uwzględnia: *październik* obejmuje wtedy 10 października – 9 listopada, a dokładne daty widać pod nazwą miesiąca. Porównania z wcześniejszymi miesiącami i słupki miesięczne używają tych samych okresów. Widoki Tydzień i Rok zostają kalendarzowe.

Wybrany zakres wplywa na wszystkie wykresy i wnioski ponizej.

## Karty podsumowania

- **Lacznie wydano** — calkowite wydatki za wybrany okres
  - **vs. poprzedni okres** — "wiecej/mniej niz poprzedni tydzien/miesiac/rok" z procentem
  - **vs. srednia 3 miesiecy** — np. "18% powyzej sredniej 3 miesiecy" (zielony = ponizej, czerwony = powyzej), pojawia sie po co najmniej 1 pelnym poprzednim miesiacu
- **Srednio dziennie** — srednie dzienne wydatki

Dopóki okres trwa, oba porównania dotyczą tych samych dni: 5. dnia miesiąca twoje pierwsze pięć dni porównujemy z pierwszymi pięcioma dniami poprzedniego okresu (i ostatnich trzech miesięcy), więc rozpoczęty miesiąc nigdy nie wygląda jak duża oszczędność. **Średnio dziennie** liczy tylko dni, które już minęły. Wiersz ze średnią z 3 miesięcy pojawia się w widoku Miesiąc.

## Przychody a wydatki

Pokazuje, ile w wybranym okresie **zarobiono**, **wydano** i ile **zostało**, a także jaką część przychodów udało się zatrzymać (stopa oszczędności). Jeśli wydatki przekroczyły przychody, ostatnia wartość ma etykietę **Przekroczono**. Poniżej słupki porównują przychody i wydatki miesiąc po miesiącu: ostatnie 6 miesięcy w widoku Miesiąc i wszystkie miesiące roku w widoku Rok.

## Stałe a zmienne

Pokazuje, jaka część wydatków to koszty **stałe** — pieniądze, które i tak wychodzą w każdym okresie — i wymienia największe z nich. Wydatek liczy się jako stały, gdy jest cykliczny albo pasuje do jednej z aktywnych subskrypcji w menedżerze subskrypcji (ta sama nazwa albo ta sama kategoria i kwota). Wszystko inne jest zmienne. Aby czynsz lub inna regularna płatność liczyła się jako stała, oznacz ją jako cykliczną albo dodaj jako subskrypcję. Obciążenia, które menedżer subskrypcji zapisuje automatycznie przy odnowieniu, zawsze liczą się jako stałe — nawet po zmianie nazwy lub anulowaniu subskrypcji.

Możesz też oznaczyć całą kategorię wydatków jako stałą: otwórz **Ustawienia → Kategorie**, edytuj kategorię (np. *Mieszkanie*) i włącz **Licz jako koszt stały**. Dotyczy to bieżącego konta i wszystkich jego członków; przy podzielonym paragonie liczy się tylko część w tej kategorii.

## Najbliższe 30 dni

Widoczne, gdy oglądasz bieżący okres. To szacunek salda na każdy z najbliższych 30 dni: dzisiejsze saldo, plus przychody wpływające co miesiąc, minus odnowienia subskrypcji i wydatki cykliczne w ich terminach, minus typowy dzień codziennych wydatków. Jeśli saldo miałoby spaść poniżej zera, karta podaje, od którego dnia, a słupki pod linią to pokazują. **Nadchodzące** wymienia najbliższe płatności i wpływy. Wpłaty na cele oszczędnościowe nie są odejmowane, a przychody, które nie przychodzą co miesiąc, nie są liczone – traktuj tę liczbę jako wskazówkę, nie obietnicę. Planowane zakupy i długi z terminem spłaty też są odejmowane w ich dniu (zaległe — dziś); pieniądze, które inni są Ci winni, nie są liczone. Aby zobaczyć prognozę z tymi pieniędzmi, włącz na karcie **Uwzględnij pieniądze, które ktoś Ci winien**: pozostała kwota zostanie dodana w dniu terminu zwrotu (zaległe — dziś). Podobnie **Uwzględnij nieregularne przychody** dodaje średni dzień przychodów, które nie przychodzą co miesiąc (zlecenia, zwroty), z ostatnich miesięcy; przełącznik pojawia się tylko, gdy takie przychody są.

## Co się zmieniło

W widoku miesiąca karta **Co się zmieniło** pokazuje trzy kategorie, które wzrosły najbardziej, i trzy, które spadły najbardziej względem zeszłego miesiąca, z kwotą i udziałem w zmianie. Gdy miesiąc trwa, porównanie dotyczy tych samych dni zeszłego miesiąca.

## Rok do roku

W widoku miesiąca i roku ta karta porównuje okres z tym samym okresem rok wcześniej: sumę i najważniejsze kategorie, każdą z ówczesną kwotą i zmianą. Dopóki okres trwa, porównywana jest ta sama liczba dni, więc pierwszy tydzień tego miesiąca zestawiany jest z pierwszym tygodniem tego samego miesiąca rok temu. Większe wydatki są czerwone, mniejsze zielone; kategoria bez wydatków rok temu ma oznaczenie **nowe**. Jeśli konto ma **Miesiąc finansowy**, „ten sam miesiąc rok temu” to ten miesiąc finansowy. Karta pojawia się, gdy w zeszłorocznym okresie są wydatki.

## Kiedy wydaję

Siatka ostatnich dni — kolumna na tydzień i wiersz na dzień tygodnia — zabarwiona według wydatków danego dnia: im ciemniej, tym więcej (każdy odcień to ćwierć Twoich dni z wydatkami). Na komputerze obejmuje ostatnie 12 miesięcy, na telefonie tyle miesięcy, ile mieści się czytelnie. Stuknij dzień, aby zobaczyć datę i sumę; w przeciwnym razie karta podaje Twój największy dzień. Pod spodem **Średnio według dnia miesiąca** pokazuje, ile średnio wydajesz w każdym dniu miesiąca i które trzy dni kosztują najwięcej. Jeśli konto ma **Miesiąc finansowy**, dzień 1 to jego pierwszy dzień — dzień wypłaty. Aplikacja nie zna godziny zakupów, więc karta działa na dniach, nie godzinach. Pojawia się od 14 dni z wydatkami.

## Wszystkie konta

Otwórz **Wszystkie konta** na karcie Analityka, aby zobaczyć razem wszystkie konta, do których należysz, w walucie wyświetlania. Wybierz okres (ten miesiąc, poprzedni miesiąc, ten rok, poprzedni rok lub własny zakres), a zobaczysz **Wydano**, **Przychody** i **Saldo** wraz z porównaniem do poprzedniego okresu, udział każdego konta, wydatki i przychody według kategorii oraz miesiące jako słupki skumulowane.

- **Włączaj i wyłączaj konta.** Wyłącz konto, którego nie chcesz liczyć - na przykład konto wspólne, które liczy też inny członek. Wybór zapamiętujemy na tym urządzeniu. Konta inwestycyjne są na początku wyłączone.
- **Kategorie łączą się po nazwie.** "Zakupy spożywcze" na dwóch kontach to jeden wiersz.
- **Konta szyfrowane.** W pełni zaszyfrowanego konta nie da się odczytać i nie jest uwzględniane. Przy szyfrowaniu tekstu kategoria, którą sam zmieniłeś, widnieje jako **Inne**.
- **Nie liczą się jako wydatek ani przychód:** wydatki planowane, kwoty, które ktoś ci wisi po podziale rachunku, oraz przelewy między twoimi uwzględnionymi kontami.
- **Grupy (Pro).** Zapisz zestaw kont jako grupę - na przykład "Wynajem" - i porównuj obok siebie konta w obrębie grupy. Możesz mieć do 20 grup; usunięcie grupy nie rusza twoich kont ani danych. Grupy to funkcja Pro: po zmianie planu na niższy twoje grupy są ukryte (nie usunięte), dopóki znów nie przejdziesz na Pro.

## Majątek netto

Otwórz go z pozycji **Majątek netto** na karcie Analityka albo stukając kartę **Net Capital** na ekranie głównym. Sumuje wszystko, co masz na wszystkich kontach — pieniądze w każdym portfelu, wartość rynkową inwestycji i pieniądze, które ktoś jest Ci winien — minus Twoje własne długi, w walucie wyświetlania. Widzisz zmianę od poprzedniego miesiąca i od roku, cztery składniki i ostatnie 12 miesięcy na słupkach: każdy miniony miesiąc jest odtwarzany z Twoich zapisów i kursów walut z tego miesiąca, więc historia jest od pierwszego dnia. Jaśniejszy słupek oznacza, że część inwestycji wyceniono po cenie zakupu, bo dla tej daty nie było ceny rynkowej. W sekcji **Konta** możesz wyłączyć konto — np. wspólne konto, które inny członek też wlicza do swojego majątku; wybór zostaje na tym urządzeniu. W pełni zaszyfrowanego konta nie da się odczytać i nie jest liczone.

## Karuzela wnioskow AI

Poziomo przewijana karuzela wnioskow generowanych przez AI (wymaga planu Pro):

- **Anomalie wydatkow** — wykryto nietypowe wydatki (np. "78% wiecej niz zwykle na Transport")
- **Prognozy budzetowe** — kiedy prognozowane jest wyczerpanie budzetu
- **Mozliwosci oszczednosci** — sugestie redukcji wydatkow
- **Porownania kategorii** — jak Twoje wydatki rokladaja sie miedzy kategoriami
- **Zmiany trendow** — znaczace zmiany we wzorcach wydatkow

Kazda karta wnioskow ma poziom waznosci: krytyczny (czerwony), ostrzezenie (zolty) lub informacyjny (niebieski).

> **Uwaga:** Uzytkownicy darmowego planu widza zachete do ulepszenia: "Ulepsz do Pro, aby uzyskac wnioski AI."

## Wykresy

### Przychody wedlug kategorii (wykres pierścieniowy)

- Pokazuje Twoje przychody podzielone wedlug kategorii dla wybranego okresu
- Wyswietla sie tylko wtedy, gdy masz wpisy przychodow z kategoriami (np. Wynagrodzenie, Freelance, Dywidendy, Najem)
- Kodowany kolorami w palecie zielono-morskiej, odrozniajac sie od wykresow wydatkow
- Przychody bez kategorii sa grupowane jako „Inne"
- Pojawia sie powyzej wykresu trendu wydatkow
- Kategorie przychodów działają tak samo: kategorie główne pokazują sumę swoich podkategorii, a dotknięcie otwiera widok szczegółowy.

### Trend wydatkow (wykres slupkowy)

- Pokazuje dzienne lub miesieczne wydatki w wybranym okresie
- Interaktywny: dotknij dowolny slupek, aby zaglebic sie w dany segment czasowy

### Wydatki wg kategorii (wykres kolowy)

- Podzial na kategorie z procentami
- Kodowany kolorami wedlug kategorii
- Dotknij fragmentu kategorii głównej (oznaczonej ›), aby zobaczyć jej podkategorie; fragment bez podkategorii zostaje po dotknięciu tylko wyróżniony
- **Podkategorie są sumowane** — wykres pokazuje tylko kategorie główne, a kwota kategorii głównej obejmuje jej podkategorie. Kategorie główne z podkategoriami są oznaczone ›. Dotknij jednej z nich (fragmentu wykresu lub jej wiersza), aby przerysować wykres dla tej kategorii: jej podkategorie oraz „<Kategoria> (bez podkategorii)” dla wydatków zapisanych bezpośrednio na kategorii głównej. Dotknij ścieżki „Wszystkie kategorie › <Kategoria>”, aby wrócić. Widok szczegółowy resetuje się za każdym razem, gdy dane analiz są przeliczane: po dodaniu lub edycji transakcji, synchronizacji, zmianie języka albo zmianie okresu, konta lub waluty. Wydatki na usuniętej podkategorii pozostają osobnym fragmentem najwyższego poziomu, ponieważ aplikacja nie przechowuje usuniętych kategorii na urządzeniu. Znaczniki „vs średnia” dla kategorii głównej używają skumulowanej kwoty. To samo działa na kartach analiz w wersji webowej na komputer.

### Budzet vs Rzeczywistosc (grupowany wykres slupkowy)

- Porownanie obok siebie limitow budzetowych i rzeczywistych wydatkow
- Pokazuje **W normie** lub **Przekroczony** dla kazdej kategorii
- Pojawia sie tylko, jezeli masz aktywne budzety

### Wydatki wg dnia tygodnia (wykres tygodniowy)

- Analiza wzorcow pokazujaca, w ktore dni wydajesz najwiecej
- Słupki pokazują średnią na dzień (miesiąc z pięcioma sobotami nie zniekształca wyniku); wnioski: "Soboty: 31% wydatków"

### Wedlug sprzedawcow

- Glowni sprzedawcy, u ktorych wydawales w wybranym okresie
- Pokazuje do 8 pojedynczych sprzedawcow; reszta jest grupowana jako "Inne"
- Pojawia sie tylko gdy co najmniej jeden wydatek ma przypisanego sprzedawce
- Nazwy różniące się tylko wielkością liter lub spacjami (*Lidl*, *LIDL*) liczą się jako jeden sprzedawca; pod każdą nazwą widać liczbę zakupów i średnią kwotę zakupu

Jeśli ten sam sklep pojawia się pod kilkoma nazwami, otwórz **Ustawienia → Sprzedawcy**, aby je uporządkować: kliknij **Wybierz**, zaznacz warianty i **Scal** je w jedną nazwę. Aplikacja sugeruje też prawdopodobne grupy (na przykład kilka wpisów *Biedronka*), które możesz scalić jednym dotknięciem — dzięki temu będą liczone jako jeden sprzedawca na tych wykresach.

### Nawyki

Sprzedawcy, u których często robisz drobne zakupy (co najmniej 12 zakupów w ostatnich 90 dniach, w co najmniej 6 tygodniach). Widzisz liczbę wizyt, średni zakup, koszt miesięczny i kwotę roczną. Kwota roczna to tylko projekcja w tym tempie, a nie prognoza ani ocena.

### Według członków

- Kto zapisał jaką część wydatków w wybranym okresie.
- Pojawia się tylko na kontach wspólnych, gdzie co najmniej dwóch członków ma wydatki.

### Wedlug tagow / Wedlug projektow

- **Podzial tagow** — wydatki pogrupowane wedlug Twoich niestandardowych tagow
- **Porownanie projektow** — wydatki pogrupowane wedlug projektow
- Pomaga sledzic wydatki tematyczne (np. wszystkie wydatki #kawa lub koszty projektu "Wakacje")

## Drilldown (zaglebienie)

Dotknij dowolny element wykresu, aby zbadac glebiej:

1. Widok **Rok** — dotknij slupek miesiaca, aby przyblizye ten miesiac
2. Widok **Miesiac** — dotknij tydzien, aby przyblizye ten tydzien
3. Widok **Tydzien** — dotknij dzien, aby zobaczyc transakcje dzienne
4. Widok **Dzien** — zobacz poszczegolne transakcje

Uzyj przycisku **Wroc**, aby nawigowac w gore przez poziomy.

## Szybki przeglad

Ponizej wykresow znajdziesz tekstowe szybkie wnioski:

- **Glowna kategoria** — Twoja najwyzsza kategoria wydatkow w tym okresie
- **Dzien najwiekszych wydatkow** — dzien z najwyzszymi wydatkami
- **Dzienna wskazowka budzetowa** — zalecane dzienne wydatki, aby utrzymac sie w budzecie
- **Oszczednosci z paragonow** — laczna kwota zaoszczedzona na rabatach. Stuknij, aby zobaczyc, ktore sklepy dawaly Ci najwieksze rabaty i z jakich paragonow one pochodza.
- **Zaplacona kaucja** — laczna kwota kaucji za opakowania zwrotne z zeskanowanych paragonow. Stuknij, aby zobaczyc taki sam podzial wedlug sklepu/paragonu. To kwota zaplacona przy kasie, a nie zwrot — zwrocone butelki i puszki nie sa sledzone.

Obie pozycje pojawiaja sie tylko wtedy, gdy w danym okresie zarejestrowano rabat lub kaucje, i tylko gdy Twoje konto nie jest w pelni zaszyfrowane (w przeciwnym razie aplikacja nie moze odczytac kwot, aby je rozbic na szczegoly).

## Najczesciej kupowane

Tabela pokazujaca najczesciej kupowane pozycje z paragonow:
- Artykul
- Lacznie wydano
- Liczba zakupow

## Eksport

Dotknij **Eksportuj raport**, aby otworzyc ekran Eksport i raporty, gdzie mozesz generowac raporty PDF, Excel lub CSV, przegladac podsumowania miesieczne i zarzadzac kopiami zapasowymi danych. Zobacz [Eksport i raporty](./16-export-reports.md) po wiecej szczególów.

## Koszty dzieci

Sprawdź, ile kosztuje Cię każde dziecko, bez zgadywania.

- **Dodawanie dzieci:** Ustawienia > Dane referencyjne > Dzieci. Zapisujemy tylko imię i kolor. Zamiast usuwać, zarchiwizuj dziecko; jego wydatki pozostają przypisane.
- **Na koncie, usuwanie lub archiwizacja:** dzieci należą do konta, w którym jesteś (ekran je podaje) — każde konto, także wspólne, ma własną listę. Dziecko bez przypisanych kosztów można usunąć (otwórz je i stuknij **Usuń dziecko**); dziecko z kosztami można tylko zarchiwizować, aby koszty je zachowały. Na koncie szyfrowanym imię zapisuje się zaszyfrowane: najpierw odblokuj szyfrowanie w **Ustawienia → Bezpieczeństwo**, inaczej aplikacja o tym powie zamiast zapisać.
- **Utworzone na złym koncie?** Otwórz dziecko, stuknij **Przenieś do innego konta** i wybierz konto (takie, które możesz edytować). Przenieść można tylko dziecko bez przypisanych kosztów; na konto szyfrowane — przy odblokowanym szyfrowaniu.
- **Kategoria dla dziecka:** otwórz dziecko i wybierz **Kategorie tego dziecka** (np. kategorię z jego imieniem albo „Szkoła”). Każdy wydatek z tych kategorii trafia do dziecka automatycznie — już zapisane od razu po zapisaniu, nowe na bieżąco (importy z banku do następnego ranka). Wydatki przypisane ręcznie lub z przypisanymi pozycjami paragonu nie są zmieniane; usunięcie kategorii cofa tylko to, co dodała reguła. Wydatek, w którym kategoria jest tylko częścią podzielonego paragonu, nie jest przypisywany automatycznie.
- **Cały wydatek:** przy nowym lub istniejącym wydatku wybierz jedno lub kilkoro dzieci. Przy kilkorgu kwota dzieli się po równo, chyba że zmienisz udziały. Wydatek ma przypisanie całości albo pozycji paragonu, nie oba naraz; aplikacja zapyta przed zmianą.
- **Pozycje paragonu:** po zeskanowaniu paragonu przypisz pojedyncze pozycje (pieluchy, przybory szkolne) do dziecka. Aplikacja zapamięta wybór i zaproponuje go następnym razem. Propozycja nigdy nie jest stosowana bez Ciebie. „Wyodrębnij pozycje” zachowuje przypisanie produktów, które nadal są na paragonie, i informuje, ilu nie udało się przenieść.
- **Zbiorczo:** zaznacz kilka wydatków i wybierz Przypisz do dziecka. Wydatki z przypisaniem pozycji są pomijane, a liczba pominiętych jest pokazana.
- **Sumy:** ekran dziecka (i karta w zakładce Analityka) pokazuje ten miesiąc, ten rok i podział na kategorie w walucie wyświetlania. Suma ze znakiem ≈ zawiera przybliżenie, bo brakowało kursu; takie kwoty są pomijane, nie zgadywane. Wydatki planowane i należności z podziału rachunku nie są liczone.
- **800+ i pokrycie:** gdy przychód wygląda na świadczenie 800+ (np. „800+” lub „rodzina 800” w opisie), aplikacja proponuje oznaczyć go dla dziecka. Pokrycie to otrzymane świadczenie podzielone przez koszt dziecka w tym samym okresie.
- **Karta do udostępnienia:** obrazek z sumami dziecka. Imię jest domyślnie ukryte; można je włączyć.
- **Zestawienie PDF (Pro, edytorzy):** „zestawienie” kosztów dziecka za okres do 24 miesięcy: sumy, podział miesięczny i na kategorie, lista wydatków i paragony. Każda strona ma stopkę, że zestawienie sporządzono w aplikacji na podstawie danych wprowadzonych przez użytkownika, oraz czas „stan danych na”. To podsumowanie Twoich własnych zapisów, nie dokument prawny i nie jest poświadczone. Zawiera tylko to, co dotarło na serwer, więc aplikacja najpierw synchronizuje i prosi o chwilę czekania, jeśli coś jeszcze oczekuje. Niedostępne na kontach z szyfrowaniem end-to-end.
- **Rodzice w separacji:** trzymajcie dzieci na koncie osobistym, aby drugi rodzic nie widział pozostałych Twoich wydatków. Konto wspólne pokazuje wszystko wszystkim członkom.

## Koszty auta

Gdy konto ma pojazd, karta **Pojazdy** pokazuje, ile każdy kosztował w ostatnich 12 miesiącach, średnią miesięczną i dwa największe rodzaje kosztów (np. paliwo i ubezpieczenie). Nie podlega filtrowi okresu powyżej. Stuknij pojazd, aby otworzyć jego ekran: wybierz okres (3, 6, 12 miesięcy, 2 lata lub cały okres) i zobacz sumę, średnią miesięczną, wszystkie koszty na km i spalanie; koszty według miesięcy jako słupki (stuknij miesiąc, aby zobaczyć tylko jego koszty); podział według rodzaju (stuknij rodzaj, aby przefiltrować listę); spalanie między pełnymi bakami jako linię; oraz każde tankowanie i koszt — każdy otwiera swój wydatek. Kwoty są w walucie wyświetlania; te bez kursu wymiany są na liście, ale nie wliczają się do sum. **Zarządzaj** otwiera Ustawienia → Pojazdy, gdzie też oznaczasz koszty — zobacz [Ustawienia](./11-settings.md).

## FAQ

- **P: Dlaczego nie widze zadnych wykresow?**
  **O:** Wykresy pojawiaja sie po wprowadzeniu danych o wydatkach. Najpierw dodaj kilka wydatkow, a nastepnie sprawdz Analityke.

- **P: Jak generowane sa wnioski AI?**
  **O:** Wnioski sa generowane przez analize Twoich wzorcow wydatkow, porownanie z danymi historycznymi i identyfikacje anomalii. Wymaga to subskrypcji Pro lub Business.

---

*Zobacz takze: [Budzety](./05-budgets.md) | [Historia wydatkow](./08-spending-story.md) | [Eksport i raporty](./16-export-reports.md)*


## Rachunki w tym miesiącu

Karta Analityka wyświetla subskrypcje, wydatki cykliczne, raty i pożyczone długi z bieżącego miesiąca według terminu, wraz z kwotą, która jeszcze została do zapłaty. Rachunek odhacza się sam, gdy zaksięgujesz płatność o tej samej nazwie i podobnej kwocie (w granicach około jednej czwartej), także z powiadomień bankowych i importów. Jeśli płatność tylko wygląda podobnie, wiersz to zaznacza, ale pozostaje niezapłacony. Rachunki po terminie są wyróżnione; dotknij wiersza, aby go otworzyć.

Wydatek cykliczny działa inaczej: jego rachunek odhacza się, gdy tylko pojawi się płatność o tej samej nazwie, na dowolną kwotę — woda, prąd czy gaz co miesiąc kosztują inaczej. Dopóki nie jest opłacony, przycisk **Zapisz** obok otwiera formularz wydatku z poprzednią kwotą.

Jeśli płatność z planu jest już w wydatkach, wiersz pokazuje ten wydatek i przycisk **Powiąż**. Stuknij go, żeby je połączyć. Gdy wydatek dodatkowo powtarza się co miesiąc, aplikacja zaproponuje zatrzymanie powtarzania, żeby rachunek nie policzył się podwójnie.

## Niezbędne i elastyczne

Karta Analizy pokazuje, jaka część wydatków z tego miesiąca jest niezbędna, a jaka elastyczna, wraz z trendem z sześciu miesięcy. Zakupy spożywcze i opłaty startują jako niezbędne, rozrywka czy zakupy jako elastyczne. Dotknij „Pokaż kategorie” i wybierz oznaczenie dla dowolnej kategorii; podkategoria dziedziczy po nadrzędnej. Kategorie bez oznaczenia są liczone osobno. To pomoc w planowaniu, nie ocena.

## Kalendarz miesiąca

W zakładce Analizy, przy wybranym zakresie miesiąca, kalendarz barwi każdy dzień według wydatków (w porównaniu z typowym dniem wydatków, aby jeden duży zakup nie przysłonił reszty). Dotknij dnia, aby zobaczyć jego transakcje; w wersji web na komputerze najedź na dzień, by zobaczyć sumę. Wydatki planowane i należności z podziału nie są liczone.
