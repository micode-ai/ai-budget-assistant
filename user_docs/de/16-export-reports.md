# Export & Berichte

> Generiere PDF-, Excel- und CSV-Berichte deiner Finanzen. Sieh dir monatliche Ausgabenzusammenfassungen an, erstelle verschlüsselte Backups und erhalte automatisierte E-Mail-Zusammenfassungen.

## Überblick

Der Bildschirm **Export & Berichte** ermöglicht es dir, Finanzberichte zu generieren, monatliche Zusammenfassungen anzusehen, Berichte herunterzuladen/zu teilen und Daten-Backups zu verwalten. Greife darauf vom Analysen-Tab über die Schaltfläche **Bericht exportieren** zu, oder über **Einstellungen** > **Berichte & E-Mail** > **Bericht generieren**.

![Bildschirm Daten und Berichte mit Synchronisierung, E-Mail-Zusammenfassungen und Backup](../img/data-reports.jpg)

## Berichtsformate

Drei Exportformate verfügbar:

| Format | Beschreibung | Verfügbarkeit |
|---|---|---|
| **CSV** | Kommagetrennte Werte, kompatibel mit Excel und Google Sheets | Alle Pläne |
| **PDF** | Formatierter Bericht mit Zusammenfassung, Kategorieaufschlüsselung und Transaktionsliste | Alle Pläne |
| **Excel** | Mehrblatt-Arbeitsmappe mit Zusammenfassung, Ausgaben und Einkommensblättern | Alle Pläne |

Berichte zu erstellen und Backups anzulegen ist in allen Plänen kostenlos. Nur der unten beschriebene automatische E-Mail-Versand erfordert einen bezahlten Plan.

Die Summen erscheinen in **deiner Anzeigewährung** — der aus der Schaltfläche auf dem Startbildschirm, nicht in der Währung einer einzelnen Transaktion. Beträge in einer anderen Währung werden zu aktuellen Kursen umgerechnet, bevor irgendetwas addiert wird, und der Bericht weist darauf hin. Jede Transaktion in der Liste behält ihre eigene Währung, sodass du immer siehst, was tatsächlich erfasst wurde. Ist kein Kurs verfügbar, bleibt der Betrag aus den Summen heraus, statt in der falschen Währung mitgezählt zu werden — auch das steht im Bericht.

## Einen Bericht generieren

1. Wähle ein **Format** (CSV, PDF oder Excel)
2. Wähle einen **Zeitraum**:
   - **Letzte Woche** — die letzten 7 Tage
   - **Dieser Monat** — vom 1. bis heute
   - **Letztes Quartal** — das letzte *vollständige* Kalenderquartal (im August also April-Juni). Ein abgeschlossener Zeitraum, seine Zahlen ändern sich nicht mehr
   - **Dieses Jahr** — vom 1. Januar bis heute
   - **Bestimmter Monat** — ein einzelner ganzer Monat aus den letzten 24
   - **Eigener Zeitraum** — eigenes Start- und Enddatum
3. Tippe auf **Generieren**
4. Der Bericht wird erstellt und **gespeichert**. Unter Android öffnet sich eine Ordnerauswahl und die Datei wird dort abgelegt, wo du sie hinlegst - die App zeigt dir danach den Pfad. Unter iOS öffnet sich das Teilen-Blatt, sodass du "In Dateien speichern" nutzen kannst. In der Web-App wird die Datei einfach heruntergeladen. Brichst du die Ordnerauswahl ab, wird nichts gespeichert - der Bericht wartet weiter unten in der Liste.
5. Der Bericht erscheint auch unter **Kürzlich erstellte Berichte** für späteren Zugriff

Hat dein Konto einen **Finanzmonat** (zum Beispiel ab dem Zahltag, dem 10.), beginnt **Dieser Monat** an diesem Tag und **Bestimmter Monat** umfasst diesen Zeitraum — *Oktober* ist dann der 10. Oktober – 9. November. Woche, Quartal und Jahr bleiben beim Kalender.

Unter den Schaltflächen stehen die genauen Daten, die der Bericht abdeckt — dieselben Daten stehen im Kopf der Datei. Ist ein eigener Zeitraum unvollständig oder liegt sein Start nach dem Ende, bleibt **Erstellen** deaktiviert.

Wenn du diesen Bildschirm über **Bericht exportieren** im Analyse-Tab öffnest, wird der Zeitraum mitgenommen, den du dort angesehen hast - bist du dort auf Juni zurückgeblättert, wird der Bericht für Juni erstellt und nicht für den aktuellen Monat. Ein laufender Zeitraum endet heute, ein abgeschlossener umfasst seine volle Spanne.

Berichte werden 7 Tage gespeichert und dann automatisch gelöscht.

## Berichtsumfang

Unter **Bericht umfasst** wählst du, was die Datei enthält:

- **Dieses Konto** - das aktuelle Konto (Standard).
- **Alle Konten** - alle deine Konten, außer denen, die du auf dem Bildschirm Alle Konten ausgeschaltet hast.
- **Gruppe** - eine deiner Kontogruppen (Pro).

Ein Bericht über mehrere Konten hat eine Spalte **Konto** und eine Spalte **Hinweis** und zeigt je Konto eine Zwischensumme. Zeilen mit Hinweis - geplante Ausgaben, Beträge aus geteilten Rechnungen und Übertragungen zwischen eigenen Konten - werden aufgeführt, aber in **keiner** Summe mitgezählt. Vollständig verschlüsselte Konten fehlen und werden am Ende des Berichts genannt. Die Zahlen stimmen mit dem Bildschirm Alle Konten überein. Ein solcher Bericht wird wie jeder andere 7 Tage aufbewahrt und lässt sich aus jedem Konto öffnen.

## Monatliche Zusammenfassung

Eine Momentaufnahme deiner aktuellen Monatsfinanzaktivität:

- **Gesamteinkommen** und **Gesamtausgaben**
- **Sparquote** — Prozentsatz des gesparten Einkommens
- **Top-Kategorien** — deine größten Ausgabenkategorien mit Beträgen
- Daten werden 7 Tage zwischengespeichert und automatisch aktualisiert
- Immer der **aktuelle** Monat — unabhängig vom oben gewählten Zeitraum

## Kürzlich erstellte Berichte

Eine Liste deiner kürzlich generierten Berichte mit:

- Formatsymbol (CSV/PDF/Excel)
- Dateiname und Erstellungsdatum
- Dateigröße
- Schaltfläche **Herunterladen** — speichert die Datei direkt auf dein Gerät (Android: Ordner wählen über SAF; iOS: In Dateien speichern)
- Schaltfläche **Teilen** — öffnet das System-Teilen-Blatt, um den Bericht per E-Mail, Messenger oder anderen Apps zu senden

## Daten-Backup

Verfügbar in **allen Plänen**:

- **Backup exportieren** — erstellt ein vollständiges JSON-Backup deiner Kontodaten (Ausgaben, Einkommen, Budgets, Kategorien, Tags, Projekte, Geldbörsen usw.)
  - **Wo die Datei gespeichert wird:** Unter Android öffnet sich eine Ordnerauswahl und das Backup wird in den gewählten Ordner geschrieben — die App zeigt dir anschließend den genauen Pfad. Wenn du die Auswahl überspringst (oder unter iOS) öffnet sich stattdessen das System-Teilen-Menü, sodass du es in "Dateien", Downloads oder einem Cloud-Speicher sichern kannst. Die Erfolgsmeldung erscheint erst, wenn die Datei tatsächlich gespeichert oder geteilt wurde.
- **Backup wiederherstellen** — importiere ein zuvor exportiertes Backup
- Wenn Verschlüsselung aktiviert ist, werden verschlüsselte Felder unverändert im Backup enthalten
- **Letzte Sicherung** — die Zeile über der Schaltfläche zeigt, wie alt die neueste Sicherung dieses Kontos ist, und warnt, wenn es keine gibt oder sie älter als 3 Monate ist. Konten mit mehr als 100 Buchungen (bei vollständig verschlüsselten mehr als 20) erhalten zusätzlich eine Erinnerungskarte auf der Startseite; nach dem Schließen bleibt sie 60 Tage verborgen. Es werden keine E-Mails oder Push-Nachrichten verschickt.

Greife auf Backups über **Einstellungen** > **Berichte & E-Mail** zu.

## Alle meine Daten exportieren

Nimm alles mit, aus **allen Konten** auf einmal: **Einstellungen** > **Daten & Berichte** > **Alle meine Daten exportieren**. In allen Plänen verfügbar.

Du erhältst eine ZIP-Datei mit Profil und Einstellungen, einer CSV-Tabelle aller Ausgaben und Einnahmen, deinen übrigen Daten (Chats, Sparziele, Einkaufslisten, Investitionen und mehr) und einer Backup-Datei je Konto, die **Backup wiederherstellen** lesen kann.

- Aus Konten, die jemand anderem gehören, sind nur deine eigenen Einträge enthalten.
- Belegfotos und Anhänge sind nur enthalten, wenn du sie einschaltest; höchstens 100 MB.
- Ende-zu-Ende-verschlüsselte Konten werden verschlüsselt exportiert und sind nur in der App mit deinem Schlüssel lesbar. Speichere vor dem Weggang lesbare Berichte.
- Die Datei wird auf dem Server erstellt, synchronisiere daher vorher. Bis zu 5 Exporte pro Stunde.

## E-Mail-Berichte

Automatisierte E-Mail-Zusammenfassungen, die in deinen Posteingang geliefert werden:

| Funktion | Beschreibung | Erforderlicher Plan |
|---|---|---|
| **Wöchentliche E-Mail-Zusammenfassung** | Wöchentliche Ausgabenübersicht mit Top-Kategorien | Business |
| **Monatliche E-Mail-Zusammenfassung** | Monatliche Zusammenfassung mit Monat-zu-Monat-Vergleich | Pro & Business |

Der Monatsrückblick kommt am 1. für den gerade beendeten Kalendermonat. Hat das Konto einen **Finanzmonat** (zum Beispiel ab dem Zahltag, dem 10.), kommt er stattdessen an diesem Tag und umfasst den gerade beendeten Zeitraum — 10. Oktober – 9. November — im Vergleich zum vorherigen.

Konfiguriere diese in **Einstellungen** > **Berichte & E-Mail**:

- Schalte wöchentliche/monatliche E-Mails ein/aus
- Wähle den Wochentag für wöchentliche Berichte (standardmäßig Montag)

## Verschlüsselung & Berichte

- **Stufe 0** (keine Verschlüsselung) — alle Daten werden korrekt in Berichten angezeigt
- **Stufe 1** (Textverschlüsselung) — Beträge werden korrekt angezeigt; Kategorienamen und Beschreibungen können in vom Server generierten Berichten leer erscheinen. Die monatliche Zusammenfassung löst Kategorienamen aus deinen lokalen Gerätedaten auf
- **Stufe 2** (vollständige Verschlüsselung) — Berichte sind nicht verfügbar (Beträge sind serverseitig verschlüsselt)

## FAQ

- **F: Warum sehe ich leere Kategorienamen in meinem PDF-Bericht?**
  **A:** Wenn du E2EE aktiviert hast (Stufe 1), sind Kategorienamen auf dem Server verschlüsselt. Der vom Server generierte Bericht kann sie nicht entschlüsseln. Beträge bleiben genau.

- **F: Wie lange werden Berichte gespeichert?**
  **A:** Berichte werden nach 7 Tagen automatisch gelöscht. Lade sie zeitnah nach der Generierung herunter.

- **F: Kann ich Daten von einem gemeinsamen Konto exportieren?**
  **A:** Ja, jedes Kontomitglied kann Berichte und Backups für das gemeinsame Konto generieren.

- **F: Was ist in einem Backup enthalten?**
  **A:** Alles: Ausgaben, Einkommen, Budgets, Kategorien, Tags, Projekte, Geldbörsen, Überweisungen und Währungsumrechnungen für das aktuelle Konto.

---

*Siehe auch: [Analysen](./06-analytics.md) | [Einstellungen](./11-settings.md) | [Abonnement-Pläne](./12-subscription.md) | [Verschlüsselung](./15-encryption.md)*
