# Transaktionen aus deiner Bank importieren

> Importiere Transaktionen aus einem CSV-, XLSX- oder PDF-Kontoauszug. Unterstützt werden mBank, PKO BP, Erste Bank, Alior Bank, Revolut, Wise, monobank, PrivatBank, Nubank, OFX, deutsche Banken (Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank, N26) und jede andere Bank über den universellen Spalten-Mapper.

## Unterstützte Banken

- **mBank** — CSV-Export
- **PKO BP** — CSV-Export
- **Erste Bank** — PDF-Kontoauszug
- **Alior Bank** — PDF-Kontoauszug
- **Revolut** — Excel-Export (oder CSV)
- **Wise** — CSV-Export (mehrsprachig, FX-Konversionen werden automatisch erkannt)
- **Deutsche Banken** — CSV-Export von Sparkasse, Volksbank / Raiffeisenbank, DKB, ING Deutschland, comdirect, Commerzbank, N26. Die Banken stehen in der Liste, wenn die App auf Deutsch eingestellt ist; **Automatisch erkennen** erkennt die Dateien in jeder Sprache. Vorgemerkte (noch nicht gebuchte) Umsätze werden übersprungen, damit sie nach der Buchung nicht doppelt importiert werden
- **PrivatBank** — der XLSX-Kontoauszug aus Privat24. Die Bank steht in der Liste, wenn die App auf Ukrainisch oder Russisch eingestellt ist; **Automatisch erkennen** erkennt die Datei in jeder Sprache. Beträge werden in der Kartenwährung importiert; bei einem Kauf in einer anderen Währung steht der ursprüngliche Betrag in der Beschreibung. Eine alte .xls-Datei muss zuerst als XLSX gespeichert werden
- **monobank** — der CSV-Kontoauszug aus der monobank-App, mit ukrainischen oder englischen Spaltennamen. Die Bank steht in der Liste, wenn die App auf Ukrainisch oder Russisch eingestellt ist; **Automatisch erkennen** erkennt die Datei in jeder Sprache. Beträge werden in der Kartenwährung importiert; bei einem Kauf in einer anderen Währung steht der ursprüngliche Betrag in der Beschreibung. Kategorien werden anhand des Händlercodes (MCC) vorgeschlagen. Geld, das in ein Sparglas („Jar“) oder daraus bewegt wurde, wird **ohne Häkchen** angezeigt. Die Spalten für Cashback und Gebühren erzeugen keine eigenen Transaktionen
- **Nubank** — CSV-Export des Kontoauszugs oder der Kreditkartenabrechnung (beide Formate). Raten bleiben in der Beschreibung sichtbar („Parcela 2/10“)
- **OFX** — die OFX-Datei von Itaú, Inter, Bradesco, Nubank und vielen anderen Banken, für Konten und Karten. Die Bezahlung der Kartenabrechnung im Kontoauszug sowie Geld, das ins Sparen oder zurück bewegt wird, werden **ohne Häkchen** angezeigt, damit dieselbe Ausgabe nicht doppelt zählt. Setze das Häkchen bei der Abrechnungszahlung, wenn du die Kartenabrechnung selbst nicht importierst. Die brasilianischen Einträge stehen in der Liste, wenn die App auf Portugiesisch (Brasilien) eingestellt ist; **Automatisch erkennen** erkennt die Dateien in jeder Sprache
- **Andere** — beliebige Bank, über den universellen Spalten-Mapper (CSV)
- **Tabellen** — XLSX-Kontoauszüge funktionieren ebenfalls; die App liest das erste Blatt

## So importierst du

1. Gehe zu **Einstellungen → Transaktionen importieren**
2. Wähle deine Bank aus der Liste (oder **Andere (CSV)**, wenn sie nicht aufgeführt ist)
3. Wähle die aus deiner Bank exportierte Datei
4. Die App zeigt eine Vorschau — jede Zeile ist als Ausgabe, Einnahme oder Währungstausch markiert
5. Deaktiviere unerwünschte Zeilen und tippe **Importieren**

Die App überspringt Zeilen, die bereits im Konto vorhanden sind, durch Abgleich von Datum, Betrag und Währung.

**Direkt aus deiner Banking-App (Android):** Exportiere den Auszug, tippe auf **Teilen** und wähle **AI Budget** — die Vorschau öffnet sich sofort, ohne die Datei vorher zu speichern. CSV-, XLSX- und OFX-Dateien bis 5 MB, ein Auszug auf einmal. Wähle nach dem Teilen einer PDF **Kontoauszug**. Nichts wird importiert, bevor du die Vorschau bestätigst.

## In welches Konto eine Buchung kommt

Wenn du mehrere Konten führst, schlägt die Vorschau für jede Zeile das passende vor: Ein Geschäft, dessen letzte Einkäufe du in **Haus** erfasst hast, wird für **Haus** vorgeschlagen, mit der dort üblichen Kategorie. Ein Geschäft, das du in mehreren Konten nutzt, oder ein neues bleibt im aktuellen Konto.

Tippe in einer Zeile auf Konto und Kategorie, um sie zu ändern, für diese Zeile oder für alle Zeilen desselben Empfängers. Die Karte über der Liste zeigt, wie viele Buchungen in welches Konto gehen; **Alles in … lassen** holt alles ins aktuelle Konto zurück. Buchungen in einem gemeinsamen Konto sehen auch die anderen Mitglieder, prüfe die Karte also vor dem Import.

Angeboten werden nur Konten, in denen du Buchungen anlegen darfst; Reisen, Investmentkonten und andere verschlüsselte Konten nicht. Was ein Konto schon enthält, wird dort nicht noch einmal importiert. Machst du den Import rückgängig, verschwinden die Buchungen aus allen betroffenen Konten.

## Vom Auszug bestätigte Einträge

Wenn du Ausgaben von Hand erfasst, zeigt die Vorschau, wie viele davon dieser Auszug bestätigt. Ist **Diese und die importierten Zeilen als geprüft markieren** aktiv (Standard), hakt der Import diese Einträge und die neuen ab, auch wenn es nichts Neues hinzuzufügen gibt. Bareinträge werden nie abgehakt. Schalte die Option aus, um nichts abzuhaken.

Nach dem Import öffnet **Ungeprüfte anzeigen** deine Transaktionen im Zeitraum des Auszugs, nur mit nicht abgehakten Ausgaben ohne Bargeld: was die Bank nicht zeigt, doppelte Einträge oder falsche Beträge. Wird ein Import rückgängig gemacht, verschwinden die importierten Zeilen, die Haken an deinen eigenen Einträgen bleiben.

## Wo du den Export in deiner Bank findest

- **Revolut**: Revolut-App → Start → Konten → Währung wählen → Mehr (...) → Kontoauszug → Zeitraum und Dokumenttyp **Excel** wählen → Generieren
- **Wise**: wise.com → Transactions → Statements and Reports → Datumsbereich wählen → CSV → Währung/Saldo wählen → Herunterladen

> **Wise-Tipp:** Wise erstellt eine CSV pro Währungsguthaben. Importiere jede Währung separat. Bis zu 469 Tage pro Export.

## Wise — Währungsumrechnungen und Gebühren

Bei einer Währungsumrechnung in Wise (z.B. 100 USD → EUR) entstehen zwei Zeilen. Die App erkennt diese Paare automatisch und erstellt einen einzelnen **Währungstausch**-Eintrag (Wallet → Tausche).

Wise-Gebühren aus der Spalte `Total fees` werden automatisch in den Ausgabenbetrag eingerechnet.

## Was importiert wird

Jede Zeile wird zu einer Ausgabe, Einnahme oder Währungsumrechnung. Kategorien werden automatisch für bekannte Händler vorgeschlagen. Jede Zeile erhält eine eindeutige ID — ein erneuter Import derselben Datei ist sicher.

**Übersichtlichere Händlernamen.** Bekannte Ladenketten werden automatisch erkannt, sodass ein Kontoauszugseintrag wie `BIEDRONKA 1234 WARSZAWA` einfach als **Biedronka** gespeichert wird. Dadurch erscheint ein Geschäft in deiner Analyse als ein einziger Händler, statt als dutzende separate Einträge.

## „Andere" — universeller Mapper

Wenn deine Bank nicht in der Liste ist, wähle **Andere (CSV)**. Die App zeigt eine Dateivorschau und fragt, welche Spalte Datum, Betrag und Beschreibung enthält. Speichere diese Zuordnung für den nächsten Import.

## Wenn nichts deinen Kontoauszug erkennt

Wenn keine der oben genannten Banken passt und die Datei kein einfaches Spaltenlayout hat, das die App selbst erraten kann, kann sie ein KI-Modell bitten, die Spalten für dich herauszufinden — welche das Datum ist, welche der Betrag, und so weiter.

**Bevor irgendetwas gesendet wird, wirst du einmal gefragt.** Beim ersten Mal für ein Konto siehst du einen Bildschirm, der erklärt, was dein Gerät verlässt: bei einer CSV- oder Tabellendatei nur die Kopfzeile plus bis zu 10 Beispielzeilen — nie die ganze Datei. Bei einem PDF-Kontoauszug sind es die ersten 20 Textzeilen. Du entscheidest einmal pro Konto; danach merkt sich die App deine Wahl.

- **Annehmen**, und die Datei wird mit den vom Modell ermittelten Spalten neu gelesen.
- **Ablehnen**, und du gelangst direkt zum oben beschriebenen manuellen Mapper. Das Ablehnen geschieht, bevor überhaupt etwas analysiert wurde — es gibt also noch nichts zum Vorausfüllen, du ordnest die Spalten genauso zu wie bei jeder anderen nicht unterstützten Bank.

**Das Ergebnis wird gezeigt, nicht einfach angenommen.** Wenn die KI-Zuordnung gelingt, zeigt die Vorschau eine Reihe von Chips über deinen Transaktionen — etwa `Datum → Data operacji`, `Betrag → Kwota` — zusammen mit ihrer Vermutung, um welche Bank es sich handelt. Das ist eine gute Vermutung, keine Gewissheit: Tippe jederzeit auf die Zeile, um den Mapper zu öffnen und eine falsch erkannte Spalte zu korrigieren.

**Ein paar Dinge werden zur Prüfung markiert, nicht einfach angenommen:**
- Wenn die Datei überhaupt keine Währungsspalte hat, wird jede Zeile in deiner eigenen Kontowährung gelesen, und ein Hinweis sagt dir das — tippe darauf, um die Währung vor dem Import zu ändern; die Änderung gilt für die ganze Datei.
- Zahlen aus einem PDF zu lesen ist schwerer zu überprüfen als bei einer CSV, daher versucht die App zu bestätigen, dass die gefundenen Beträge mit dem Endsaldo des Kontoauszugs übereinstimmen. Wenn das nicht bestätigt werden kann, siehst du einen Hinweis, die Liste zu überprüfen. Das ist kein Fehler — es ist einfach der normale Fall, wenn ein Kontoauszug keinen laufenden Saldo zum Abgleich aufdruckt, oder wenn der Abgleich nicht passt.

**PDF-Kontoauszüge benötigen ein Pro-Abo.** Ein PDF mit KI zu lesen braucht mehr Rechenleistung als eine CSV, daher ist es eine Pro-Funktion — ein kostenloses Konto sieht dort einen Upgrade-Bildschirm statt einer Fehlermeldung.

Bereits oben aufgeführte Banken (mBank, PKO BP, Erste, Alior, Revolut, Wise) sind davon nicht betroffen — sie werden genau so importiert wie weiter oben auf dieser Seite beschrieben.

## Passwortgeschützte PDFs

Wenn deine Bank oder dein Anbieter PDF-Dateien sperrt, fragt die App beim Öffnen nach dem Passwort. Das funktioniert hier bei Kontoauszügen, beim Scannen von Belegen und Rechnungen und bei Dateien, die aus einer anderen App geteilt werden. Das Passwort wird nur zum Öffnen dieser Datei an unseren Server gesendet: Es wird nicht gespeichert und nicht an den KI-Dienst weitergegeben. Ein bei der Ausgabe gespeicherter Beleg bleibt die gesperrte Originaldatei, beim Ansehen außerhalb der App wird das Passwort also erneut verlangt. Die Chatbots und die E-Mail-Weiterleitung können nicht nach einem Passwort fragen — entferne zuerst den Schutz oder lade die Datei in der App hoch.

## Überweisungen zwischen deinen eigenen Konten

Wenn du Geld von einem deiner Konten auf ein anderes überweist (z. B. vom Girokonto aufs Sparkonto) und beide Kontoauszüge importierst, würde dasselbe Geld sonst doppelt auftauchen — als Ausgabe im einen Konto und als Einnahme im anderen.

Beim Import des zweiten Auszugs zeigt die Vorschau den Abschnitt **„Sieht nach Überweisungen zwischen deinen Konten aus“**. Jede Karte zeigt den Betrag, die Zeile aus diesem Auszug und die passende Buchung, die schon in dein anderes Konto importiert wurde, sowie wie sicher der Treffer ist.

- Karten mit **Sichere Übereinstimmung** (gleicher Tag oder ein Text wie „Umbuchung“) sind standardmäßig übernommen; Karten mit **Mögliche Übereinstimmung** warten auf dich.
- Tippe auf **Übernehmen**, um das Paar als eine Überweisung zu speichern, oder auf **Ignorieren**, um die Zeile wie gewohnt zu importieren.
- Übernommene Zeilen sind in der Liste mit **Wird als Überweisung gespeichert** markiert und zählen nicht als Ausgaben oder Einnahmen.

Nach dem Import erscheint die Überweisung unter **Wallet → Überweisungen**, und die passende Buchung im anderen Konto wird durch sie ersetzt. Abgeglichen werden nur Beträge in derselben Währung. **Rückgängig** für diesen Import stellt alles wieder her.

## Importverlauf & Rückgängig

Der Bereich **Vergangene Importe** zeigt die letzten 20 Importe. Tippe auf den **Rückgängig-Pfeil** (↩) rechts, um einen Import zu widerrufen. Alle Transaktionen aus diesem Import werden entfernt.

- Rückgängig ist **30 Tage** nach dem Import möglich.

## Deine Bank nicht dabei?

Unten bei **Einstellungen → Transaktionen importieren** gibt es eine **„Bank nicht gefunden?"**-Karte. Tippe darauf, gib den Banknamen ein und füge einen Musterauszug bei.

## Wechseln Sie von einer anderen App?

Unter **Einstellungen → Transaktionen importieren** gibt es eine eigene Karte **„Wechseln Sie von einer anderen App?"** mit Monefy, Wallet by BudgetBakers und Money Manager / 1Money.

Exportieren Sie Ihren Verlauf aus der alten App, wählen Sie hier die passende Zeile, und Ihre Transaktionen kommen mit — **samt Ihren Kategorien**. Eine Kategorie, die es dort gab und hier noch nicht gibt, wird für Sie angelegt, damit Ihr Verlauf geordnet ankommt statt als ein undifferenzierter Haufen.

Umbuchungen zwischen Ihren eigenen Konten in der alten App werden übersprungen: Sie sind keine Ausgaben, und ein Import würde sie doppelt zählen.

Ihre App fehlt in der Liste? Nutzen Sie **Automatisch erkennen** oben — unbekannte Exportformate werden automatisch analysiert und lassen sich meist trotzdem importieren.

---

*Siehe auch: [Ausgaben & Einnahmen](./03-expenses-and-income.md) | [Wallet & Tausch](./10-wallet-and-exchange.md) | [Einstellungen](./11-settings.md)*

## Der Bericht nach einem Import

Bringt ein Import einen echten Zeitraum mit (zehn Ausgaben oder mehr), öffnet die App statt einer einfachen „Fertig“-Meldung einen kurzen Bericht:

- **Durchschnittliche Ausgaben pro Monat** und der Zeitraum des Auszugs.
- **Wohin dein Geld ging** — deine wichtigsten Kategorien mit Beträgen und Anteilen.
- **Gefundene Abos** — gleich hohe Abbuchungen desselben Empfängers in regelmäßigem monatlichem oder wöchentlichem Abstand, die du noch nicht verfolgst.
- **Vorgeschlagene Monatsbudgets** — für deine größten Kategorien ohne Budget, aus deinen durchschnittlichen Monatsausgaben, aufgerundet.
- **Mögliche Doppelbuchungen** — gleicher Empfänger und Betrag im Abstand eines Tages. Oft sind es zwei echte Käufe, deshalb werden sie nur angezeigt, nie entfernt — ein kurzer Blick bei der Bank lohnt sich.
- **Wo du am meisten ausgibst** — deine größten Händler.

Alle Vorschläge sind schon angehakt. Tippe auf **Auswahl einrichten**, um die Budgets anzulegen und die Abos auf einmal zu verfolgen, entferne vorher die Haken bei allem, was du nicht willst, oder tippe auf **Nicht jetzt**. Erst dein Tippen legt etwas an. Beträge erscheinen in deiner Anzeigewährung.
