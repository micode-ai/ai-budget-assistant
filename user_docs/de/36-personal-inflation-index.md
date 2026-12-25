# Persönlicher Inflationsindex

> Verfolge, wie sich die Preise, die du tatsächlich zahlst, im Laufe der Zeit verändern, berechnet aus deinen gescannten Kassenbons — ohne KI-Kosten.

Der persönliche Inflationsindex zeigt, wie sich die Preise, die du tatsächlich zahlst, im Laufe der Zeit verändert haben — berechnet aus deinen eigenen Kassenbonscans. Im Gegensatz zu offiziellen Inflationszahlen spiegelt er deinen echten Einkaufskorb wider.

## Wie es funktioniert

Wenn du einen Kassenbon scannst, extrahiert die App die einzelnen Positionen (z. B. „Mleko Łaciate", „Chleb Razowy") und erfasst den bezahlten Preis sowie den Filialname. Im Laufe der Zeit erstellt die App einen Preisverlauf für jedes Produkt und berechnet deine persönliche Inflation als gewichteten Durchschnitt aller erfassten Produkte.

Die Formel gewichtet Produkte nach deinen Ausgaben dafür (Artikel, die du häufig und zu hohen Preisen kaufst, beeinflussen den Index stärker), sodass du ein realistisches Bild davon bekommst, wie sich Preisänderungen auf deine konkreten Ausgaben auswirken.

## Wo du es findest

Der persönliche Inflationsindex erscheint in der Registerkarte **Analysen**, unterhalb des Abschnitts „KI-Einblicke". Er zeigt:

- Eine Hauptzahl: **„Deine Inflation: +11,4 %"** für den ausgewählten Zeitraum
- Wie viele Produkte erfasst werden
- Eine Liste der Produkte mit ihren individuellen Preisänderungen
- Preisverlaufdiagramm und Filialvergleich pro Produkt (tippe auf ein Produkt)

## Zeitraumauswahl

Tippe auf **3M**, **6M** oder **12M**, um den Vergleichszeitraum zu ändern. Die App vergleicht die Preise aus der ersten Hälfte des Zeitraums (die „Basis") mit der zweiten Hälfte (der „aktuellen" Phase) — bei einem 6-Monats-Zeitraum werden also Monat 1–3 mit Monat 4–6 verglichen.

Der Index zeigt `null`, bis mindestens 3 Produkte sowohl im Basis- als auch im aktuellen Zeitraum gekauft wurden.

## Filialvergleich

Tippe auf ein beliebiges Produkt, um Folgendes zu sehen:
- Ein Preisverlaufdiagramm über die Zeit
- Eine Tabelle mit dem aktuellen Preis in jeder Filiale, in der du das Produkt gekauft hast, sortiert vom günstigsten Preis
- Eine Option, das Produkt umzubenennen (siehe unten)

## Preis pro kg oder Liter

Wenn die Bonzeile eine Packungsgröße nennt (z. B. 500g oder 1L), zeigt die App neben dem bezahlten Preis auch den Preis pro kg oder Liter. Die Bon-Preisprüfung tut das ebenfalls.

- Tippe über dem Diagramm auf **Pro kg** oder **Pro Liter**, um nach Grundpreis zu vergleichen (verfügbar, wenn bei jedem Kauf die Größe bekannt ist).
- **Andere Packungsgrößen** zeigt dasselbe Produkt in anderen Größen, günstigster Grundpreis zuerst, so siehst du, ob die größere Packung wirklich besser war.

Die Größe wird aus dem Bontext gelesen. Ist sie unklar, wird kein Grundpreis angezeigt; ein Blick auf den Bon lohnt sich immer.

## Preisverlauf eines Produkts suchen

Die Registerkarte Analysen zeigt nur die Produkte mit den größten Preisänderungen. Um den
Preisverlauf für **jedes beliebige** gescannte Produkt nachzuschlagen, gehe zu **Einstellungen →
Referenzdaten → Produkte** und nutze das Suchfeld (z. B. „Olivenöl"). Tippe auf ein Ergebnis, um
dasselbe Preisverlaufdiagramm und denselben Filialvergleich zu sehen — auch für ein Produkt, das
du erst ein- oder zweimal gekauft hast. Dieser Bildschirm hat keine Mindestanzahl an Käufen, ein
neues Produkt erscheint also sofort, sobald der erste Kassenbon dafür gescannt wurde.

## Produktnamen verwalten

Die App vergibt jedem Produkt automatisch einen kurzen, übersichtlichen Namen (z. B. „PIWO TYSKIE 0,5L 4,7%" → „Tyskie Piwo"). Du kannst diese Namen korrigieren oder anpassen.

### Ein einzelnes Produkt umbenennen

Tippe auf eine beliebige Produktzeile im Inflationsbereich und dann auf die Umbenennungsoption. Gib den gewünschten Namen ein und speichere. Dies betrifft nur die Anzeige des Produkts — der zugrunde liegende Preisverlauf bleibt erhalten.

### Alle Produkte verwalten

Gehe zu **Einstellungen → Referenzdaten → Produkte**, um alle erfassten Produkte zu sehen. Von hier aus kannst du:

- **Preisverlauf und günstigste Filiale ansehen** für ein beliebiges Produkt (tippe auf eine Zeile)
- **Umbenennen** eines beliebigen Produkts (tippe auf das Stiftsymbol einer Zeile)
- **Zusammenführen** mehrerer Produktvarianten zu einem Eintrag (lang drücken zum Auswählen, dann auf „Zusammenführen" tippen) — nützlich, wenn dasselbe Produkt unter leicht unterschiedlichen Namen erscheint
- **Zurücksetzen** eines benutzerdefinierten Namens auf den ursprünglichen Namen (tippe auf das Zurücksetzen-Symbol einer umbenannten Zeile)

### Produkte zusammenführen

Wenn du „Mleko 3,2 %" und „Mleko Łaciate" getrennt siehst, es sich aber um dasselbe Produkt handelt, wähle beide aus, tippe auf „Zusammenführen" und gib den kanonischen Namen ein, den du möchtest. Der gesamte Preisverlauf beider Namen wird unter diesem einzigen Namen zusammengeführt.

## Mehr Daten sammeln

Der Index benötigt mindestens 3 Produkte mit Käufen sowohl im Basis- als auch im aktuellen Zeitraum. Wenn du die Meldung „Scanne ein paar Bons" siehst, scanne einfach weiter Kassenbons — der Index erscheint automatisch, sobald genügend Daten vorhanden sind.

Nur mit der Kamera gescannte Kassenbons (OCR) fließen in den Index ein. Manuell eingegebene Ausgaben und Bankimporte enthalten keine produktspezifischen Positionen.

## Community-Preise — wo ist es am günstigsten

**Wo ist es am günstigsten** (Analyse → Persönlicher Inflationsindex → Community-Banner) ist **für alle kostenlos**. Es vergleicht den Preis eines Produkts zwischen Geschäften anhand anonymer Preise aus Belegen, die andere Käufer teilen wollten.

- Es ist **freiwillig**: Aktiviere **Einstellungen → Daten → Anonyme Preise teilen**, um beizutragen. Community-Preise kannst du in jedem Fall ansehen. Nach dem Speichern eines gescannten Belegs kann die App es dir einmal anbieten.
- Ein Preis erscheint erst, wenn ihn **mehrere verschiedene Käufer** bestätigt haben, sodass ein einzelner Beleg nie den Preis eines Geschäfts bestimmt. Der Bildschirm zeigt das z. B. als „5+ Nutzer“.
- Deshalb kann ein Geschäft oder Produkt noch fehlen — es wurde von zu wenigen bestätigt. Preise erscheinen nach einigen Wochen Datenlage.
- Nichts ist auf dich zurückführbar: Gespeichert werden nur Produkt, Umgebung des Geschäfts und Preis, nie dein Name, Konto oder genauer Standort.

## Datenschutz

Der gesamte Preisverlauf wird in deinem Konto auf dem Server gespeichert. Er wird nicht kontoübergreifend geteilt und nicht zur Erstellung eines gemeinsamen Produktkatalogs verwendet. Wenn du dein Konto löschst, wird der gesamte Preisverlauf damit gelöscht. Die einzige Ausnahme sind die freiwilligen anonymen Community-Preise, die oben beschrieben sind.
