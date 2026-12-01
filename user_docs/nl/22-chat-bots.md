# Chatbots — Telegram, WhatsApp & Slack

> Beheer je financiën rechtstreeks vanuit Telegram, WhatsApp of Slack. Chat met AI, voeg uitgaven toe, scan bonnen en stuur spraakberichten — zonder de app te openen.

## Overzicht

Verbind je account met **Telegram**, **WhatsApp**, **Slack** of een willekeurige combinatie tegelijk. Alle drie de bots bieden dezelfde functies — gebruik welke messenger je maar wilt.

Om te verbinden: **Instellingen → Chatbots**.

## Je account koppelen

### Telegram
1. Tik op **Telegram verbinden** — er verschijnt een code van 8 tekens (10 minuten geldig)
2. Open Telegram en zoek de bot
3. Stuur `/link JOUW_CODE` (bijv. `/link A3F2B1`)
4. Je ziet "Account succesvol gekoppeld!"

### WhatsApp
1. Tik op **WhatsApp verbinden** — er verschijnen een code en een QR-code
2. Tik op **WhatsApp openen** (het bericht is al ingevuld) of scan de QR-code
3. Stuur `link JOUW_CODE` naar de bot
4. Je ziet "Account succesvol gekoppeld!"

### Slack
1. Tik op **Slack verbinden** — er verschijnt een code van 8 tekens (10 minuten geldig)
2. Open Slack, zoek de **AI Budget Assistant**-app en open er een direct bericht mee
3. Stuur `link JOUW_CODE` (bijv. `link A3F2B1`)
4. Je ziet "Account succesvol gekoppeld!"

> Telegram, WhatsApp en Slack kunnen allemaal tegelijkertijd met hetzelfde account worden verbonden.

## Wat je kunt doen

- **Uitgaven of inkomsten toevoegen**: typ op natuurlijke wijze of gebruik commando's
- **AI-chat**: stel elke financiële vraag — dezelfde AI als in de app
- **Spraakberichten**: spreek je uitgave of vraag in (2 AI-verzoeken per bericht)
- **Bonfoto's**: stuur een foto om automatisch te scannen (2 AI-verzoeken per foto)
- **AI-gebruik controleren**: `/usage`
- **Van account wisselen**: `/account`

## Commando's

| Commando | Wat het doet |
|---|---|
| `/link CODE` | Koppel je messenger aan de app |
| `/expense 50 lunch` | Voeg een uitgave toe |
| `/group 120 pizza` | Voeg een uitgave toe aan een gedeelde groep |
| `/income 3000 salary` | Voeg inkomsten toe |
| `/category expense Food` | Maak een categorie aan |
| `/usage` | Bekijk AI-verzoekgebruik en limieten |
| `/account` | Wissel van actief account |
| `/newchat` | Start een nieuw AI-gesprek |
| `/unlink` | Ontkoppel de bot |
| `/help` | Toon alle commando's |

> In **WhatsApp** en **Slack** werken commando's met of zonder de voorloop-`/`. Je kunt ook gewoon een bedrag en omschrijving typen: `50 lunch`.

## Een uitgave aan een gedeelde groep toevoegen

Stuur `/group 120 pizza` om een uitgave toe te voegen aan een van je gedeelde groepen (in WhatsApp en Slack werkt ook `group 120 pizza`). Zit je in meerdere groepen, dan vraagt de bot welke — kies die uit de lijst. Controleer daarna de kaart: groep, bedrag, omschrijving, *betaald door jou*, *gelijk verdeeld* — en tik op **Bevestigen**, of op **Annuleren** om niets toe te voegen. Jij bent altijd de betaler en de uitgave wordt altijd gelijk verdeeld over alle leden; voor een andere betaler of een andere verdeling voeg je hem toe in de app. Voor een andere valuta zet je die na het bedrag (`/group 25 EUR taxi`): de uitgave wordt tegen de koers van vandaag omgerekend naar de valuta van de groep, en als er geen koers is, meldt de bot dat en voegt hij niets toe. Gearchiveerde groepen worden niet aangeboden, en het kost geen AI-verzoeken.

## Bonnen scannen

1. Maak een foto van een bon en stuur die naar de bot
2. De bot haalt het bedrag, de datum en de verkoper eruit met OCR
3. Als de datum onjuist is, stuur de juiste datum in het formaat `DD.MM.JJJJ`
4. Bevestig om de uitgave toe te voegen, of annuleer

### Gescande regels corrigeren

OCR leest soms een prijs verkeerd, verzint een regel of mist er een. Tik op **✏️ Regels** (in WhatsApp: **✏️ Bewerken → Regels**) en stuur één correctie per bericht:

| Bericht | Wat het doet |
|---|---|
| `3 = 14,69` | zet de prijs van regel 3 |
| `3: Roggebrood` | wijzigt de naam van regel 3 |
| `3 -` | verwijdert regel 3 |
| `+ Brood 5,99` | voegt een regel toe |
| `= 233,98` | corrigeert het bontotaal |

Zowel `14,69` als `14.69` werkt. Na elke correctie stuurt de bot de genummerde lijst opnieuw, met een regel `Regels: … · bontotaal: …` — verschillen die twee, dan is er nog iets verkeerd gelezen. De categorieverdeling wordt opnieuw berekend uit de gecorrigeerde regels, dus corrigeer ook het totaal als je een prijs wijzigt.

Ben je klaar, tik dan op **Uitgave toevoegen** — daarvoor wordt niets opgeslagen, en annuleren gooit alle correcties weg. Alleen de regels en het totaal zijn hier te corrigeren; open de uitgave in de app om de categorie van een regel te wijzigen.

### Tankbon → brandstoflogboek

Is de gescande bon van een tankstation en zijn de liters en de literprijs duidelijk gelezen, dan biedt de bot direct na het opslaan van de uitgave **⛽ Naar brandstoflogboek (je auto)** aan (op WhatsApp heet de knop **⛽ Naar logboek** en staat de auto in het bericht). Tik erop en typ de kilometerstand, bijvoorbeeld `123456`; de tankbeurt wordt voor die auto vastgelegd als volle tank. De auto wordt gekozen zoals in de app: je enige auto, anders die waarvoor je het laatst een tankbeurt vastlegde, anders de enige auto met die brandstof — is het dan nog onduidelijk, dan verschijnt er geen knop. Met **Overslaan** blijft de uitgave zonder tankbeurt; elk ander bericht gaat zoals gewoonlijk naar de chat. Kijkers kunnen geen tankbeurten vastleggen.

## Meerdere accounts

Als je meerdere accounts hebt (bijv. "Persoonlijk" en "Familie"):
- Noem de accountnaam in je bericht: "Toon uitgaven in Familie" — de AI bevraagt dat account alleen voor dit bericht
- Gebruik `/account` om het standaardaccount voor de bot permanent te wisselen

## Kosten van AI-verzoeken

| Actie | Gebruikte AI-verzoeken |
|---|---|
| Tekstbericht / AI-chat | 1 |
| Spraakbericht | 2 |
| Bonfoto | 2 |

Wanneer je limiet is bereikt, laat de bot het je weten in plaats van het verzoek te verwerken. Gebruik `/usage` om resterende verzoeken te controleren.

## Valutaondersteuning

De bot herkent valutasymbolen: ₴ (UAH), $ (USD), € (EUR), zł (PLN), £ (GBP), ₽ (RUB).

**Voorbeelden:** `/expense 50$ lunch` · `50 zł lunch` · `expense 100₴ groceries`

## Grafieken

Vraag de bot om een plaatje van je uitgaven. Stuur `/stats` in Telegram (of `stats` in WhatsApp en in een Slack-privébericht), kies een grafiek en daarna een periode.

| Grafiek | Abonnement |
|---|---|
| Uitgaven over een periode | Gratis |
| Per categorie | Gratis |
| Maand versus maand | Pro |
| Budgetten | Pro |
| Veilig te besteden | Pro |
| Inkomsten en uitgaven (6 maanden) | Pro |
| Top winkels | Pro |
| Uitgavenkalender (een maand per dag) | Pro |
| Categorietrends (laatste 6 maanden) | Pro |
| Aankomende afschrijvingen (30 dagen) | Pro |
| Per lid (gedeelde rekeningen) | Pro |
| Doelen en schulden | Pro |

De grafiekkeuze is gegroepeerd: **Uitgaven**, **Budget & geld** en **Gezin & doelen**. Onder een grafiek zie je de grafieken van de groep en drie groepsknoppen; tik op een groep om te wisselen — de grafiek blijft op het scherm en de periode blijft geselecteerd.

Opmerkingen: de uitgavenkalender toont een maand (deze of de vorige), toekomstige dagen blijven leeg. Categorietrends, aankomende afschrijvingen en doelen en schulden negeren de periode. “Per lid” werkt alleen op gedeelde, zakelijke en reisrekeningen met minstens twee leden. Bij het middelste versleutelingsniveau zijn categorietrends, aankomende afschrijvingen en doelen en schulden ook niet beschikbaar.

**Periodes:** deze week, deze maand, vorige maand, laatste 3 maanden. Een eigen datumbereik is een Pro-functie: vraag erom in de chat, bijv. "toon mijn uitgaven van 1 tot 20 oktober".

**Vraag het in de chat:** je kunt ook schrijven „laat zien waar mijn geld deze maand naartoe ging” — de bot antwoordt en stuurt de grafiek na zijn antwoord.

**Elke grafiek op vraag:** vraag om een grafiek van een project, categorie, winkel of woord („koffie per week als lijn") of van je inkomsten, en de bot stuurt hem als afbeelding. Alleen uitgaven per categorie voor deze week of maand zijn gratis; de rest is Pro.

**Versleuteling:** bij het hoogste versleutelingsniveau zijn er geen grafieken, en bij het middelste niveau ontbreken de grafieken per categorie, budgetten en top winkels (de namen zijn versleuteld).

De cijfers komen uit je eigen gegevens, nooit van de AI. Zijn er geen gegevens voor de periode, dan zegt de bot dat in plaats van een lege grafiek te tekenen. In Slack werken grafieken alleen in privéberichten. Je kunt maximaal 10 grafieken per 10 minuten opvragen.

## Veelgestelde vragen

**V: Kan ik Telegram, WhatsApp en Slack verbinden?**
Ja — het zijn onafhankelijke koppelingen en ze werken allemaal tegelijk.

**V: Welke taal gebruikt de bot?**
De taal uit Instellingen → Weergave.

**V: Heb ik een abonnement nodig om de bots te gebruiken?**
De bots gebruiken AI-verzoeken uit het maandelijkse tegoed van je abonnement. Gebruikers van het gratis abonnement hebben een lagere maandlimiet.

---

*Zie ook: [AI-chat](./07-ai-chat.md) | [Accounts](./09-accounts.md) | [Instellingen](./11-settings.md)*
