---
title: "Jak połączyć budżet z Claude lub ChatGPT przez MCP"
meta_description: "Dodaj AI Budżet jako własny konektor MCP i pytaj asystenta AI o prawdziwe wydatki. Kroki, przykładowe pytania, co widzi asystent i jak go rozłączyć."
target_keyword: "asystent AI budżet domowy MCP"
slug: "polacz-budzet-z-asystentem-ai-mcp"
pair: "ai-assistant-mcp"
lang: "pl"
date: "2026-12-02"
---

# Jak połączyć budżet z Claude lub ChatGPT przez MCP

**Możesz dodać AI Budżet do swojego asystenta AI jako własny konektor i pytać go na przykład „ile wydałem na zakupy spożywcze w zeszłym miesiącu?” — odpowiedź policzy się z Twoich prawdziwych wydatków.** Domyślnie asystent może tylko czytać, a to Ty wybierasz, które konta widzi. Zmiany wprowadzi dopiero wtedy, gdy wyraźnie na to zezwolisz. Konfiguracja zajmuje około dwóch minut. (Stan na grudzień 2026.)

## Czym jest MCP, w dwóch zdaniach

MCP (Model Context Protocol) to otwarty standard, dzięki któremu asystent AI może korzystać z narzędzi innej usługi, zamiast zgadywać na podstawie tego, czego się nauczył. AI Budżet udostępnia taki konektor, więc asystent obsługujący własne konektory MCP może sprawdzić Twoje wydatki, przychody i budżety, gdy o to zapytasz.

Najważniejsze informacje w skrócie są na [stronie konektora MCP](/mcp/). Adres konektora:

```
https://api.ai-budget.pl/mcp
```

## Zanim zaczniesz

- Potrzebujesz konta w AI Budżet z choć jednym wydatkiem. Możesz je założyć w przeglądarce na [ai-budget.pl](https://ai-budget.pl) albo zainstalować aplikację na Androida z [Google Play](https://play.google.com/store/apps/details?id=com.budget.assistant).
- Potrzebujesz asystenta, który obsługuje własne konektory MCP. Claude je obsługuje. Inne asystenty, w tym ChatGPT, udostępniają własne konektory w wybranych planach i trybach, więc sprawdź, co pozwala Twój plan. W planie zespołowym konektor może musieć dodać administrator.
- Musisz być **właścicielem lub edytorem** konta, które chcesz udostępnić. Konta, które możesz tylko przeglądać, nie da się połączyć.

## Jak połączyć krok po kroku

### W Claude

1. Otwórz **Ustawienia → Konektory → Dodaj własny konektor**.
2. Wklej adres `https://api.ai-budget.pl/mcp` i potwierdź.
3. Claude otworzy w przeglądarce stronę AI Budżet. Zaloguj się jak zwykle.
4. Na stronie zobaczysz nazwę asystenta i dopisek, że został **zarejestrowany automatycznie przez asystenta AI**. To uczciwa informacja: AI Budżet nie sprawdzał tego asystenta, więc łącz tylko takiego, którego sam uruchomiłeś.
5. Zaznacz konta, z których asystent może korzystać, i dotknij **Zezwól**. Przycisk jest nieaktywny, dopóki nie zaznaczysz co najmniej jednego konta. Przełącznik **Zezwól na zmiany** zostaw wyłączony, jeśli asystent ma tylko czytać.
6. Wróć do rozmowy i zadaj pytanie.

### W innych asystentach

Schemat jest wszędzie ten sam: znajdź miejsce, w którym asystent pozwala dodać własny konektor MCP, wklej ten sam adres, a potem zaloguj się i zatwierdź na stronie AI Budżet. Nazwy menu różnią się między produktami, więc pierwszy krok sprawdź w instrukcji swojego asystenta.

## O co możesz pytać

Asystent sam wybiera odpowiednie narzędzie. Pytania, które działają dobrze:

- „Ile wydałem na zakupy spożywcze w zeszłym miesiącu?”
- „Pokaż pięć największych wydatków z listopada.”
- „Która kategoria urosła najbardziej między październikiem a listopadem?”
- „Wypisz wszystko, co zapłaciłem w danym sklepie w tym kwartale.”
- „Czy mieszczę się w miesięcznym budżecie?”
- „Ile wyszło przychodów minus wydatków w każdym z ostatnich sześciu miesięcy?”
- „Znajdź wydatki powyżej 200 zł w wybranej kategorii.”
- „Gdzie masło było najtańsze?”
- „Kto jest mi jeszcze winien pieniądze?”

Skoro asystent czyta prawdziwe wpisy, może je łączyć w sposób, na który nie pozwala sztywny raport: porównać okresy, wypatrzyć powtarzające się opłaty albo przygotować krótkie podsumowanie do notatki. Szerzej o tym, jak AI pomaga w finansach, piszemy w artykule [AI w zarządzaniu finansami](/blog/pl/ai-w-zarzadzaniu-finansami/).

## Co asystent może czytać

Prostym językiem, asystent może:

- wyświetlić połączone konta;
- wyświetlić wydatki, z filtrami po zakresie dat, kategorii, tekście w opisie lub notatkach i kwocie;
- otworzyć pojedynczy wydatek razem z pozycjami;
- wyświetlić przychody i otworzyć pojedynczy przychód;
- wyszukać pozycje z paragonów i porównać ceny produktów w sklepach, w których kupujesz;
- wyświetlić Twoje kategorie, tagi i projekty;
- sprawdzić długi, listy zakupów i cele oszczędnościowe;
- wyświetlić budżety i otworzyć jeden z nich, z postępem bieżącego okresu;
- policzyć sumy wydatków za okres: ogółem, według kategorii albo według miesięcy.

Długie listy przychodzą w porcjach do 200 wierszy, a asystent pobiera kolejne, gdy ich potrzebuje. Sumy liczy AI Budżet, więc nie zależą od tego, czy asystent poprawnie dodał wiersze.

## Czego asystent nie może

- **Nie zmieni niczego bez Twojej zgody.** Dopóki przełącznik **Zezwól na zmiany** jest wyłączony, asystent ma tylko odczyt.
- **Nie zmieni budżetów.** Nawet po zezwoleniu może edytować tylko wydatki, przychody i listy zakupów.
- **Nie widzi zdjęć paragonów.** Zdjęcia i pliki PDF dołączone do wydatków nie są przez niego dostępne.
- **Nie widzi kont, których nie zaznaczyłeś.**
- **Nie dostaje Twojego hasła.** Logujesz się na stronie AI Budżet.
- **Nie czyta kont w pełni zaszyfrowanych.** Konta z pełnym szyfrowaniem (zaszyfrowane są też kwoty) w ogóle nie da się połączyć. Konto z szyfrowaniem tekstów połączyć można, ale opisy, notatki, sprzedawcy, nazwy pozycji i tagi pozostają ukryte. Jak poziomy szyfrowania działają w połączonych aplikacjach, opisuje [pomoc: połączone aplikacje](/help/pl/connected-apps/).

Na koncie wspólnym asystent widzi wpisy wszystkich osób, nie tylko Twoje. Każdy właściciel i edytor takiego konta widzi to połączenie w sekcji **Połączone aplikacje**.

## Jak pozwolić asystentowi na zmiany

Na stronie zatwierdzenia jest przełącznik **Zezwól na zmiany**, domyślnie wyłączony. Gdy go włączysz, asystent może też dodawać, zmieniać i usuwać wydatki i przychody oraz dodawać, odhaczać i usuwać pozycje list zakupów, na przykład „dodaj 23,50 w Lidlu na zakupy spożywcze”. Takie wpisy mają w aplikacji oznaczenie **Dodano przez** z nazwą asystenta. Konta z szyfrowaniem tekstu pozostają tylko do odczytu. Aby cofnąć zgodę, połącz asystenta ponownie z wyłączonym przełącznikiem.

## Prywatność i jak rozłączyć

Dane są odczytywane, gdy zadasz pytanie, i trafiają do wybranego asystenta, na zasadach jego własnej polityki prywatności. Udostępniaj tylko konta, o których chcesz z nim rozmawiać. Konto firmowe lepiej zostawić niezaznaczone.

Asystenta możesz odciąć w każdej chwili: w AI Budżet otwórz **Ustawienia → Połączone aplikacje** i dotknij **Rozłącz** przy nim. Dostęp kończy się natychmiast, a jego następne zapytanie zostanie odrzucone. Jeśli chcesz usunąć tylko jedno konto, użyj przy tym wierszu opcji **Usuń konto**. Za każdym razem, gdy aplikacja zostaje połączona, dostajesz też e-mail, więc nieoczekiwane połączenie nie umknie Twojej uwadze. Jeśli go nie rozpoznajesz, rozłącz je od razu.

## Ograniczenia

- Bez włączonego **Zezwól na zmiany** nie powiesz w rozmowie „dodaj to do budżetu”. Wydatki zapiszesz wtedy w aplikacji: [zdjęciem paragonu](/blog/pl/skanowanie-paragonow/), głosem lub ręcznie.
- Asystent połączony przed grudniem 2026 nie widzi długów, list zakupów ani celów. Usuń konektor i dodaj go jeszcze raz.
- Asystent odpowiada na podstawie tego, co jest w AI Budżet. Wydatek, którego nie zapisano, dla niego nie istnieje.
- Wyniki z bardzo długich list zależą od tego, jak asystent je przegląda. Gdy potrzebujesz dokładnej liczby, poproś o sumę według kategorii lub miesięcy, którą AI Budżet liczy sam.
- Obsługa własnych konektorów i dokładne menu zależą od producenta asystenta i mogą się zmieniać.
- W podsumowaniach kwoty w innych walutach są pokazywane w walucie konta, a gdy brakuje kursu, podsumowanie oznacza wynik jako przybliżony.

## Czy to kosztuje?

Nie znaleźliśmy osobnej opłaty AI Budżet za połączenie i konektor nie ma własnego płatnego progu. Koszt po stronie asystenta zależy od jego planu i od tego, czy ten plan pozwala na własne konektory.

## FAQ: połączenie AI Budżet z asystentem AI

**Czy asystent może zmienić lub usunąć moje wydatki?**
Domyślnie nie, ma tylko odczyt. Może to zrobić dopiero wtedy, gdy na stronie zatwierdzenia włączysz **Zezwól na zmiany**. Budżetów nie zmieni nigdy i nie pobierze zdjęć paragonów.

**Z którymi asystentami to działa?**
Z każdym, który obsługuje własne konektory MCP i pozwala wpisać adres serwera. Kroki powyżej dotyczą Claude. W przypadku ChatGPT i innych dostępność zależy od Twojego planu i od funkcji konektorów danego asystenta.

**Dlaczego strona zatwierdzenia mówi, że asystent zarejestrował się automatycznie?**
Asystenty rejestrują się same, gdy dodajesz konektor, więc AI Budżet nie sprawdza ich z góry. Strona mówi o tym celowo. Łącz tylko asystenta, którego sam uruchomiłeś, i przejrzyj listę kont, zanim dotkniesz **Zezwól**.

**Jak przestać udostępniać dane asystentowi?**
Wejdź w **Ustawienia → Połączone aplikacje** i dotknij **Rozłącz**. Asystent traci dostęp od razu. Później możesz go połączyć ponownie i od nowa wybrać konta.

**Czy to działa z moim zaszyfrowanym kontem?**
Kont z pełnym szyfrowaniem nie da się połączyć. Konta z szyfrowaniem tekstów można, ale asystent zobaczy tylko kwoty, daty i kategorie, bez opisów, notatek, sprzedawców i tagów.

**Czy potrzebuję płatnego planu?**
Po stronie AI Budżet nie znaleźliśmy wymogu płatnego planu. Sprawdź w planie swojego asystenta, czy obsługuje własne konektory.
