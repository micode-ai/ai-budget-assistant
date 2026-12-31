# Tableau de bord

> Votre centre de commande financier. Consultez l'etat de votre budget, vos revenus, vos depenses et vos soldes de portefeuille en un coup d'oeil, avec des actions rapides pour ajouter des depenses en un seul appui. Vous pouvez afficher ou masquer des sections individuelles depuis [Parametres](./11-settings.md) → Widgets du tableau de bord.

## Apercu

Le Tableau de bord est le premier ecran que vous voyez apres vous etre connecte. Il affiche le contexte de votre compte actuel et les indicateurs financiers cles du mois en cours.

![Tableau de bord avec actions rapides et apercu du budget](../img/home-1.jpg)

## Changer de compte

Dans le coin superieur gauche, appuyez sur le nom du compte (par ex. **Famille**) pour ouvrir le menu deroulant **Changer de compte**. Vous pouvez basculer entre vos comptes Personnel, Partage et Professionnel. Toutes les donnees du Tableau de bord se mettent a jour pour refleter le compte selectionne.

À côté du nom du compte se trouve une **pastille de devise** séparée (par ex. `zł`) — appuyez dessus pour changer instantanément la devise d'affichage.

## Actions rapides

Les actions rapides sous l'en-tête forment une grille de raccourcis en un seul appui vers les tâches les plus courantes. Lorsqu'il y a plus d'actions que l'écran ne peut en afficher sur une ligne, elles passent à la ligne suivante afin que toutes les actions restent visibles.

Actions disponibles :

| Action | Description |
|---|---|
| **Ajouter une depense** | Ouvre le formulaire de saisie manuelle de dépense |
| **Scanner un recu** | Ouvre l'appareil photo pour photographier un reçu et en extraire les informations par IA |
| **Saisie vocale** | Décrivez votre dépense naturellement par voix |
| **Revenu par voix** | Décrivez votre revenu naturellement par voix (masqué par défaut) |
| **Scanner une facture** | Photographiez une facture pour enregistrer un revenu (masqué par défaut) |
| **Change** | Ouvre le formulaire de change de devises |
| **Convertisseur** | Ouvre le convertisseur de devises |
| **Virements** | Ouvre le formulaire de virement entre portefeuilles |

Vous pouvez personnaliser cette barre : allez dans **Paramètres → Widgets du tableau de bord**, ouvrez la section **Actions rapides**, activez ou désactivez n'importe quelle action, et faites glisser les poignées pour les réordonner. **Revenu par voix** et **Scanner une facture** sont masqués par défaut — activez-les là si vous enregistrez vos revenus par voix ou en scannant des factures.

## Pour vous

Parfois, une carte **Pour vous** apparaît en haut du tableau de bord (sur ordinateur, dans la colonne de droite). Elle propose une fonction que vous n'avez pas encore essayée et qui correspond à ce que vous faites déjà — par exemple, si vous scannez des tickets, elle peut vous indiquer la vérification des prix du ticket.

- Touchez la carte ou **Essayer** pour ouvrir la fonction. Une fois ouverte, la carte disparaît.
- Touchez **Plus tard** pour masquer cette suggestion pendant un mois.
- Après une suggestion, la suivante attend quelques jours, pour que la carte ne soit jamais insistante.
- Quand rien ne correspond, il n'y a pas de carte.

La suggestion est calculée sur votre appareil à partir de vos propres données ; rien n'est envoyé nulle part. Pour la désactiver, ouvrez **Paramètres → Widgets du tableau de bord** et désactivez **Pour vous**.

## Santé Financière

Le widget **Santé Financière** affiche un score unique de 0 à 100 résumant votre santé financière globale pour le mois en cours :

- **Vert (70–100)** — finances en excellente forme
- **Jaune (40–69)** — certains domaines nécessitent une attention
- **Rouge (0–39)** — problèmes importants détectés

La jauge circulaire en haut à droite de la carte se remplit proportionnellement à votre score. Appuyez sur la carte pour ouvrir un détail avec quatre composantes :

| Composante | Pts max | Description |
|---|---|---|
| Respect du budget | 25 | % des budgets actifs ne dépassant pas la limite |
| Taux d'épargne | 25 | Cartographie votre % d'épargne mensuelle linéairement (0% → 0 pts, 20%+ → 25 pts) |
| Avancement des objectifs | 25 | % des objectifs d'épargne actifs en bonne voie |
| Santé des dettes | 25 | Réduite selon la part de la somme restant due qui est en retard — une grosse dette en retard pèse plus qu'une petite |

> **« Pas assez de données »** s'affiche lorsque moins de deux composantes ont des données (p. ex., un nouveau compte sans budgets, objectifs, dettes ou revenus).

Le score est calculé entièrement sur l'appareil — aucune connexion Internet ni appel IA requis.

## Widget Gamification

Sous les actions rapides, une carte compacte de gamification affiche votre progression :

- **Niveau** — votre niveau actuel accompagne d'une barre de progression XP (par ex. **Niveau 4 — 65/100 XP**)
- **Serie** — le nombre de jours consecutifs de suivi, avec un emoji flamme lorsque la serie est active ou un emoji flocon de neige lorsqu'elle est interrompue

Appuyez sur le widget pour ouvrir l'ecran complet des **Succes**, ou vous pouvez parcourir vos badges, consulter votre progression et decouvrir de nouveaux succes a debloquer.

> **Astuce :** Maintenez votre serie en ajoutant au moins une transaction chaque jour !

## Carte de budget mensuel

- Affiche vos depenses actuelles par rapport a votre budget mensuel (par ex. **2 846,83 zl sur 20 000,00 zl**)
- Barre de progression avec code couleur : vert (sous controle), jaune (approche de la limite), rouge/orange (proche ou au-dela du budget)
- Affiche le **pourcentage utilise** (par ex. 86 % utilise)
- Appuyez sur la carte pour accéder à l'onglet **Plan** pour plus de détails

> **Note :** Si aucun budget mensuel n'est defini, vous verrez une indication pour en creer un.

## Revenus et depenses

![Tableau de bord defilant — revenus, depenses, portefeuille](../img/home-2.jpg)

Une carte combinee affichant vos totaux mensuels cote a cote :

- **Revenus** (gauche, vert) — votre revenu total du mois en cours (par ex. **+2 482,52 $**). Appuyez pour acceder a l'onglet **Transactions** (vue Revenus)
- **Depenses** (droite) — vos depenses totales du mois en cours (par ex. **-4 838,99 $**). Appuyez pour acceder a l'onglet **Transactions** (vue Depenses)

Si votre compte a un **Mois financier** (par exemple à partir du jour de paie, le 10), les deux totaux couvrent cette période — du 10 octobre au 9 novembre au lieu du mois civil — et les dates s'affichent au-dessus.

## Benefice net

Sous les cartes de revenus et de depenses, le widget **Benefice net** indique combien d'argent vous avez reellement economise ou perdu ce mois-ci, et suit la tendance des 6 derniers mois sous forme de graphique en courbes :

- **Benefice net du mois en cours** — affiche au-dessus du graphique en vert (positif) ou en rouge (negatif)
- **Tendance sur 6 mois** — graphique en courbes du benefice net mensuel (revenus − depenses) des 6 derniers mois
- Appuyez sur un point de donnees pour voir la valeur exacte de ce mois

> **Formule :** Benefice net = Revenus totaux − Depenses totales (tous deux convertis dans votre devise de base)

Avec un **Mois financier** défini, chaque point correspond à une telle période (du 10 au 9, par exemple) au lieu d'un mois civil.

## Capital net

Le widget **Capital net** affiche votre patrimoine total sur tous vos portefeuilles de devises, converti dans votre devise de base :

- **Capital net total** — somme de tous les soldes du portefeuille convertis dans la devise des parametres, en vert (positif) ou en rouge (negatif)
- **Ventilation par devise** — le solde actuel de chaque devise est liste en dessous du total

> **Note :** Le widget Capital net n'apparait qu'apres avoir defini vos soldes initiaux de portefeuille. Consultez [Portefeuille et change](./10-wallet-and-exchange.md) pour les configurer.

## Carte Fat Finder

Sous la section des dettes, la carte **Fat Finder** affiche un resume de votre audit mensuel de depenses :

- **Economies potentielles totales** — combien vous pourriez economiser par mois
- **3 principaux constats** — liste rapide avec des points de gravite et les montants d'economies
- **Voir le rapport complet** — appuyez pour ouvrir l'ecran detaille du Fat Finder

Cette carte necessite un **abonnement Pro ou Business**. Les utilisateurs du plan gratuit voient une invitation a passer a un plan superieur.

> Voir [Fat Finder](./19-fat-finder.md) pour le guide complet de la fonctionnalite.

## Calendrier

Le widget **Calendrier** affiche une grille mensuelle avec des points colorés indiquant les jours avec des transactions :

- **Point vert** — un revenu a été enregistré ce jour-là
- **Point rouge** — une dépense a été enregistrée ce jour-là
- **Aujourd'hui** est mis en évidence par un cercle orange
- **Navigation par mois** — flèches gauche/droite pour changer de mois

Sous la grille du calendrier, un résumé s'affiche :

- **Revenus** — revenus totaux du mois sélectionné (convertis dans la devise de base)
- **Dépenses** — dépenses totales du mois sélectionné
- **Bénéfice net** — revenus moins dépenses, vert si positif, rouge si négatif

Appuyez sur **Appuyez pour voir les détails** pour ouvrir l'écran complet du Calendrier avec trois onglets :

| Onglet | Contenu |
|---|---|
| **Catégories** | Répartition des revenus et dépenses par catégories — chaque ligne affiche l'icône de la catégorie, le nom, le pourcentage et le montant. Bénéfice net en bas |
| **Comptes** | Solde actuel de chaque portefeuille de devise avec pourcentage du total |
| **Transactions** | Liste chronologique de toutes les transactions du mois. Appuyez sur un jour du calendrier pour filtrer par ce jour ; appuyez à nouveau pour annuler le filtre |

> **Conseil :** Tous les montants dans le Calendrier sont automatiquement convertis dans votre devise de base, pour des totaux précis même avec plusieurs devises.

## Soldes du Portefeuille

- Cartes horizontales defilables affichant votre solde dans chaque devise (par ex. **EUR 16 723,00**, **PLN 2 192,89**, **USD 56...**)
- Appuyez sur **Tout voir** pour acceder a la vue complete du Portefeuille avec des ventilations detaillees
- Si aucun solde n'est defini, vous verrez une invitation a ajouter votre solde initial

## Tirer pour actualiser

Tirez vers le bas n'importe ou sur le Tableau de bord pour actualiser toutes les donnees et synchroniser avec le serveur.

## Votre première semaine

Pendant vos sept premiers jours, l'écran d'accueil affiche une courte carte, **Votre première semaine**, avec l'essentiel, à un toucher chacun :

- Ajoutez votre première dépense
- Scannez un reçu
- Enregistrez un revenu
- Définissez le solde de votre portefeuille
- Créez un budget
- Fixez un objectif d'épargne

Chaque ligne se coche toute seule quand ces données existent vraiment dans l'app — rien à cocher à la main. Une ligne cochée le reste. Touchez une ligne encore ouverte pour aller directement à son écran. La carte disparaît quand tout est fait (avec une courte ligne « tout est prêt »), après les sept jours, ou quand vous touchez **Masquer** (✕). Elle n'est pas montrée aux lecteurs d'un compte partagé, et tant qu'elle est affichée, la suggestion « Pour vous » patiente.

Sous les étapes, une ligne permet d'inviter la personne avec qui vous gérez le budget. Si vous n'avez pas encore de compte partagé, elle vous aide d'abord à en créer un. Elle est facultative et disparaît dès que vous envoyez une invitation.

## FAQ

- **Q : Pourquoi le Tableau de bord affiche-t-il 0 $ partout ?**
  **R :** Vous n'avez pas encore ajoute de depenses ou de revenus. Utilisez les boutons d'actions rapides pour ajouter votre premiere transaction.

- **Q : Puis-je personnaliser ce qui apparait sur le Tableau de bord ?**
  **R :** Oui. Allez dans **Parametres → Widgets du tableau de bord** et activez ou desactivez les sections souhaitees. Vos preferences sont sauvegardees et persistent apres les redemarrages. Vous pouvez également faire glisser les widgets pour les réordonner. La barre d'actions rapides est personnalisable de la même façon — ouvrez la section **Actions rapides** dans Paramètres → Widgets du tableau de bord pour afficher, masquer ou réordonner ses boutons.

---

*Voir aussi : [Depenses et revenus](./03-expenses-and-income.md) | [Portefeuille et change](./10-wallet-and-exchange.md) | [Fat Finder](./19-fat-finder.md) | [Analyses](./06-analytics.md)*

## Masquer les montants

Touchez l'icône en forme d'œil en haut de l'écran d'accueil pour remplacer tous les montants par ••••. Touchez-la de nouveau pour les réafficher. Le choix est conservé sur cet appareil. Dans l'application web de bureau, le même bouton en forme d'œil se trouve dans la barre supérieure, à côté de la cloche d'alertes ; la touche **H** fait la même chose (sauf pendant la saisie dans un champ).
