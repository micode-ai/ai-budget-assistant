# Transacties importeren vanaf je bank

> Importeer transacties uit een CSV-, XLSX- of PDF-afschrift van je bank. Ondersteunt mBank, PKO BP, Erste Bank, Alior Bank, Revolut, Wise, monobank, PrivatBank, Nubank, OFX, Duitse banken (Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank, N26) en elke andere bank via de universele kolomtoewijzer.

## Ondersteunde banken

- **mBank** — CSV-export
- **PKO BP** — CSV-export
- **Erste Bank** — PDF-afschrift
- **Alior Bank** — PDF-afschrift
- **Revolut** — Excel-export (of CSV)
- **Wise** — CSV-export (meerdere valuta's, FX-conversies automatisch gedetecteerd)
- **Duitse banken** — CSV-export van Sparkasse, Volksbank / Raiffeisenbank, DKB, ING Deutschland, comdirect, Commerzbank, N26. Ze staan in de lijst als de app in het Duits staat; **Automatisch herkennen** herkent de bestanden in elke taal. Openstaande (nog niet geboekte) transacties worden overgeslagen, zodat ze na de boeking niet dubbel worden geïmporteerd
- **PrivatBank** — het XLSX-afschrift uit Privat24. De bank staat in de lijst als de app in het Oekraïens of Russisch staat; **Automatisch herkennen** herkent het bestand in elke taal. Bedragen worden geïmporteerd in de valuta van de kaart; bij een aankoop in een andere valuta blijft het oorspronkelijke bedrag in de omschrijving. Een oud .xls-bestand moet eerst als XLSX worden opgeslagen
- **monobank** — het CSV-afschrift uit de monobank-app, met Oekraïense of Engelse kolomnamen. De bank staat in de lijst als de app in het Oekraïens of Russisch staat; **Automatisch herkennen** herkent het bestand in elke taal. Bedragen worden geïmporteerd in de valuta van de kaart; bij een aankoop in een andere valuta blijft het oorspronkelijke bedrag in de omschrijving. Categorieën worden voorgesteld op basis van de winkelcode (MCC). Geld dat in of uit een spaarpot (‘jar’) gaat, wordt **niet aangevinkt** getoond. De kolommen voor cashback en commissie maken geen aparte transacties
- **Nubank** — CSV-export van het rekeningafschrift of van de creditcardafrekening (beide indelingen). Termijnen blijven zichtbaar in de omschrijving (“Parcela 2/10”)
- **OFX** — het OFX-bestand van Itaú, Inter, Bradesco, Nubank en veel andere banken, voor rekeningen en kaarten. De betaling van de kaartafrekening op een rekeningafschrift, en geld dat naar of van spaargeld gaat, worden **niet aangevinkt** getoond, zodat dezelfde uitgave niet dubbel telt. Vink de betaling aan als je de kaartafrekening zelf niet importeert. De Braziliaanse regels staan in de lijst als de app in het Portugees (Brazilië) staat; **Automatisch herkennen** herkent de bestanden in elke taal
- **Overig** — elke bank, via de universele kolomtoewijzer (CSV)
- **Spreadsheets** — XLSX-afschriften werken ook; de app leest het eerste blad

Er worden in de loop van de tijd meer banken toegevoegd. Als die van jou er nog niet bij staat, gebruik dan **Overig** en wijs de kolommen zelf toe.

## Hoe te importeren

1. Ga naar **Instellingen → Transacties importeren**
2. Kies je bank uit de lijst (of **Overig (eigen CSV)** als die er niet bij staat)
3. Selecteer het bestand dat je van je bank hebt geëxporteerd
4. De app toont een voorbeeld — elke rij is gemarkeerd als een uitgave, inkomsten of valutawissel
5. Vink de rijen uit die je niet wilt, en tik vervolgens op **Importeren**

De app slaat rijen over die al in je account bestaan door te matchen op datum, bedrag en valuta — hetzelfde bestand twee keer importeren maakt geen duplicaten aan. Gematchte rijen zijn standaard uitgevinkt; vink er één opnieuw aan als het werkelijk een aparte transactie is.

**Rechtstreeks uit je bankapp (Android):** exporteer het afschrift, tik op **Delen** en kies **AI Budget** — het voorbeeld opent meteen, zonder het bestand eerst op te slaan. CSV-, XLSX- en OFX-bestanden tot 5 MB, één afschrift per keer. Kies na het delen van een pdf **Bankafschrift**. Er wordt niets geïmporteerd voordat je het voorbeeld bevestigt.

## Naar welk account een transactie gaat

Heb je meerdere accounts, dan stelt het voorbeeld per regel voor waar die hoort: een winkel waarvan je de laatste aankopen in **Huis** vastlegde, wordt voor **Huis** voorgesteld, met de categorie die je daar gebruikt. Een winkel die je in meerdere accounts gebruikt, of een nieuwe, blijft in het huidige account.

Tik op het account en de categorie in een regel om ze te wijzigen, voor die regel of voor alle regels van dezelfde ontvanger. De kaart boven de lijst toont hoeveel transacties naar elk account gaan; **Alles in … houden** zet alles terug in het huidige. Transacties in een gedeeld account zijn zichtbaar voor de leden, dus controleer de kaart voordat je importeert.

Alleen accounts waarin je transacties mag toevoegen worden aangeboden, geen reizen, beleggingsaccounts of andere versleutelde accounts. Wat een account al heeft, wordt er niet opnieuw in geïmporteerd. Als je de import ongedaan maakt, verdwijnen de transacties uit alle accounts.

## Invoer die het afschrift bevestigt

Als je uitgaven met de hand invoert, toont het voorbeeld hoeveel daarvan dit afschrift bevestigt. Staat **Deze en de geïmporteerde regels als gecontroleerd markeren** aan (standaard), dan vinkt de import die invoer en de nieuwe regels af, ook als er niets nieuws is. Contante uitgaven worden nooit afgevinkt. Zet de optie uit om niets af te vinken.

Na het importeren opent **Niet-gecontroleerde tonen** je transacties binnen de data van het afschrift, alleen niet-afgevinkte uitgaven die niet contant zijn: wat de bank niet toont, dubbele invoer of verkeerde bedragen. Een import ongedaan maken verwijdert de geïmporteerde regels, maar de vinkjes op je eigen invoer blijven.

## Waar je de export van je bank vindt

- **mBank**: Web banking → Historia operacji → Eksport → CSV
- **PKO BP**: iPKO → Historia operacji → Eksportuj → CSV
- **Erste Bank**: bankowość internetowa → Wyciągi → pobierz wyciąg (PDF)
- **Alior Bank**: Alior Online → Wyciągi → pobierz wyciąg (PDF)
- **Revolut**: Revolut-app → Start → Rekeningen → kies de valuta → Meer (...) → Afschrift → kies de periode en het documenttype **Excel** → Genereren
- **Wise**: wise.com → Transactions → Statements and Reports → kies datumbereik → CSV → kies valuta/saldo → Download

> **Wise-tip:** Wise genereert één CSV per valutasaldo. Importeer elke valuta apart. Maximaal 469 dagen per export.

## Wise — valutaconversies en kosten

Wanneer je binnen Wise valuta's omzet (bijv. 100 USD → EUR), maakt Wise twee rijen aan. De app detecteert deze paren automatisch en maakt één enkel **Valutawissel**-record aan (zichtbaar onder Portemonnee → Wissels) in plaats van twee niet-gerelateerde transacties.

Wise rapporteert kosten ook in een aparte kolom `Total fees` — de app vouwt de kosten in het uitgavebedrag zodat het totaal overeenkomt met wat er daadwerkelijk van je saldo is afgegaan.

## Wat wordt geïmporteerd

Elke rij wordt een Uitgave, Inkomsten of Valutawissel. Categorieën worden automatisch voorgesteld voor populaire verkopers — je kunt ze later wijzigen. Elke geïmporteerde rij wordt gemarkeerd met de bronbank en een unieke ID, zodat hetzelfde bestand opnieuw importeren altijd veilig is.

**Nettere verkoopnamen.** Bekende winkelketens worden automatisch herkend, zodat een afschriftregel als `BIEDRONKA 1234 WARSZAWA` gewoon wordt opgeslagen als **Biedronka**. Zo verschijnt één winkel in je analyse als één verkoper in plaats van tientallen afzonderlijke vermeldingen.

## "Overig" — universele CSV-toewijzer

Als je bank niet in de lijst staat, kies dan **Overig (eigen CSV)**. De app toont een voorbeeld van je bestand en vraagt je aan te wijzen welke kolom de datum, het bedrag en de omschrijving bevat. Sla deze toewijzing op met een naam en de volgende CSV met dezelfde kolomindeling wordt automatisch geïmporteerd.

## Als niets je afschrift herkent

Als geen van de bovenstaande banken past en het bestand geen eenvoudige kolomindeling heeft die de app zelf kan raden, kan de app een AI-model vragen om de kolommen voor je te bepalen — welke de datum is, welke het bedrag, enzovoort.

**Voordat er iets wordt verzonden, wordt het je één keer gevraagd.** De eerste keer dat dit gebeurt voor een account, zie je een scherm dat uitlegt wat je apparaat verlaat: voor een CSV of spreadsheet alleen de kopregel plus maximaal 10 voorbeeldrijen — nooit het hele bestand. Voor een PDF-afschrift zijn het de eerste 20 regels geëxtraheerde tekst. Je beslist één keer per account; daarna onthoudt de app je keuze.

- **Accepteer**, en het bestand wordt opnieuw ingelezen met de kolommen die het model heeft bepaald.
- **Weiger**, en je komt direct bij de hierboven beschreven handmatige toewijzer terecht. Weigeren gebeurt voordat er iets is geanalyseerd, dus er is nog niets om vooraf in te vullen — je wijst de kolommen op dezelfde manier toe als bij elke andere niet-ondersteunde bank.

**Het resultaat wordt getoond, niet aangenomen.** Wanneer de AI-toewijzing lukt, toont de voorvertoning een rij chips boven je transacties — zoiets als `Datum → Data operacji`, `Bedrag → Kwota` — samen met een gok naar welke bank dit is. Dit is een goede gok, geen zekerheid: tik op de rij om op elk moment de toewijzer te openen en een verkeerd herkende kolom te corrigeren.

**Een paar dingen worden gemarkeerd om te controleren, niet stilzwijgend aangenomen:**
- Als het bestand helemaal geen valutakolom heeft, wordt elke rij gelezen in de valuta van je eigen account, en een melding vertelt je dat — tik erop om de valuta te wijzigen vóór het importeren; de wijziging geldt voor het hele bestand.
- Cijfers uit een PDF lezen is lastiger te controleren dan bij een CSV, dus probeert de app te bevestigen dat wat er gevonden is optelt tot het eindsaldo van het afschrift. Als dat niet kan worden bevestigd, zie je een melding die je vraagt de lijst te controleren. Dit is geen fout — het is gewoon het normale geval wanneer een afschrift geen lopend saldo afdrukt om mee te vergelijken, of wanneer de controle niet klopt.

**PDF-afschriften vereisen een Pro-abonnement.** Een PDF met AI lezen kost meer verwerking dan een CSV, dus het is een Pro-functie — een gratis account ziet daar een upgradescherm in plaats van een foutmelding.

Banken die hierboven al vermeld staan (mBank, PKO BP, Erste, Alior, Revolut, Wise) worden hier niet door beïnvloed — die worden precies zo geïmporteerd als eerder op deze pagina beschreven.

## Pdf's met een wachtwoord

Als je bank of aanbieder zijn pdf-bestanden vergrendelt, vraagt de app om het wachtwoord wanneer je het bestand opent. Dit werkt hier voor afschriften, bij het scannen van bonnen en facturen en voor bestanden die je vanuit een andere app deelt. Het wachtwoord wordt alleen naar onze server gestuurd om dat bestand te openen: het wordt niet opgeslagen en niet gedeeld met de AI-dienst. Een bon die je bij een uitgave bewaart, blijft het originele vergrendelde bestand, dus buiten de app wordt het wachtwoord opnieuw gevraagd. De chatbots en het doorsturen per e-mail kunnen niet om een wachtwoord vragen — verwijder eerst de beveiliging of upload het bestand in de app.

## Overboekingen tussen je eigen rekeningen

Als je geld van de ene eigen rekening naar de andere overmaakt (bijvoorbeeld van je betaalrekening naar je spaarrekening) en beide afschriften importeert, zou hetzelfde geld anders twee keer verschijnen: als uitgave op de ene rekening en als inkomst op de andere.

Bij het importeren van het tweede afschrift toont het voorbeeld een sectie **"Lijkt op overboekingen tussen je rekeningen"**. Elke kaart toont het bedrag, de regel uit dit afschrift en de bijpassende transactie die al in je andere rekening is geïmporteerd, plus hoe zeker de match is.

- Kaarten met **Zekere match** (dezelfde dag, of een omschrijving zoals "eigen rekening") zijn standaard geaccepteerd; kaarten met **Mogelijke match** wachten op jou.
- Tik op **Accepteren** om het paar als één overboeking op te slaan, of op **Negeren** om de regel gewoon te importeren.
- Geaccepteerde regels zijn in de lijst gemarkeerd met **Wordt opgeslagen als overboeking** en tellen niet mee als uitgaven of inkomsten.

Na de import staat de overboeking onder **Portemonnee → Overboekingen** en vervangt ze de bijpassende transactie op de andere rekening. Alleen bedragen in dezelfde valuta worden gekoppeld. **Ongedaan maken** van die import zet alles terug.

## Eerdere imports & ongedaan maken

De sectie **Eerdere imports** onder aan **Instellingen → Transacties importeren** toont de laatste 20 imports — bron, datum en aantal rijen.

Om een recente import ongedaan te maken, tik op de **pijl voor ongedaan maken** (↩) aan de rechterkant. Alle transacties van die import worden verwijderd en de dedup-vergrendeling wordt opgeheven zodat je hetzelfde bestand schoon opnieuw kunt importeren.

- Ongedaan maken is beschikbaar binnen **30 dagen** na de oorspronkelijke import.
- Imports ouder dan 30 dagen tonen de knop voor ongedaan maken niet.

## Zie je je bank niet?

Onder aan **Instellingen → Transacties importeren** staat een kaart **"Zie je je bank niet?"**. Tik erop, voer de naam van de bank in en voeg een voorbeeldafschrift toe. Je verzoek gaat rechtstreeks naar ons team.

## Codering

Voor CSV-bestanden detecteert de app automatisch UTF-8 en Windows-1250 (gangbaar voor Poolse bankexports). PDF-afschriften worden direct gelezen — geen keuze voor codering nodig.

## Overstappen van een andere app?

Onder **Instellingen → Transacties importeren** staat een aparte kaart **'Overstappen van een andere app?'** met Monefy, Wallet by BudgetBakers en Money Manager / 1Money.

Exporteer je geschiedenis uit de oude app, kies hier de bijbehorende regel, en je transacties gaan mee — **samen met je categorieën**. Een categorie die je daar had en die hier nog niet bestaat, wordt voor je aangemaakt, zodat je geschiedenis geordend aankomt in plaats van als één ongedifferentieerde hoop.

Overboekingen tussen je eigen rekeningen in de oude app worden overgeslagen: dat zijn geen uitgaven, en importeren zou ze dubbel tellen.

Staat jouw app er niet bij? Gebruik **Automatisch detecteren** bovenaan — onbekende exportformaten worden automatisch geanalyseerd en importeren meestal toch prima.

---

*Zie ook: [Uitgaven & inkomsten](./03-expenses-and-income.md) | [Portemonnee & wissel](./10-wallet-and-exchange.md) | [Instellingen](./11-settings.md)*

## Het rapport na een import

Brengt een import een echte periode geschiedenis mee (tien uitgaven of meer), dan opent de app een kort rapport in plaats van een simpele ‘klaar’-melding:

- **Gemiddeld uitgegeven per maand** en de periode van het afschrift.
- **Waar je geld heen ging** — je belangrijkste categorieën, met bedragen en aandelen.
- **Gevonden abonnementen** — afschrijvingen van hetzelfde bedrag bij dezelfde begunstigde met een vaste tussenpoos, maandelijks of wekelijks, die je nog niet volgt.
- **Voorgestelde maandbudgetten** — voor je grootste categorieën zonder budget, op basis van je gemiddelde maanduitgaven, naar boven afgerond.
- **Mogelijke dubbele afschrijvingen** — dezelfde begunstigde en hetzelfde bedrag een dag uit elkaar. Vaak zijn het twee echte aankopen, dus ze worden alleen getoond en nooit verwijderd — even nakijken bij je bank loont.
- **Waar je het meest uitgeeft** — je grootste winkels.

Alle voorstellen staan al aangevinkt. Tik op **Selectie instellen** om die budgetten in één keer aan te maken en die abonnementen te volgen, vink eerst uit wat je niet wilt, of tik op **Niet nu**. Er wordt niets aangemaakt tot je tikt. Bedragen staan in je weergavevaluta.
