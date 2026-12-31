# Planification — Dépense sûre, abordabilité et capture automatique

> Trois outils qui fonctionnent ensemble pour dépenser en toute confiance : un chiffre de budget quotidien en direct, une question de chat « Puis-je me le permettre ? » et la capture automatique des dépenses depuis les notifications bancaires (Android uniquement).

## Dépense sûre aujourd'hui

L'écran d'accueil affiche un nombre de **Dépense sûre** — le montant que vous pouvez dépenser aujourd'hui tout en couvrant toutes vos obligations connues avant la fin du mois.

### Ce qui est inclus

Le nombre est calculé à partir de :
- **Solde du portefeuille** — vos soldes actuels dans toutes les devises, convertis dans votre devise d'affichage.
- **Abonnements à venir** — les abonnements actifs renouvelés avant la fin du mois (depuis le Gestionnaire d'abonnements).
- **Dépenses récurrentes à venir** — dépenses à répétition hebdomadaire, mensuelle ou annuelle dues avant la fin du mois.
- **Contributions aux objectifs** — le montant journalier nécessaire pour maintenir vos objectifs d'épargne sur la bonne voie.
- **Revenus attendus** — si l'application détecte un revenu mensuel régulier (même montant, intervalle de ~30 jours, au moins deux fois dans les 90 derniers jours), il est ajouté comme revenu attendu et la prochaine date de paiement est utilisée comme horizon.

Si votre compte a un **Mois financier** (par exemple à partir du jour de paie, le 10), « fin du mois » signifie la fin de cette période — le 9 — et non la fin du mois civil.

Si vous n'avez jamais défini le solde de votre portefeuille (ni solde initial, ni correction), le portefeuille ne connaît que ce que vous avez saisi, compté à partir de zéro. Dépense possible et la prévision **30 prochains jours** le signalent alors et proposent **Définir le solde** : indiquez ce que vous avez réellement et les deux chiffres partiront d'un argent réel. Sur l'écran d'accueil, le montant lui-même porte la mention **Depuis zéro · solde non défini**, pour que vous le voyiez sans ouvrir le détail.

### Formule

```
Dépense sûre = (Solde + Revenus attendus − Obligations) ÷ Jours restants
```

Le résultat est limité à zéro — vous ne verrez jamais un nombre négatif. Si les obligations dépassent votre solde, le nombre affiche 0 avec une note explicative.

### Ventilation

Appuyez sur le nombre pour ouvrir une feuille de ventilation qui affiche chaque composant : solde du portefeuille, revenus attendus, abonnements à venir, dépenses récurrentes et contributions aux objectifs. Tous les montants sont dans votre devise d'affichage ; une note apparaît si une conversion a utilisé un taux de change approximatif.

### Widget

La Dépense sûre est disponible en tant que widget d'écran d'accueil. Vous pouvez l'afficher ou le masquer dans **Paramètres → Widgets**.

## Puis-je me le permettre ? (Oracle d'abordabilité)

Posez à l'IA des questions comme « Puis-je me permettre un vol à 200 € ? » ou « Puis-je acheter un nouvel ordinateur portable pour 3500 zł ? ». Le chat utilise le même moteur que la Dépense sûre pour donner une réponse déterministe oui ou non — l'IA ne fait que narrer le verdict, elle ne devine jamais.

Réponses possibles :
- **Oui** — le montant est dans le budget sûr d'aujourd'hui.
- **Oui, mais juste** — cela tient dans votre solde disponible mais en utilise la majeure partie.
- **Non** — cela dépasse vos fonds disponibles.
- **Oui, mais retarde un objectif** — abordable, mais votre objectif d'épargne « X » est décalé d'environ N jours.
- **Attendez le jour de paie** — abordable après l'arrivée de vos prochains revenus attendus (la date suggérée est affichée).

## Liste d’envies avec délai d’attente

Vous avez envie de quelque chose sans en être sûr ? Mettez-le dans la **Liste d’envies** et laissez-vous du temps avant d’acheter. Elle s’ouvre depuis l’onglet **Analyses**, dans la rangée d’outils à côté du Simulateur de scénarios.

1. Touchez **Ajouter une envie**, saisissez ce que vous voulez, son prix et la devise.
2. Choisissez un délai : **24 heures**, **7 jours**, **30 jours** ou **Personnalisée** (1 à 365 jours), puis touchez **Lancer l’attente**.
3. Pendant l’attente, l’élément affiche le temps restant et une remarque neutre issue du calcul Dépense sûre — par exemple « Tient dans ce que vous pouvez dépenser aujourd’hui sans risque » ou « Plus que ce qui reste ce mois-ci ». La remarque informe ; la décision vous appartient.
4. À la fin de l’attente, vous recevez une notification et l’élément passe dans **Prêt à décider**. Touchez **Acheter** pour ouvrir le formulaire de dépense habituel prérempli (rien n’est enregistré tant que vous ne l’avez pas enregistré), ou **Renoncer** si vous n’en voulez plus.

**Économisé en attendant** additionne les prix des choses auxquelles vous avez renoncé, séparément pour chaque devise. C’est une estimation — vous ne les auriez peut-être jamais achetées — et non de l’argent réellement déplacé. **Supprimer** retire une envie sans la compter.

La liste d’envies est personnelle : dans un compte partagé, les autres membres ne voient pas vos envies. Les lecteurs ne peuvent pas ajouter ni modifier d’envies.

## Capture automatique Android

Sur Android, l'application peut créer automatiquement une dépense à partir des notifications push de votre banque — pour ne manquer aucune transaction même lorsque vous n'êtes pas dans l'application.

### Comment l'activer

1. Allez dans **Paramètres → Importer des transactions → Capture automatique (Android)**.
2. Lisez la note de confidentialité et appuyez sur **Activer**.
3. L'application ouvre les paramètres d'accès aux notifications du système. Trouvez **AI Budget Assistant** dans la liste et activez-le.
4. Revenez à l'application — le statut affiche **Autorisation accordée**.

### Confidentialité

Le texte des notifications est traité **uniquement sur votre appareil**. Le nom du marchand, le montant et la devise sont extraits localement ; seule la dépense résultante est synchronisée avec le serveur — le texte brut de la notification n'est jamais envoyé nulle part.

### Banques prises en charge (Europe)

La capture automatique fonctionne avec les notifications des principales banques de détail à travers l'Europe. Pays pris en charge : Pologne (PKO BP, mBank, Pekao, ING, Millennium, Santander, Alior, BNP Paribas, Crédit Agricole, Nest Bank), Allemagne/Autriche (Deutsche Bank, Commerzbank, DKB, ING-DiBa, Sparkasse, George/Erste), France (BNP Paribas, Crédit Agricole, Boursorama, Société Générale), Espagne (BBVA, Santander, CaixaBank, Bankinter), Pays-Bas (ING, Rabobank, ABN AMRO, bunq), Ukraine (PrivatBank, monobank, Oschadbank) et Russie (Sberbank, Tinkoff, Alfa-Bank). Les néobanques transfrontalières Revolut et N26 sont également prises en charge. La liste complète est affichée sur l'écran de capture automatique.

**Note sur les catégories :** Pour les banques hors de Pologne, il est possible qu'aucune catégorie ne soit suggérée automatiquement. La dépense sera enregistrée sans catégorie et vous pourrez la corriger manuellement — l'application apprend de vos corrections.

### Déduplication et réconciliation entre sources

Si une notification est livrée plus d'une fois, ou si vous importez également la même transaction depuis un CSV bancaire, l'application déduplique automatiquement. Chaque notification capturée reçoit une empreinte unique ; les doublons sont silencieusement supprimés.

L'application réconcilie également les notifications capturées avec les dépenses ajoutées par d'autres voies :

- **Même devise :** si vous enregistrez ensuite le même paiement manuellement ou via un bot, l'application conserve automatiquement l'enregistrement le plus complet et supprime l'ébauche de notification. Aucune action n'est nécessaire.
- **Scan de reçu :** si vous scannez le reçu d'un paiement que l'application a déjà capturé depuis une notification bancaire (même montant, dans la journée), une suggestion de fusion apparaît dans le fil d'alertes — même si la banque et le reçu nomment le magasin différemment (« ZABKA Z5712 » et « Żabka »). Appuyez dessus pour fusionner : les articles et la photo du reçu rejoignent l'enregistrement conservé.
- **Notification après le reçu :** si la notification bancaire arrive après l'enregistrement de l'achat, et que le magasin, le montant et la devise sont identiques (à un jour près), l'application la fusionne elle-même avec votre enregistrement. Un second achat réel du même montant est conservé. Si le magasin porte un autre nom, une suggestion de fusion apparaît.
- **Devise différente :** parfois le même achat apparaît dans deux devises — par exemple, une carte débitée en euros tandis que la notification bancaire affiche le montant en zlotys. L'application ne peut pas fusionner ces enregistrements automatiquement (les montants diffèrent), elle affiche donc une suggestion dans le fil d'alertes. Appuyez sur l'alerte pour ouvrir l'écran de fusion, choisissez quel enregistrement conserver et confirmez. Vous pouvez également fusionner directement depuis l'écran de prévisualisation d'importation si une ligne porte la mention « Peut-être déjà présent dans une autre devise ».

### Vérifier les captures

L’application vous signale chaque paiement qu’elle enregistre. Si elle est ouverte, le message **Paiement enregistré** s’affiche en bas ; si elle est en arrière-plan, vous recevez une notification silencieuse (si les notifications sont autorisées, sinon le message attend que vous ouvriez l’application). Appuyez dessus pour ouvrir la dépense et vérifier ou corriger le montant, le marchand et la catégorie.

### Android uniquement

La capture automatique est une fonctionnalité Android. Sur iOS et le web, cette section n'apparaît pas. Une alternative pour iOS est de scanner une photo de reçu via la fonctionnalité de capture de reçus existante.
