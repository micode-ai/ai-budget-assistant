# Referenzdaten

> Kategorien, Händler, Tags und Projekte sind die Grundbausteine der Ausgabenorganisation. Verwalte sie alle an einem Ort: **Einstellungen → Referenzdaten**.

## Übersicht

Alle vier Typen von Referenzdaten werden an einem zentralen Ort in den Einstellungen verwaltet. Die Oberfläche ist einheitlich: **Zeile antippen zum Bearbeiten**, **+** zum Hinzufügen, **Mülleimer** zum Löschen.

![Referenzdaten-Hub mit Kategorien, Händlern, Tags und Projekten](../img/reference-data.jpg)

> **Betrachter-Rolle**: Mitglieder mit Betrachter-Rolle können Referenzdaten ansehen, aber nicht hinzufügen, umbenennen oder löschen.

## Kategorien

Kategorien klassifizieren Ausgaben und Einnahmen. Jede hat einen Namen und eine Farbe.

- Tippe auf eine Kategorie zum Umbenennen oder Farbwechsel
- Kategorienamen müssen innerhalb eines Typs eindeutig sein. Eine Umbenennung auf einen bereits vergebenen Namen wird daher mit einer Erklärung abgelehnt
- Tippe **+** bei „Ausgabenkategorien" oder „Einnahmenkategorien" um eine neue zu erstellen
- Tippe auf den Mülleimer um eine Kategorie zu löschen
  - Löschen ist gesperrt, wenn die Kategorie von aktiven Ausgaben oder Budgets verwendet wird
  - Systemkategorien können nicht gelöscht werden
- Erscheint eine zugewiesene Kategorie nicht auf Ihren anderen Geräten, öffnen Sie die App einmal online — die Zuordnungen werden automatisch erneut gesendet
- Eine Kategorie, die noch von Ausgaben, Budgets oder Unterkategorien genutzt wird, lässt sich nicht löschen — ändern oder entfernen Sie diese zuerst

### Kategorien zusammenführen

Um zwei Kategorien zusammenzufassen, öffne eine Kategorie, tippe auf **In andere Kategorie zusammenführen** und wähle die Kategorie, die alles übernimmt. Transaktionen, Unterkategorien und Budgetlimits wandern dorthin (Limits im selben Budget werden addiert). Danach wird die zusammengeführte Kategorie gelöscht. Das kann nicht rückgängig gemacht werden und braucht eine Internetverbindung.

Wenn das Löschen einer Kategorie blockiert ist, weil sie noch verwendet wird, bietet die Meldung **In andere Kategorie zusammenführen** als Ausweg an. Zusammenführen können nur Eigentümer und Bearbeiter, und nur Kategorien desselben Typs (Ausgabe in Ausgabe, Einnahme in Einnahme). Standardkategorien können nicht aufgelöst werden, andere Kategorien lassen sich aber mit ihnen zusammenführen.

### Kategorien archivieren

Du nutzt eine Kategorie nicht mehr, willst aber den Verlauf behalten? Öffne sie und tippe auf **Archivieren**. Sie verschwindet aus der Auswahl beim Erfassen von Buchungen und Budgets, und die automatische Kategorisierung wählt sie nicht mehr. Ihre Unterkategorien werden mitarchiviert. Frühere Buchungen, Analysen, Budgets und Daueraufträge bleiben unverändert.

Archivierte Kategorien stehen unten auf dem Bildschirm; tippe auf **Wiederherstellen**, um eine zurückzuholen. Auch das Anlegen einer Kategorie mit demselben Namen stellt sie wieder her. Eine Händlerregel auf eine archivierte Kategorie pausiert, bis du die Kategorie wiederherstellst oder die Regel löschst. Zum Archivieren ist eine Internetverbindung nötig.

## Händler

Händler werden automatisch erstellt wenn du Ausgaben hinzufügst. Der Händler-Bildschirm hilft beim Bereinigen von Duplikaten.

- Tippe auf einen Händler zum Umbenennen
- Umbenennen führt alle Ausgaben mit dem alten Namen unter dem neuen zusammen
- Löschen entfernt den Händlernamen aus allen passenden Ausgaben

> Händler können nicht manuell erstellt werden.

### Kategorieregeln

Die App lernt aus deinen Korrekturen. Jedes Mal, wenn du die Kategorie einer Ausgabe mit Händlernamen änderst, wird automatisch eine **Kategorieregel** gespeichert. Sobald dieser Händler das nächste Mal auftaucht — beim Import eines Kontoauszugs oder einer Wise-CSV, beim Scannen eines Kassenbons oder bei einer automatisch erfassten Bank-Benachrichtigung (Android) — wendet die App deine Regel an und weist die Kategorie automatisch zu.

- Ein einzelner ungewöhnlicher Einkauf ändert die Regel nicht: Hat ein Händler bereits eine übliche Kategorie, wird eine neue erst gelernt, wenn drei seiner letzten zehn Ausgaben darin liegen
- Erlernte Regeln erscheinen im Abschnitt **Kategorieregeln** unten auf dem Händler-Bildschirm
- Tippe auf den Mülleimer, um eine Regel zu löschen
- Tippe auf das Aktualisieren-Symbol neben einer Regel, um sie **erneut anzuwenden** — dabei werden die Ausgaben dieses Händlers gesucht, die bereits einer anderen Kategorie zugeordnet sind, und es wird angeboten, sie ebenfalls in die Kategorie der Regel zu verschieben, damit ältere Ausgaben mit später gelernten Regeln nachziehen
- Regeln werden auf dem Server gespeichert und auf allen Geräten synchronisiert

### Monatliche Händlerlimits

Legen Sie auf dem Händler-Bildschirm ein Monatslimit für einen Händler fest (**+** in der Karte *Monatliche Händlerlimits*). Ein dünner Balken zeigt die Ausgaben dieses Monats, und bei 80 % und 100 % erhalten Sie eine Mitteilung. Limits ändern Ihre Budgets nicht.

- Tippe auf den Pfeil **›** bei einem Händler (oder auf den Händlernamen in einer Ausgabe bzw. in der Analyse), um seine Seite zu öffnen: Gesamtausgaben, dieses Jahr, durchschnittlicher Einkauf, Besuche, erster und letzter Einkauf, 12-Monats-Diagramm, Kategorieregel und Monatslimit sowie alle Einkäufe

## Tags

Tags ermöglichen die Kennzeichnung von Ausgaben mit freien Schlüsselwörtern.

- Tippe **+** um einen Tag zu erstellen (Name und Farbe wählen)
- Tippe auf einen Tag zum Umbenennen oder Farbwechsel
- Tippe auf den Mülleimer um den Tag zu entfernen

## Projekte

Projekte gruppieren Ausgaben nach Ziel oder Aktivität.

- Tippe **+** um ein Projekt zu erstellen (Name, Beschreibung, Farbe, optionales Budget)
- Tippe auf ein Projekt um den Detailbildschirm zu öffnen
  - Sieh alle verknüpften Ausgaben, Gesamtbetrag und verbleibendes Budget
  - Nutze das **Stift-Symbol** (oben rechts) zum Bearbeiten
  - Nutze das **Mülleimer-Symbol** (oben rechts) zum Löschen

---

*Siehe auch: [Ausgaben & Einnahmen](./03-expenses-and-income.md) | [Analysen](./06-analytics.md) | [Einstellungen](./11-settings.md)*
