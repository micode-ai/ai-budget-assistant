# Chat-Bots — Telegram, WhatsApp & Slack

> Verwalte deine Finanzen direkt aus Telegram, WhatsApp oder Slack. Chatte mit KI, füge Ausgaben hinzu, scanne Belege und sende Sprachnachrichten — ohne die App zu öffnen.

## Übersicht

Verbinde dein Konto mit **Telegram**, **WhatsApp**, **Slack** oder einer beliebigen Kombination gleichzeitig. Alle drei Bots bieten identische Funktionen — nutze den Messenger deiner Wahl.

Zum Verbinden: **Einstellungen → Chat-Bots**.

## Konto verknüpfen

### Telegram
1. Tippe **Telegram verbinden** — ein 8-stelliger Code erscheint (10 Minuten gültig)
2. Öffne Telegram und suche den Bot
3. Sende `/link DEIN_CODE` (z.B. `/link A3F2B1`)
4. Du siehst „Konto erfolgreich verknüpft!"

### WhatsApp
1. Tippe **WhatsApp verbinden** — Code und QR-Code erscheinen
2. Tippe **WhatsApp öffnen** (Nachricht ist vorausgefüllt) oder scanne den QR-Code
3. Sende `link DEIN_CODE` an den Bot
4. Du siehst „Konto erfolgreich verknüpft!"

### Slack
1. Tippe **Slack verbinden** — ein 8-stelliger Code erscheint (10 Minuten gültig)
2. Öffne Slack, suche die App **AI Budget Assistant** und öffne eine Direktnachricht
3. Sende `link DEIN_CODE` (z.B. `link A3F2B1`)
4. Du siehst „Konto erfolgreich verknüpft!"

> Telegram, WhatsApp und Slack können alle gleichzeitig mit demselben Konto verbunden werden.

## Was du tun kannst

- **Ausgaben und Einnahmen hinzufügen**: schreibe natürlich oder nutze Befehle
- **KI-Chat**: stelle beliebige Finanzfragen — dieselbe KI wie in der App
- **Sprachnachrichten**: sprich deine Ausgabe oder Frage (2 KI-Anfragen pro Nachricht)
- **Belegfotos**: sende ein Foto zur automatischen Erkennung (2 KI-Anfragen)
- **KI-Nutzung prüfen**: `/usage`
- **Konto wechseln**: `/account`

## Befehle

| Befehl | Was er tut |
|---|---|
| `/link CODE` | Messenger mit App verknüpfen |
| `/expense 50 Mittagessen` | Ausgabe hinzufügen |
| `/group 120 Pizza` | Ausgabe zu einer gemeinsamen Gruppe hinzufügen |
| `/income 3000 Gehalt` | Einnahme hinzufügen |
| `/usage` | KI-Nutzung anzeigen |
| `/account` | Aktives Konto wechseln |
| `/newchat` | Neues KI-Gespräch starten |
| `/unlink` | Bot trennen |
| `/help` | Alle Befehle anzeigen |

> Bei **WhatsApp** und **Slack** funktionieren Befehle mit oder ohne `/`. Du kannst auch einfach Betrag und Beschreibung eingeben: `50 Mittagessen`.

## Ausgabe zu einer gemeinsamen Gruppe hinzufügen

Sende `/group 120 Pizza`, um eine Ausgabe zu einer deiner gemeinsamen Gruppen hinzuzufügen (in WhatsApp und Slack geht auch `group 120 Pizza`). Bist du in mehreren Gruppen, fragt der Bot, in welche – wähle sie aus der Liste. Prüfe dann die Karte: Gruppe, Betrag, Beschreibung, *bezahlt von dir*, *zu gleichen Teilen* – und tippe auf **Bestätigen**, oder auf **Abbrechen**, um nichts hinzuzufügen. Du bist immer der Zahler, und die Ausgabe wird immer zu gleichen Teilen auf alle Mitglieder aufgeteilt; für einen anderen Zahler oder eine andere Aufteilung füge sie in der App hinzu. Für eine andere Währung schreibe sie hinter den Betrag (`/group 25 EUR Taxi`): Die Ausgabe wird zum heutigen Kurs in die Gruppenwährung umgerechnet; gibt es keinen Kurs, sagt der Bot das und fügt nichts hinzu. Archivierte Gruppen werden nicht angeboten, und es werden keine KI-Anfragen verbraucht.

## Belegscan

1. Fotografiere einen Beleg und sende ihn dem Bot
2. Der Bot erkennt Betrag, Datum und Händler
3. Falls das Datum falsch ist — sende das korrekte im Format `TT.MM.JJJJ`
4. Bestätige oder storniere

### Erfasste Positionen korrigieren

Die Texterkennung liest manchmal einen Preis falsch, erfindet eine Position oder übersieht eine. Tippe auf **✏️ Positionen** (in WhatsApp: **✏️ Bearbeiten → Positionen**) und sende eine Korrektur pro Nachricht:

| Nachricht | Wirkung |
|---|---|
| `3 = 14,69` | setzt den Preis von Zeile 3 |
| `3: Roggenbrot` | benennt Zeile 3 um |
| `3 -` | löscht Zeile 3 |
| `+ Brot 5,99` | fügt eine Zeile hinzu |
| `= 233,98` | korrigiert die Belegsumme |

`14,69` und `14.69` funktionieren beide. Nach jeder Korrektur sendet der Bot die nummerierte Liste erneut, dazu eine Zeile `Positionen: … · Belegsumme: …` — weichen die beiden voneinander ab, ist auf dem Beleg noch etwas falsch gelesen. Die Kategorienaufteilung wird aus den korrigierten Zeilen neu berechnet, korrigiere daher bei einer Preisänderung auch die Summe.

Wenn du fertig bist, tippe auf **Ausgabe hinzufügen** — vorher wird nichts gespeichert, und ein Abbruch verwirft alle Korrekturen. Hier lassen sich nur die Zeilen und die Summe korrigieren; um die Kategorie einer Zeile zu ändern, öffne die Ausgabe in der App.

### Tankbeleg → Tankbuch

Stammt der gescannte Beleg von einer Tankstelle und wurden Liter und Literpreis eindeutig gelesen, bietet der Bot direkt nach dem Speichern der Ausgabe **⛽ Ins Tankbuch (dein Auto)** an (auf WhatsApp heißt der Button **⛽ Ins Tankbuch**, das Auto steht in der Nachricht). Tippe darauf und schreib den Kilometerstand, zum Beispiel `123456`; die Tankfüllung wird für dieses Auto als volltanken eingetragen. Das Auto wird wie in der App gewählt: dein einziges Auto, sonst das, für das du zuletzt getankt hast, sonst das einzige Auto mit dieser Kraftstoffart — ist es dann noch unklar, erscheint kein Button. Mit **Überspringen** bleibt die Ausgabe ohne Tankfüllung; jede andere Nachricht geht wie gewohnt an den Chat. Betrachter können keine Tankfüllungen eintragen.

## Mehrere Konten

- Erwähne den Kontonamen in deiner Nachricht für eine einmalige Abfrage
- Nutze `/account` um das Standardkonto dauerhaft zu wechseln

## KI-Anfragekosten

| Aktion | KI-Anfragen |
|---|---|
| Textnachricht / KI-Chat | 1 |
| Sprachnachricht | 2 |
| Belegfoto | 2 |

## Diagramme

Bitte den Bot um ein Bild deiner Ausgaben. Sende `/stats` in Telegram (oder `stats` in WhatsApp und in einer Slack-Direktnachricht), wähle ein Diagramm und dann einen Zeitraum.

| Diagramm | Tarif |
|---|---|
| Ausgaben im Zeitraum | Kostenlos |
| Nach Kategorie | Kostenlos |
| Monat im Vergleich | Pro |
| Budgets | Pro |
| Sicher ausgebbar | Pro |
| Einnahmen und Ausgaben (6 Monate) | Pro |
| Top-Händler | Pro |
| Ausgabenkalender (ein Monat als Tagesraster) | Pro |
| Kategorietrends (letzte 6 Monate) | Pro |
| Anstehende Zahlungen (nächste 30 Tage) | Pro |
| Nach Mitglied (gemeinsame Konten) | Pro |
| Ziele und Schulden | Pro |

Die Diagrammauswahl ist gruppiert: **Ausgaben**, **Budget & Geld** und **Familie & Ziele**. Unter einem Diagramm siehst du die Diagramme seiner Gruppe und drei Gruppentasten; tippe auf eine Gruppe, um zu wechseln — das Diagramm bleibt auf dem Bildschirm und der Zeitraum bleibt ausgewählt.

Hinweise: Der Ausgabenkalender zeigt einen Monat (diesen oder den letzten), zukünftige Tage bleiben leer. Kategorietrends, anstehende Zahlungen sowie Ziele und Schulden ignorieren den Zeitraum. „Nach Mitglied“ funktioniert nur bei gemeinsamen, Business- und Reisekonten mit mindestens zwei Mitgliedern. Bei der mittleren Verschlüsselungsstufe sind Kategorietrends, anstehende Zahlungen sowie Ziele und Schulden ebenfalls nicht verfügbar.

**Zeiträume:** diese Woche, dieser Monat, letzter Monat, letzte 3 Monate. Ein eigener Datumsbereich ist eine Pro-Funktion: Frage im Chat danach, z. B. „zeig meine Ausgaben vom 1. bis 20. Oktober“.

**Im Chat fragen:** Du kannst auch schreiben „zeig mir, wohin mein Geld diesen Monat geflossen ist“ — der Bot antwortet und sendet das Diagramm nach seiner Antwort.

**Jedes Diagramm auf Zuruf:** Frag nach einem Diagramm zu einem Projekt, einer Kategorie, einem Geschäft oder einem Wort („Kaffee nach Wochen als Linie") oder zu deinen Einnahmen, und der Bot schickt es als Bild. Kostenlos sind nur Ausgaben nach Kategorie für diese Woche oder diesen Monat, der Rest ist Pro.

**Verschlüsselung:** Bei der höchsten Verschlüsselungsstufe sind keine Diagramme verfügbar, bei der mittleren Stufe fehlen die Diagramme nach Kategorie, Budgets und Top-Händler (Kategorie-, Budget- und Händlernamen sind verschlüsselt).

Die Zahlen stammen aus deinen eigenen Daten, nie von der KI. Gibt es für den Zeitraum keine Daten, sagt der Bot das, statt ein leeres Diagramm zu zeichnen. In Slack funktionieren Diagramme nur in Direktnachrichten. Du kannst bis zu 10 Diagramme alle 10 Minuten anfordern.

## FAQ

**F: Kann ich Telegram, WhatsApp und Slack gleichzeitig verbinden?**
Ja — sie sind unabhängige Verknüpfungen und funktionieren alle gleichzeitig.

---

*Siehe auch: [KI-Chat](./07-ai-chat.md) | [Konten](./09-accounts.md) | [Einstellungen](./11-settings.md)*
