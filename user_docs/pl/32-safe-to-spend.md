# Planowanie — Bezpieczne wydatki, dostępność i automatyczne przechwytywanie

> Trzy narzędzia działające razem, abyś mógł wydawać z pewnością: żywa dzienna liczba budżetu, pytanie w czacie „Czy mogę sobie na to pozwolić?" i automatyczne rejestrowanie wydatków z powiadomień bankowych (tylko Android).

## Bezpieczne wydatki dzisiaj

Na ekranie głównym wyświetlana jest liczba **Bezpieczne wydatki** — kwota, którą możesz dzisiaj wydać i nadal pokryć wszystkie znane zobowiązania do końca miesiąca.

### Co jest uwzględniane

Liczba jest obliczana na podstawie:
- **Saldo portfela** — aktualne salda we wszystkich walutach, przeliczone na Twoją walutę wyświetlania.
- **Nadchodzące subskrypcje** — aktywne subskrypcje odnawiane przed końcem miesiąca (z Menedżera subskrypcji).
- **Nadchodzące wydatki cykliczne** — wydatki w rytmie tygodniowym, miesięcznym lub rocznym przypadające przed końcem miesiąca.
- **Wpłaty na cele** — dzienna kwota niezbędna do utrzymania Twoich celów oszczędnościowych na dobrej ścieżce.
- **Oczekiwany przychód** — jeśli aplikacja wykryje regularny miesięczny przychód (ta sama kwota, przerwa ~30 dni, co najmniej dwa razy w ciągu ostatnich 90 dni), zostaje on dodany jako oczekiwany przychód, a najbliższy termin wypłaty używany jako horyzont.

Jeśli konto ma **Miesiąc finansowy** (na przykład od dnia wypłaty, 10.), „koniec miesiąca” oznacza koniec tego okresu — 9. dzień — a nie koniec miesiąca kalendarzowego.

Jeśli saldo portfela nigdy nie zostało ustawione (brak salda początkowego i korekty), portfel zna tylko to, co zapisano, licząc od zera. Bezpieczne wydatki i prognoza **Najbliższe 30 dni** informują wtedy o tym i proponują **Ustaw saldo** — wpisz, ile faktycznie masz, a obie liczby będą liczone od prawdziwych pieniędzy. Na ekranie głównym sama kwota ma dopisek **Od zera · saldo nieustawione**, więc widać to bez otwierania szczegółów.

### Formuła

```
Bezpieczne wydatki = (Saldo + Oczekiwany przychód − Zobowiązania) ÷ Pozostałe dni
```

Wynik jest ograniczony do zera — nigdy nie zobaczysz liczby ujemnej. Jeśli zobowiązania przekraczają saldo, liczba wyświetla 0 z objaśniającą notatką.

### Szczegółowe rozbicie

Kliknij liczbę, aby otworzyć arkusz rozbicia pokazujący każdy składnik: saldo portfela, oczekiwany przychód, nadchodzące subskrypcje, wydatki cykliczne i wpłaty na cele. Wszystkie kwoty są w Twojej walucie wyświetlania; pojawia się notatka, jeśli jakiekolwiek przeliczenie użyło przybliżonego kursu.

### Widget

Bezpieczne wydatki są dostępne jako widget ekranu głównego. Możesz go pokazać lub ukryć w **Ustawienia → Widgety**.

## Czy mogę sobie na to pozwolić? (Wyrocznia dostępności)

Zadawaj czatowi AI pytania takie jak „Czy mogę sobie pozwolić na bilet lotniczy za 200 €?" lub „Czy mogę kupić nowy laptop za 3500 zł?". Czat używa tego samego silnika co Bezpieczne wydatki i daje deterministyczną odpowiedź tak lub nie — AI tylko narruje werdykt, nigdy nie zgaduje.

Możliwe odpowiedzi:
- **Tak** — kwota mieści się w dzisiejszym bezpiecznym budżecie.
- **Tak, ale z trudem** — mieści się w dostępnym saldzie, ale zużywa jego większość.
- **Nie** — przekracza dostępne środki.
- **Tak, ale opóźnia cel** — dostępne, ale cel oszczędnościowy „X" przesuwa się o około N dni.
- **Poczekaj do wypłaty** — dostępne po nadejściu następnego oczekiwanego przychodu (sugerowana data jest wyświetlana).

## Lista życzeń z czasem oczekiwania

Chcesz coś kupić, ale nie masz pewności? Dodaj to do **Listy życzeń** i daj sobie czas przed zakupem. Otworzysz ją na karcie **Analityka**, w rzędzie narzędzi obok Symulatora scenariuszy.

1. Stuknij **Dodaj życzenie**, wpisz, czego chcesz, cenę i walutę.
2. Wybierz czas oczekiwania: **24 godziny**, **7 dni**, **30 dni** albo **Własny** (1–365 dni), a potem stuknij **Zacznij czekać**.
3. W trakcie oczekiwania pozycja pokazuje, ile czasu zostało, oraz neutralną uwagę z mechanizmu Bezpiecznych wydatków — na przykład „Mieści się w dzisiejszej bezpiecznej kwocie” albo „Więcej niż zostało w tym miesiącu”. Uwaga tylko informuje; decyzja należy do Ciebie.
4. Gdy czas minie, dostaniesz powiadomienie, a pozycja trafi do sekcji **Do decyzji**. Stuknij **Kup**, aby otworzyć zwykły formularz wydatku z wypełnionymi polami (nic nie zostanie zapisane, dopóki go nie zapiszesz), albo **Zrezygnuj**, jeśli już tego nie chcesz.

**Zaoszczędzone dzięki czekaniu** sumuje ceny rzeczy, z których zrezygnowano, osobno dla każdej waluty. To szacunek — być może i tak byś ich nie kupił — a nie pieniądze, które gdzieś faktycznie przeniesiono. **Usuń** kasuje życzenie bez liczenia go.

Lista życzeń jest osobista: na wspólnym koncie inni członkowie nie widzą Twoich życzeń. Obserwatorzy nie mogą dodawać ani zmieniać życzeń.

## Automatyczne przechwytywanie Android

Na Androidzie aplikacja może automatycznie tworzyć wydatek z powiadomień push Twojego banku — dzięki temu nie przegapisz żadnej transakcji, nawet gdy nie jesteś w aplikacji.

### Jak włączyć

1. Przejdź do **Ustawienia → Importuj transakcje → Automatyczne przechwytywanie (Android)**.
2. Przeczytaj notatkę o prywatności i kliknij **Włącz**.
3. Aplikacja otwiera systemowe ustawienia dostępu do powiadomień. Znajdź **AI Budget Assistant** na liście i włącz go.
4. Wróć do aplikacji — status pokazuje **Uprawnienie przyznane**.

### Prywatność

Tekst powiadomień jest przetwarzany **wyłącznie na Twoim urządzeniu**. Nazwa sprzedawcy, kwota i waluta są wyodrębniane lokalnie; tylko wynikowy wydatek jest synchronizowany z serwerem — surowy tekst powiadomienia nigdy nie jest nigdzie wysyłany.

### Obsługiwane banki (Europa)

Automatyczne przechwytywanie działa z powiadomieniami z dużych banków detalicznych w całej Europie. Obsługiwane kraje: Polska (PKO BP, mBank, Pekao, ING, Millennium, Santander, Alior, BNP Paribas, Credit Agricole, Nest Bank), Niemcy/Austria (Deutsche Bank, Commerzbank, DKB, ING-DiBa, Sparkasse, George/Erste), Francja (BNP Paribas, Crédit Agricole, Boursorama, Société Générale), Hiszpania (BBVA, Santander, CaixaBank, Bankinter), Holandia (ING, Rabobank, ABN AMRO, bunq), Ukraina (PrivatBank, monobank, Oschadbank) oraz Rosja (Sberbank, Tinkoff, Alfa-Bank). Obsługiwane są również neobanki Revolut i N26. Pełna lista obsługiwanych aplikacji jest wyświetlana na ekranie automatycznego przechwytywania.

**Uwaga dotycząca kategorii:** Dla banków spoza Polski kategoria może nie zostać zaproponowana automatycznie. Wydatek zostanie zapisany bez kategorii i można ją poprawić ręcznie — aplikacja uczy się na podstawie poprawek.

### Deduplikacja i uzgadnianie między źródłami

Jeśli powiadomienie zostanie dostarczone więcej niż raz, lub jeśli zaimportujesz tę samą transakcję z pliku CSV banku, aplikacja automatycznie usuwa duplikaty. Każde przechwycone powiadomienie otrzymuje unikalny odcisk palca; duplikaty są cicho odrzucane.

Aplikacja uzgadnia też przechwycone powiadomienia z wydatkami dodanymi innymi ścieżkami:

- **Ta sama waluta:** jeśli później zarejestrujesz tę samą płatność ręcznie lub przez bota, aplikacja automatycznie zachowuje bogatszy rekord i usuwa szkic z powiadomienia. Żadna akcja nie jest wymagana.
- **Skan paragonu:** jeśli zeskanujesz paragon za płatność, którą aplikacja już przechwyciła z powiadomienia banku (ta sama kwota, w ciągu doby), w kanale alertów pojawi się sugestia scalenia — nawet gdy bank i paragon nazywają sklep inaczej („ZABKA Z5712” i „Żabka”). Kliknij ją, aby scalić: pozycje i zdjęcie paragonu trafią do zachowanego rekordu.
- **Powiadomienie po paragonie:** jeśli powiadomienie z banku przyjdzie już po zapisaniu zakupu, a sklep, kwota i waluta są takie same (w ciągu doby), aplikacja sama dołączy je do Twojego wpisu. Drugi prawdziwy zakup na tę samą kwotę zostanie. Jeśli sklep nazywa się inaczej, pojawi się sugestia scalenia.
- **Inna waluta:** czasem ta sama płatność pojawia się w dwóch walutach — na przykład karta obciążona w euro, a powiadomienie bankowe pokazuje kwotę w złotych. Aplikacja nie może automatycznie scalić takich rekordów (kwoty się różnią), więc wyświetla sugestię w kanale alertów. Kliknij alert, aby otworzyć ekran scalania, wybierz, który rekord zachować, i potwierdź. Możesz też scalić bezpośrednio z podglądu importu, jeśli widzisz oznaczenie „Może już istnieć w innej walucie" przy danym wierszu.

### Sprawdzanie przechwytywań

Aplikacja informuje o każdej zapisanej płatności. Gdy jest otwarta, na dole pojawia się komunikat **Płatność zapisana**; gdy działa w tle, przychodzi ciche powiadomienie (jeśli powiadomienia aplikacji są dozwolone, w przeciwnym razie komunikat poczeka do jej otwarcia). Dotknij go, aby otworzyć wydatek i sprawdzić lub poprawić kwotę, sprzedawcę i kategorię.

### Tylko Android

Automatyczne przechwytywanie to funkcja Androida. Na iOS i w przeglądarce ta sekcja nie pojawia się. Alternatywą dla iOS jest skanowanie zdjęcia paragonu przez istniejącą funkcję przechwytywania paragonów.
