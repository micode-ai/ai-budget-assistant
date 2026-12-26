# Importowanie transakcji z banku

> Importuj transakcje z wyciągu CSV, XLSX lub PDF swojego banku. Obsługiwane: mBank, PKO BP, Erste Bank, Alior Bank, Revolut, Wise, monobank, PrivatBank, Nubank, OFX, banki niemieckie (Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank, N26) oraz dowolny bank przez uniwersalny mapper kolumn.

## Obsługiwane banki

- **mBank** — eksport CSV
- **PKO BP** — eksport CSV
- **Erste Bank** — wyciąg PDF
- **Alior Bank** — wyciąg PDF
- **Revolut** — eksport Excel (lub CSV)
- **Wise** — eksport CSV (wielowalutowy, konwersje wykrywane automatycznie)
- **Banki niemieckie** — eksport CSV z Sparkasse, Volksbank / Raiffeisenbank, DKB, ING Deutschland, comdirect, Commerzbank, N26. Te banki pojawiają się na liście, gdy aplikacja jest po niemiecku; **Rozpoznaj automatycznie** rozpoznaje pliki w każdym języku. Transakcje oczekujące (jeszcze niezaksięgowane) są pomijane, żeby po zaksięgowaniu nie zaimportowały się dwa razy
- **PrivatBank** — wyciąg XLSX z Privat24. Bank pojawia się na liście, gdy aplikacja jest po ukraińsku lub rosyjsku; **Rozpoznaj automatycznie** rozpoznaje plik w każdym języku. Kwoty są importowane w walucie karty; zakup w innej walucie zachowuje pierwotną kwotę w opisie. Stary plik .xls trzeba najpierw zapisać jako XLSX
- **monobank** — wyciąg CSV z aplikacji monobank, z nagłówkami po ukraińsku lub angielsku. Bank pojawia się na liście, gdy aplikacja jest po ukraińsku lub rosyjsku; **Rozpoznaj automatycznie** rozpoznaje plik w każdym języku. Kwoty są importowane w walucie karty; zakup w innej walucie zachowuje pierwotną kwotę w opisie. Kategorie są podpowiadane na podstawie kodu sprzedawcy (MCC). Pieniądze wpłacone do słoika („jar”) lub z niego wypłacone są pokazane **bez zaznaczenia**. Kolumny cashbacku i prowizji nie tworzą osobnych transakcji
- **Nubank** — eksport CSV wyciągu z konta lub rachunku karty kredytowej (oba formaty). Raty pozostają widoczne w opisie („Parcela 2/10”)
- **OFX** — plik OFX udostępniany przez Itaú, Inter, Bradesco, Nubank i wiele innych banków, dla kont i kart. Spłata rachunku karty na wyciągu z konta oraz pieniądze przenoszone do oszczędności i z powrotem są pokazane **bez zaznaczenia**, żeby ten sam wydatek nie liczył się dwa razy. Zaznacz spłatę, jeśli nie importujesz samego rachunku karty. Pozycje brazylijskie widać na liście, gdy aplikacja jest po portugalsku (Brazylia); **Rozpoznaj automatycznie** rozpoznaje te pliki w każdym języku
- **Inny** — dowolny bank, przez uniwersalny mapper kolumn (CSV)
- **Arkusze** — wyciągi XLSX też działają; aplikacja czyta pierwszy arkusz

## Jak importować

1. Przejdź do **Ustawienia → Import transakcji**
2. Wybierz swój bank z listy (lub **Inny (CSV)**, jeśli go nie ma)
3. Wybierz plik wyeksportowany z banku
4. Aplikacja pokazuje podgląd — każdy wiersz oznaczony jako wydatek, dochód lub wymiana waluty
5. Odznacz niepotrzebne wiersze i kliknij **Importuj**

Aplikacja pomija wiersze, które już istnieją w koncie, dopasowując po dacie, kwocie i walucie.

**Prosto z aplikacji banku (Android):** wyeksportuj wyciąg, kliknij **Udostępnij** i wybierz **AI Budget** — podgląd otworzy się od razu, bez zapisywania pliku. Pliki CSV, XLSX i OFX do 5 MB, jeden wyciąg naraz. Po udostępnieniu PDF wybierz **Wyciąg bankowy**. Nic nie zostanie zaimportowane, dopóki nie zatwierdzisz podglądu.

## Na które konto trafi wpis

Jeśli prowadzisz kilka kont, podgląd podpowiada, gdzie należy każdy wiersz: sklep, którego ostatnie zakupy zapisywałeś(-aś) na koncie **Dom**, zostanie zaproponowany dla **Domu**, z kategorią, której tam używasz. Sklep używany na kilku kontach albo nowy zostaje na bieżącym koncie.

Dotknij konta i kategorii w wierszu, aby je zmienić: tylko w tym wierszu albo we wszystkich wierszach tego odbiorcy. Karta nad listą pokazuje, ile wpisów trafi na każde konto; **Zostaw wszystko w…** przywraca wszystkie na bieżące. Wpisy na wspólnym koncie widzą jego członkowie, więc sprawdź kartę przed importem.

Proponowane są tylko konta, na których możesz dodawać wpisy; bez podróży, kont inwestycyjnych i innych zaszyfrowanych kont. To, co konto już ma, nie zostanie na nie zaimportowane ponownie. Cofnięcie importu usuwa jego wpisy ze wszystkich kont.

## Wpisy potwierdzone przez wyciąg

Jeśli dodajesz wydatki ręcznie, podgląd pokazuje, ile z nich potwierdza ten wyciąg. Przy włączonej opcji **Oznacz je i zaimportowane pozycje jako sprawdzone** (domyślnie) import odznacza te wpisy oraz nowe, także wtedy, gdy nie ma nic nowego do dodania. Wpisy gotówkowe nigdy nie są odznaczane. Wyłącz opcję, aby nic nie odznaczać.

Po imporcie **Pokaż niesprawdzone** otwiera transakcje z okresu wyciągu, tylko nieodznaczone i niegotówkowe wydatki: to, czego bank nie pokazuje, podwójne wpisy lub błędne kwoty. Cofnięcie importu usuwa zaimportowane pozycje, ale nie zdejmuje oznaczeń z twoich wpisów.

## Gdzie znaleźć eksport w swoim banku

- **mBank**: Bankowość internetowa → Historia operacji → Eksport → CSV
- **PKO BP**: iPKO → Historia operacji → Eksportuj → CSV
- **Erste Bank**: bankowość internetowa → Wyciągi → pobierz wyciąg (PDF)
- **Alior Bank**: Alior Online → Wyciągi → pobierz wyciąg (PDF)
- **Revolut**: aplikacja Revolut → Start → Konta → wybierz walutę → Więcej (...) → Wyciąg → wybierz okres i typ dokumentu **Excel** → Wygeneruj
- **Wise**: wise.com → Transactions → Statements and Reports → wybierz zakres dat → CSV → wybierz walutę → Pobierz

> **Wskazówka dla Wise:** Wise generuje jeden CSV na każde saldo walutowe. Importuj każdą walutę osobno. Do 469 dni na eksport.

## Wise — konwersje walut i opłaty

Przy konwersji walut w Wise (np. 100 USD → EUR) powstają dwa wiersze. Aplikacja automatycznie wykrywa te pary i tworzy jeden rekord **Wymiany walut** (Portfel → Wymiany).

Opłaty Wise z kolumny `Total fees` są automatycznie wliczane w kwotę wydatku.

## Co jest importowane

Każdy wiersz staje się Wydatkiem, Dochodem lub Wymianą walut. Kategorie są sugerowane automatycznie dla popularnych sklepów. Każdy wiersz jest oznaczony unikalnym ID — ponowny import tego samego pliku jest bezpieczny.

**Schludniejsze nazwy sprzedawców.** Znane sieci sklepów są rozpoznawane automatycznie, dzięki czemu wiersz z wyciągu taki jak `BIEDRONKA 1234 WARSZAWA` jest zapisywany po prostu jako **Biedronka**. Jeden sklep jest wtedy widoczny w analityce jako jeden sprzedawca, a nie dziesiątki oddzielnych wpisów.

## „Inny" — uniwersalny mapper

Jeśli Twojego banku nie ma na liście, wybierz **Inny (CSV)**. Aplikacja pokaże podgląd pliku i poprosi o wskazanie kolumn z datą, kwotą i opisem. Zapisz to mapowanie — kolejny CSV z takim samym układem kolumn zostanie zaimportowany automatycznie.

## Gdy nic nie rozpoznaje Twojego wyciągu

Jeśli żaden z powyższych banków nie pasuje, a plik nie ma prostego układu kolumn, który aplikacja mogłaby sama odgadnąć, może poprosić model AI o rozpoznanie kolumn za Ciebie — która jest datą, która kwotą i tak dalej.

**Zanim cokolwiek zostanie wysłane, zostaniesz zapytany raz.** Za pierwszym razem dla danego konta zobaczysz ekran wyjaśniający, co opuszcza Twoje urządzenie: dla CSV lub arkusza — tylko wiersz nagłówka plus do 10 przykładowych wierszy, nigdy cały plik. Dla wyciągu PDF — pierwsze 20 linijek wyodrębnionego tekstu. Decydujesz raz na konto; potem aplikacja pamięta Twój wybór.

- **Zaakceptuj**, a plik zostanie odczytany ponownie z kolumnami ustalonymi przez model.
- **Odrzuć**, a trafisz od razu do opisanego wyżej ręcznego mappera. Odrzucenie następuje, zanim cokolwiek zostanie przeanalizowane, więc nie ma jeszcze czego wypełnić — mapujesz kolumny tak samo, jak w przypadku każdego innego nieobsługiwanego banku.

**Wynik jest pokazany, a nie zakładany.** Gdy dopasowanie przez AI się powiedzie, podgląd pokazuje rząd „chipów" nad transakcjami — coś w rodzaju `Data → Data operacji`, `Kwota → Kwota` — razem z odgadniętą nazwą banku. To najlepsza próba, nie pewność: dotknij tego rzędu w dowolnej chwili, aby otworzyć mapper i poprawić źle rozpoznaną kolumnę.

**Kilka rzeczy jest oznaczanych do sprawdzenia, a nie po cichu zakładanych:**
- Jeśli plik w ogóle nie ma kolumny z walutą, każdy wiersz jest odczytywany w walucie Twojego konta, o czym informuje powiadomienie — dotknij go, aby zmienić walutę przed importem; zmiana obejmuje cały plik.
- Odczytanie liczb z PDF trudniej zweryfikować niż z CSV, więc aplikacja próbuje potwierdzić, że znalezione kwoty sumują się do salda końcowego wyciągu. Gdy nie może tego potwierdzić, zobaczysz powiadomienie z prośbą o sprawdzenie listy. To nie błąd — to po prostu normalna sytuacja, gdy wyciąg nie drukuje salda bieżącego do porównania albo gdy sprawdzenie się nie zgadza.

**Wyciągi PDF wymagają planu Pro.** Odczyt PDF przez AI wymaga więcej obliczeń niż CSV, więc jest to funkcja Pro — konto darmowe zobaczy tam ekran podniesienia planu zamiast komunikatu o błędzie.

Banki wymienione wyżej (mBank, PKO BP, Erste, Alior, Revolut, Wise) nie są tym objęte — importują się dokładnie tak, jak opisano wcześniej na tej stronie.

## Pliki PDF zabezpieczone hasłem

Jeśli Twój bank lub usługodawca blokuje pliki PDF, aplikacja przy otwieraniu poprosi o hasło. Działa to tutaj dla wyciągów, przy skanowaniu paragonów i faktur oraz dla plików udostępnionych z innej aplikacji. Hasło trafia na nasz serwer tylko po to, by otworzyć ten plik: nie zapisujemy go i nie przekazujemy usłudze AI. Paragon zachowany przy wydatku pozostaje oryginalnym, zablokowanym plikiem, więc przy otwarciu poza aplikacją hasło będzie znów potrzebne. Boty na czatach i przekazywanie e-maili nie mogą zapytać o hasło — najpierw zdejmij zabezpieczenie albo prześlij plik w aplikacji.

## Przelewy między Twoimi kontami

Gdy przelewasz pieniądze z jednego swojego konta na drugie (np. z konta osobistego na oszczędnościowe) i importujesz oba wyciągi, te same pieniądze pojawiłyby się dwa razy — jako wydatek na jednym koncie i przychód na drugim.

Przy imporcie drugiego wyciągu podgląd pokazuje sekcję **„Wygląda na przelewy między Twoimi kontami”**. Każda karta pokazuje kwotę, wiersz z tego wyciągu i pasującą transakcję zaimportowaną już na inne Twoje konto, a także pewność dopasowania.

- Karty **Pewne dopasowanie** (ten sam dzień albo opis typu „przelew własny”) są domyślnie zaakceptowane; karty **Możliwe dopasowanie** czekają na Twoją decyzję.
- Stuknij **Akceptuj**, aby zapisać parę jako jeden przelew, albo **Pomiń**, aby zaimportować wiersz jak zwykle.
- Zaakceptowane wiersze są oznaczone na liście jako **Zostanie zapisany jako przelew** i nie liczą się jako wydatki ani przychody.

Po imporcie przelew pojawia się w **Portfel → Przelewy**, a pasująca transakcja na drugim koncie zostaje nim zastąpiona. Dopasowywane są tylko kwoty w tej samej walucie. **Cofnięcie** tego importu przywraca wszystko jak było.

## Historia importów i Cofnięcie

Sekcja **Poprzednie importy** na dole **Ustawienia → Import transakcji** pokazuje ostatnie 20 importów.

Aby cofnąć import, dotknij **strzałki cofania** (↩) po prawej. Wszystkie transakcje z tego importu zostaną usunięte, a blokada duplikatów zostanie wyczyszczona.

- Cofnięcie jest dostępne przez **30 dni** od importu.

## Nie widzisz swojego banku?

Na dole **Ustawienia → Import transakcji** jest karta **„Nie widzisz swojego banku?"**. Dotknij, podaj nazwę banku i załącz przykładowy wyciąg.

## Kodowanie

Dla CSV aplikacja automatycznie wykrywa UTF-8 i Windows-1250. Wyciągi PDF są odczytywane bezpośrednio.

## Przenosisz się z innej aplikacji?

W **Ustawienia → Import transakcji** znajdziesz osobną kartę **„Przenosisz się z innej aplikacji?"** z Monefy, Wallet by BudgetBakers i Money Manager / 1Money.

Wyeksportuj historię ze starej aplikacji, wybierz tutaj odpowiedni wiersz, a transakcje przeniosą się — **razem z kategoriami**. Kategoria, którą tam miałeś, a której tu jeszcze nie ma, zostanie utworzona, więc historia przyjdzie uporządkowana, a nie jako jedna wielka kupka.

Przelewy między Twoimi własnymi kontami w starej aplikacji są pomijane: to nie są wydatki, a ich import liczyłby je podwójnie.

Twojej aplikacji nie ma na liście? Użyj **Wykryj automatycznie** na górze — nieznane formaty są analizowane automatycznie i zwykle i tak importują się poprawnie.

---

*Zobacz też: [Wydatki i dochody](./03-expenses-and-income.md) | [Portfel i wymiana](./10-wallet-and-exchange.md) | [Ustawienia](./11-settings.md)*

## Raport po imporcie

Gdy import wnosi prawdziwy kawałek historii (co najmniej dziesięć wydatków), aplikacja zamiast zwykłego „gotowe” otwiera krótki raport:

- **Średnie wydatki miesięczne** i okres, który obejmuje wyciąg.
- **Na co poszły pieniądze** — główne kategorie z kwotami i udziałem.
- **Znalezione subskrypcje** — płatności tej samej kwoty u tego samego odbiorcy w regularnym, miesięcznym lub tygodniowym odstępie, których jeszcze nie śledzisz.
- **Proponowane budżety miesięczne** — dla największych kategorii bez budżetu, na podstawie średnich wydatków, zaokrąglone w górę.
- **Możliwe duplikaty** — ten sam odbiorca i kwota w odstępie jednego dnia. Często to dwa prawdziwe zakupy, więc są tylko pokazywane, nigdy usuwane — warto szybko sprawdzić w banku.
- **Gdzie wydajesz najwięcej** — najwięksi sprzedawcy.

Wszystkie propozycje są od razu zaznaczone. Dotknij **Ustaw zaznaczone**, aby jednym ruchem utworzyć budżety i zacząć śledzić subskrypcje, wcześniej odznacz to, czego nie chcesz, albo dotknij **Nie teraz**. Nic nie powstaje, dopóki nie dotkniesz. Kwoty są pokazane w Twojej walucie wyświetlania.
