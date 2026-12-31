# Vooruitplannen — Veilig uitgeven, betaalbaarheid en automatisch vastleggen

> Drie tools die samenwerken zodat je vol vertrouwen kunt uitgeven: een live dagelijks budgetgetal, een chatvrouw "Kan ik dit betalen?" en automatische vastlegging van uitgaven uit bankmeldingen (alleen Android).

## Veilig uitgeven vandaag

Het startscherm toont een getal **Veilig uitgeven** — het bedrag dat je vandaag kunt uitgeven en toch alle bekende verplichtingen voor het einde van de maand kunt dekken.

### Wat er wordt meegenomen

Het getal wordt berekend op basis van:
- **Portemonneebalans** — je huidige saldi in alle valuta's, omgerekend naar je weergavevaluta.
- **Aankomende abonnementen** — actieve abonnementen die voor het einde van de maand verlengd worden (uit de Abonnementenbeheerder).
- **Aankomende terugkerende uitgaven** — uitgaven met een wekelijks, maandelijks of jaarlijks herhaalpatroon die voor het einde van de maand vervallen.
- **Bijdragen aan doelen** — het dagelijkse bedrag dat nodig is om je spaardoelen op schema te houden.
- **Verwacht inkomen** — als de app een regelmatig maandelijks inkomen detecteert (zelfde bedrag, interval van ~30 dagen, minstens twee keer in de afgelopen 90 dagen), wordt dit toegevoegd als verwacht inkomen en wordt de volgende betaaldag als horizon gebruikt.

Heeft je account een **Financiële maand** (bijvoorbeeld vanaf betaaldag, de 10e), dan betekent „einde van de maand” het einde van die periode — de 9e — en niet het einde van de kalendermaand.

Heb je het saldo van je portemonnee nooit ingesteld (geen beginsaldo en geen correctie), dan kent de portemonnee alleen wat je hebt vastgelegd, geteld vanaf nul. Veilig uit te geven en de voorspelling **Komende 30 dagen** melden dat dan en bieden **Saldo instellen** — vul in wat je echt hebt en beide cijfers gaan uit van echt geld. Op het startscherm staat direct onder het bedrag **Vanaf nul · saldo niet ingesteld**, zodat je het ziet zonder de uitsplitsing te openen.

### Formule

```
Veilig uitgeven = (Balans + Verwacht inkomen − Verplichtingen) ÷ Resterende dagen
```

Het resultaat wordt begrensd op nul — je ziet nooit een negatief getal. Als verplichtingen je balans overschrijden, toont het getal 0 met een toelichting.

### Uitsplitsing

Tik op het getal om een uitgesplitst blad te openen dat elke component toont: portemonneebalans, verwacht inkomen, aankomende abonnementen, terugkerende uitgaven en bijdragen aan doelen. Alle bedragen zijn in je weergavevaluta; er verschijnt een melding als bij een conversie een geschatte wisselkoers is gebruikt.

### Widget

Veilig uitgeven is beschikbaar als startscherm-widget. Je kunt hem tonen of verbergen via **Instellingen → Widgets**.

## Kan ik dit betalen? (Betaalbaarheidsorakel)

Stel de AI-chat vragen zoals "Kan ik een vlucht van 200 € betalen?" of "Kan ik een nieuwe laptop voor 3500 zł kopen?". De chat gebruikt dezelfde motor als Veilig uitgeven en geeft een deterministisch ja of nee antwoord — de AI vertelt alleen het oordeel, hij raadt nooit.

Mogelijke antwoorden:
- **Ja** — het bedrag past binnen het huidige veilige budget van vandaag.
- **Ja, maar krap** — het past binnen je beschikbare saldo maar verbruikt het grootste deel ervan.
- **Nee** — het overschrijdt je beschikbare middelen.
- **Ja, maar vertraagt een doel** — betaalbaar, maar je spaardoel "X" loopt ongeveer N dagen achter.
- **Wacht tot betaaldag** — betaalbaar na ontvangst van je volgende verwachte inkomen (de voorgestelde datum wordt getoond).

## Verlanglijst met wachttijd

Wil je iets maar twijfel je? Zet het op de **Verlanglijst** en geef jezelf tijd voordat je koopt. Je opent hem op het tabblad **Analyse**, in de rij hulpmiddelen naast de Scenariosimulator.

1. Tik op **Wens toevoegen** en vul in wat je wilt, de prijs en de valuta.
2. Kies een wachttijd: **24 uur**, **7 dagen**, **30 dagen** of **Eigen** (1–365 dagen) en tik op **Wachttijd starten**.
3. Tijdens het wachten toont het item de resterende tijd en een neutrale opmerking uit de Veilig-uitgeven-berekening — bijvoorbeeld “Past binnen wat je vandaag veilig kunt uitgeven” of “Meer dan er deze maand over is”. De opmerking informeert alleen; de beslissing blijft bij jou.
4. Als de wachttijd voorbij is, krijg je een melding en gaat het item naar **Klaar om te beslissen**. Tik op **Kopen** om het gewone uitgavenformulier vooraf ingevuld te openen (er wordt niets vastgelegd tot je het opslaat), of op **Schrappen** als je het niet meer wilt.

**Bespaard door te wachten** telt de prijzen op van wat je schrapte, per valuta apart. Het is een schatting — misschien had je het nooit gekocht — en geen geld dat echt ergens naartoe is gegaan. **Verwijderen** haalt een wens weg zonder hem mee te tellen.

De verlanglijst is persoonlijk: in een gedeeld account zien de andere leden jouw wensen niet. Kijkers kunnen geen wensen toevoegen of wijzigen.

## Automatisch vastleggen Android

Op Android kan de app automatisch een uitgave aanmaken vanuit de pushmeldingen van je bank — zodat je geen transactie mist, zelfs niet als je niet in de app bent.

### Hoe activeer je het

1. Ga naar **Instellingen → Transacties importeren → Automatisch vastleggen (Android)**.
2. Lees de privacymelding en tik op **Activeren**.
3. De app opent de systeeminstellingen voor toegang tot meldingen. Zoek **AI Budget Assistant** in de lijst en zet het aan.
4. Keer terug naar de app — de status toont **Toestemming verleend**.

### Privacy

De meldingstekst wordt **uitsluitend op je apparaat** verwerkt. De naam van de handelaar, het bedrag en de valuta worden lokaal geëxtraheerd; alleen de resulterende uitgave wordt gesynchroniseerd met de server — de ruwe meldingstekst wordt nergens naartoe verstuurd.

### Ondersteunde banken (Europa)

Automatisch vastleggen werkt met meldingen van grote retailbanken door heel Europa. Ondersteunde landen: Polen (PKO BP, mBank, Pekao, ING, Millennium, Santander, Alior, BNP Paribas, Crédit Agricole, Nest Bank), Duitsland/Oostenrijk (Deutsche Bank, Commerzbank, DKB, ING-DiBa, Sparkasse, George/Erste), Frankrijk (BNP Paribas, Crédit Agricole, Boursorama, Société Générale), Spanje (BBVA, Santander, CaixaBank, Bankinter), Nederland (ING, Rabobank, ABN AMRO, bunq), Oekraïne (PrivatBank, monobank, Oschadbank) en Rusland (Sberbank, Tinkoff, Alfa-Bank). De grensoverschrijdende neobanken Revolut en N26 worden ook ondersteund. De volledige lijst is te zien op het scherm Automatisch vastleggen.

**Opmerking over categorieën:** Voor banken buiten Polen wordt mogelijk geen categorie automatisch voorgesteld. De uitgave wordt vastgelegd zonder categorie; u kunt dit handmatig corrigeren — de app leert van uw correcties.

### Deduplicatie en afstemming tussen bronnen

Als een melding meer dan eens wordt afgeleverd, of als je dezelfde transactie ook importeert uit een bank-CSV, dedupliceert de app automatisch. Elke vastgelegde melding krijgt een unieke vingerafdruk; duplicaten worden stil verwijderd.

De app stemt vastgelegde meldingen ook af met uitgaven die via andere wegen zijn toegevoegd:

- **Zelfde valuta:** als je dezelfde betaling later handmatig of via een bot registreert, behoudt de app automatisch de uitgebreidere vermelding en verwijdert de meldingsstub. Er is geen actie vereist.
- **Bonnetjesscan:** scan je het bonnetje van een betaling die de app al uit een bankmelding heeft vastgelegd (zelfde bedrag, binnen een dag), dan verschijnt er een samenvoegsuggestie in het alertoverzicht — ook als de bank en het bonnetje de winkel anders noemen ("ZABKA Z5712" vs "Żabka"). Tik erop om samen te voegen: de artikelen en foto van het bonnetje gaan naar de bewaarde vermelding.
- **Melding na het bonnetje:** komt de bankmelding binnen nadat je de aankoop hebt opgeslagen, en zijn winkel, bedrag en valuta gelijk (binnen een dag), dan voegt de app de melding zelf samen met je vermelding. Een tweede echte aankoop van hetzelfde bedrag blijft staan. Heet de winkel anders, dan krijg je een samenvoegsuggestie.
- **Andere valuta:** soms verschijnt dezelfde aankoop in twee valuta's — bijvoorbeeld een kaartbetaling in euro's terwijl de bankmelding het bedrag in złoty toont. De app kan deze niet automatisch samenvoegen (de bedragen verschillen), dus toont een suggestie in het alertoverzicht. Tik op de melding om het samenvoegscherm te openen, kies welke vermelding je wilt bewaren en bevestig. Je kunt ook samenvoegen vanuit het importvoorbeeldscherm als een rij het label "Bestaat mogelijk al in een andere valuta" draagt.

### Vastleggingen controleren

De app meldt elke betaling die ze vastlegt. Als de app open is, verschijnt onderaan **Betaling vastgelegd**; op de achtergrond krijg je een stille melding (als meldingen voor de app zijn toegestaan, anders wacht het bericht tot je de app opent). Tik erop om de uitgave te openen en het bedrag, de winkel en de categorie te controleren of te corrigeren.

### Alleen Android

Automatisch vastleggen is een Android-functie. Op iOS en web verschijnt dit gedeelte niet. Een alternatief voor iOS is het scannen van een bonnetjefoto via de bestaande bonnetjescanner.
