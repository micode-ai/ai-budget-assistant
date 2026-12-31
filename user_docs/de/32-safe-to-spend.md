# Vorausplanung — Sicher ausgeben, Leistbarkeit & Auto-Erfassung

> Drei Tools, die zusammenarbeiten, damit du sicher ausgeben kannst: eine tägliche Budgetzahl, eine „Kann ich mir das leisten?"-Chatfrage und automatische Ausgabenerfassung aus Bank-Benachrichtigungen (nur Android).

## Sicher ausgeben heute

Der Startbildschirm-Hero zeigt eine Zahl **Sicher ausgeben** — den Betrag, den du heute ausgeben kannst und dabei alle bekannten Verpflichtungen bis Monatsende noch abdeckst.

### Was einberechnet wird

Die Zahl wird berechnet aus:
- **Kontostand** — deine aktuellen Guthaben über alle Währungen, umgerechnet in deine Anzeigewährung.
- **Bevorstehende Abonnements** — aktive Abonnements, die vor Monatsende verlängert werden (aus dem Abonnement-Manager).
- **Bevorstehende wiederkehrende Ausgaben** — Ausgaben im Wochen-, Monats- oder Jahresrhythmus, die vor Monatsende fällig sind.
- **Sparziel-Beiträge** — der tägliche Betrag, der nötig ist, um deine Sparziele im Plan zu halten.
- **Erwartetes Einkommen** — wenn die App ein regelmäßiges monatliches Einkommen erkennt (gleicher Betrag, ~30-Tage-Abstand, mindestens zweimal in den letzten 90 Tagen), wird es als erwartetes Einkommen hinzugefügt und der nächste Zahltag als Horizont verwendet.

Hat dein Konto einen **Finanzmonat** (zum Beispiel ab dem Zahltag, dem 10.), bedeutet „Monatsende“ das Ende dieses Zeitraums — den 9. — und nicht das Ende des Kalendermonats.

Hast du deinen Kontostand nie festgelegt (kein Startsaldo und keine Korrektur), kennt die Geldbörse nur das Erfasste, gezählt ab null. Sicher ausgeben und die Prognose **Die nächsten 30 Tage** weisen dann darauf hin und bieten **Saldo festlegen** an — trage ein, was du tatsächlich hast, und beide Zahlen gehen von echtem Geld aus. Auf dem Startbildschirm steht direkt unter dem Betrag **Ab null · Saldo nicht festgelegt**, damit du es siehst, ohne die Aufschlüsselung zu öffnen.

### Formel

```
Sicher ausgeben = (Kontostand + Erwartetes Einkommen − Verpflichtungen) ÷ Verbleibende Tage
```

Das Ergebnis wird auf null begrenzt — du siehst nie eine negative Zahl. Wenn die Verpflichtungen den Kontostand übersteigen, zeigt die Zahl 0 mit einem erklärenden Hinweis.

### Aufschlüsselung

Tippe auf die Zahl, um ein Aufschlüsselungsblatt zu öffnen, das jede Komponente zeigt: Kontostand, erwartetes Einkommen, bevorstehende Abonnements, wiederkehrende Ausgaben und Sparziel-Beiträge. Alle Beträge sind in deiner Anzeigewährung; ein Hinweis erscheint, wenn eine Umrechnung einen Näherungskurs verwendet hat.

### Widget

„Sicher ausgeben" ist als Startbildschirm-Widget verfügbar. Du kannst es in **Einstellungen → Widgets** ein- oder ausblenden.

## Kann ich mir das leisten? (Leistbarkeits-Assistent)

Stelle im KI-Chat Fragen wie „Kann ich mir einen Flug für 200 € leisten?" oder „Kann ich einen neuen Laptop für 3500 zł kaufen?". Der Chat verwendet dieselbe Engine wie „Sicher ausgeben" und gibt ein eindeutiges Ja oder Nein zurück — die KI erläutert nur das Ergebnis, sie rät nie.

Mögliche Antworten:
- **Ja** — der Betrag liegt im heutigen sicheren Budget.
- **Ja, aber knapp** — es passt in dein verfügbares Guthaben, verbraucht aber den Großteil davon.
- **Nein** — es übersteigt dein verfügbares Guthaben.
- **Ja, aber verzögert ein Ziel** — leistbar, aber dein Sparziel „X" verschiebt sich um ca. N Tage.
- **Warte bis zum Zahltag** — leistbar nach dem nächsten erwarteten Einkommenseingang (das vorgeschlagene Datum wird angezeigt).

## Wunschliste mit Wartezeit

Du willst etwas, bist dir aber nicht sicher? Setz es auf die **Wunschliste** und gib dir Zeit vor dem Kauf. Du öffnest sie im Tab **Analysen**, in der Reihe der Werkzeuge neben dem Szenario-Simulator.

1. Tippe auf **Wunsch hinzufügen** und gib ein, was du willst, den Preis und die Währung.
2. Wähle eine Wartezeit: **24 Stunden**, **7 Tage**, **30 Tage** oder **Eigene** (1–365 Tage), dann tippe auf **Wartezeit starten**.
3. Während der Wartezeit zeigt der Eintrag die verbleibende Zeit und einen neutralen Hinweis aus der Sicher-ausgeben-Berechnung — zum Beispiel „Passt in den heute sicher verfügbaren Betrag“ oder „Mehr, als für diesen Monat übrig ist“. Der Hinweis informiert nur; die Entscheidung bleibt bei dir.
4. Ist die Wartezeit vorbei, bekommst du eine Benachrichtigung und der Eintrag wandert zu **Bereit zur Entscheidung**. Tippe auf **Kaufen**, um das übliche Ausgabenformular vorausgefüllt zu öffnen (gespeichert wird erst, wenn du es speicherst), oder auf **Streichen**, wenn du es nicht mehr willst.

**Durch Warten gespart** addiert die Preise der gestrichenen Dinge, getrennt nach Währung. Das ist eine Schätzung — vielleicht hättest du sie ohnehin nicht gekauft — und kein Geld, das tatsächlich irgendwohin bewegt wurde. **Löschen** entfernt einen Wunsch, ohne ihn zu zählen.

Die Wunschliste ist persönlich: In einem gemeinsamen Konto sehen die anderen Mitglieder deine Wünsche nicht. Betrachter können keine Wünsche hinzufügen oder ändern.

## Android-Auto-Erfassung

Auf Android kann die App automatisch eine Ausgabe aus den Push-Benachrichtigungen deiner Bank erstellen — damit du keine Transaktion verpasst, auch wenn du gerade nicht in der App bist.

### So aktivierst du es

1. Gehe zu **Einstellungen → Transaktionen importieren → Auto-Erfassung (Android)**.
2. Lies den Datenschutzhinweis und tippe auf **Aktivieren**.
3. Die App öffnet die Systemeinstellungen für den Benachrichtigungszugriff. Suche **AI Budget Assistant** in der Liste und aktiviere es.
4. Kehre zur App zurück — der Status zeigt **Berechtigung erteilt**.

### Datenschutz

Der Benachrichtigungstext wird **ausschließlich auf deinem Gerät** verarbeitet. Händlername, Betrag und Währung werden lokal extrahiert; nur die resultierende Ausgabe wird mit dem Server synchronisiert — der rohe Benachrichtigungstext wird nirgends gesendet.

### Unterstützte Banken (Europa)

Die Auto-Erfassung funktioniert mit Benachrichtigungen von großen Privatkundenbanken in ganz Europa. Unterstützte Länder: Polen (PKO BP, mBank, Pekao, ING, Millennium, Santander, Alior, BNP Paribas, Crédit Agricole, Nest Bank), Deutschland/Österreich (Deutsche Bank, Commerzbank, DKB, ING-DiBa, Sparkasse, George/Erste), Frankreich (BNP Paribas, Crédit Agricole, Boursorama, Société Générale), Spanien (BBVA, Santander, CaixaBank, Bankinter), Niederlande (ING, Rabobank, ABN AMRO, bunq), Ukraine (PrivatBank, monobank, Oschadbank) und Russland (Sberbank, Tinkoff, Alfa-Bank). Die grenzüberschreitenden Neobanken Revolut und N26 werden ebenfalls unterstützt. Die vollständige Liste der unterstützten Apps wird auf dem Auto-Erfassungs-Bildschirm angezeigt.

**Hinweis zu Händlerkategorien:** Für Banken außerhalb Polens wird möglicherweise keine Kategorie automatisch vorgeschlagen. Der Ausgabe wird ohne Kategorie erfasst und kann manuell korrigiert werden — die App lernt aus Ihren Korrekturen.

### Deduplizierung und quellenübergreifender Abgleich

Wenn eine Benachrichtigung mehrfach zugestellt wird oder du dieselbe Transaktion auch per CSV importierst, dedupliziert die App automatisch. Jede erfasste Benachrichtigung erhält einen eindeutigen Fingerabdruck; Duplikate werden still verworfen.

Die App gleicht erfasste Benachrichtigungen auch mit Ausgaben ab, die auf anderem Wege hinzugefügt wurden:

- **Gleiche Währung:** Wenn du dieselbe Zahlung später manuell oder über einen Bot einträgst, behält die App automatisch den detaillierteren Eintrag und entfernt den Benachrichtigungs-Stub. Es ist keine Aktion erforderlich.
- **Belegscan:** Scannst du den Beleg zu einer Zahlung, die die App bereits aus einer Bankbenachrichtigung erfasst hat (gleicher Betrag, innerhalb eines Tages), erscheint im Benachrichtigungs-Feed ein Vorschlag zum Zusammenführen – auch wenn Bank und Beleg das Geschäft unterschiedlich benennen („ZABKA Z5712“ vs. „Żabka“). Tippe darauf, um zusammenzuführen: Positionen und Foto des Belegs wandern in den behaltenen Eintrag.
- **Benachrichtigung nach dem Beleg:** Kommt die Bankbenachrichtigung erst, nachdem du den Kauf gespeichert hast, und stimmen Geschäft, Betrag und Währung überein (innerhalb eines Tages), führt die App sie selbst mit deinem Eintrag zusammen. Ein zweiter echter Kauf über denselben Betrag bleibt erhalten. Heißt das Geschäft anders, erscheint stattdessen ein Vorschlag zum Zusammenführen.
- **Unterschiedliche Währung:** Manchmal erscheint dieselbe Zahlung in zwei Währungen – z. B. eine Kartenzahlung in Euro, während die Bankbenachrichtigung den Betrag in Złoty anzeigt. Da sich die Beträge unterscheiden, kann die App diese nicht automatisch zusammenführen. Sie zeigt stattdessen einen Vorschlag im Benachrichtigungs-Feed an. Tippe auf den Hinweis, um den Zusammenführungsbildschirm zu öffnen, wähle den zu behaltenden Eintrag und bestätige. Du kannst auch direkt in der Importvorschau zusammenführen, wenn eine Zeile mit „Möglicherweise bereits in anderer Währung vorhanden" markiert ist.

### Erfassungen prüfen

Die App meldet dir jede Zahlung, die sie erfasst. Ist sie geöffnet, erscheint unten der Hinweis **Zahlung erfasst**; läuft sie im Hintergrund, kommt eine lautlose Benachrichtigung (wenn Benachrichtigungen für die App erlaubt sind, sonst wartet der Hinweis bis zum nächsten Öffnen). Tippe darauf, um die Ausgabe zu öffnen und Betrag, Händler und Kategorie zu prüfen oder zu korrigieren.

### Nur Android

Die Auto-Erfassung ist eine Android-Funktion. Auf iOS und im Web erscheint dieser Bereich nicht. Eine Alternative für iOS ist das Scannen eines Belegfotos über die bestehende Belegerfassung.
