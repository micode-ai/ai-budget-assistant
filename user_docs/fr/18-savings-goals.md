# Objectifs d'epargne

> Definissez un objectif financier et l'IA elaborera un plan personnalise — avec des contributions mensuelles, des plafonds de depenses par categorie et des points de controle pour vous maintenir sur la bonne voie.

## Apercu

La fonctionnalite **Objectifs d'epargne** vous permet de definir des cibles comme "Economiser 20 000 PLN d'ici l'ete prochain". L'IA analyse vos revenus, depenses et habitudes de consommation des 3 derniers mois, puis genere un plan etape par etape pour vous aider a atteindre votre objectif.

## Comment y acceder

- Naviguez vers **Objectifs** depuis l'ecran d'accueil ou les parametres
- La liste des objectifs affiche tous vos objectifs actifs, en pause, accomplis et echoues

## Creer un objectif

1. Appuyez sur le bouton **+** sur l'ecran des Objectifs
2. Remplissez le formulaire :
   - **Nom de l'objectif** — par ex. "Fonds vacances", "Epargne de precaution"
   - **Montant cible** — le montant que vous souhaitez economiser
   - **Devise** — selectionnez parmi USD, EUR, PLN, GBP, UAH, RUB, BYN
   - **Echeance** — choisissez une date cible ou utilisez les boutons de selection rapide : 3 mois, 6 mois, 1 an, 2 ans
3. Appuyez sur **Creer l'objectif**

L'IA genere automatiquement un plan d'epargne apres la creation. Cela consomme **2 requetes IA** de votre quota mensuel.

## Plan de l'IA

Apres la creation d'un objectif, l'IA genere un plan detaille comprenant :

### Montants de contribution

- **Contribution mensuelle** — combien mettre de cote chaque mois
- **Contribution hebdomadaire** — ventile en montants hebdomadaires

### Evaluation de faisabilite

L'IA evalue le realisme de votre objectif :

| Evaluation | Signification |
|---|---|
| **Facile** | Realisable avec des changements minimes de style de vie |
| **Modere** | Necessite quelques ajustements de depenses |
| **Difficile** | Necessite des reductions significatives des depenses actuelles |
| **Irrealiste** | Tres improbable sans changements majeurs de revenus ou de depenses |

### Plafonds de depenses par categorie

Un tableau montrant pour chaque categorie de depenses :
- **Actuel** — votre depense mensuelle moyenne
- **Suggere** — la limite recommandee par l'IA
- **Economies** — combien vous economiseriez par mois

### Points de controle

Une frise chronologique visuelle avec 3 a 5 jalons :
- Chaque point de controle comporte une **date**, un **montant cible** et un **libelle**
- Les points de controle atteints affichent une coche verte
- Vous aide a verifier si vous etes dans les temps

### Resume

Une breve explication textuelle du plan avec des conseils concrets adaptes a vos habitudes de depenses.

## Suivi de la progression

L'ecran de detail de l'objectif affiche :

- **Barre de progression** — pourcentage du montant cible epargne
- Indicateur **En bonne voie / En retard**
- **Date d'achevement prevue** — quand vous atteindrez l'objectif a votre rythme actuel
- **Montant mensuel necessaire** — combien vous devez encore epargner par mois
- **En retard de** — de combien vous etes en retard sur le calendrier (le cas echeant)

## Historique des dépôts

Chaque fois que vous appuyez sur **Ajouter des fonds**, l'application enregistre le dépôt comme une entrée distincte dans l'historique. L'écran de détail de l'objectif affiche une section **Historique des dépôts** sous la barre de progression, avec :

- Le montant déposé et la devise de l'objectif
- La date de chaque dépôt
- Une note pour les dépôts effectués via le chat IA (« AI update »)

L'historique commence à partir de la première utilisation de « Ajouter des fonds ». Les modifications manuelles précédentes ne sont pas reprises rétroactivement. Jusqu'à 20 dépôts les plus récents sont affichés.

## Gerer les objectifs

- **Mettre a jour le montant** — ajustez votre montant epargne actuel au fur et a mesure
- **Modifier l'objectif** — changez le nom, le montant cible ou l'echeance
- **Mettre en pause / Reprendre** — suspendez temporairement un objectif
- **Regenerer le plan** — obtenez un nouveau plan de l'IA base sur les donnees de depenses actualisees (coute 2 requetes IA)
- **Supprimer** — supprimez definitivement un objectif

## Statuts des objectifs

| Statut | Signification |
|---|---|
| **Actif** | L'objectif est en cours |
| **En pause** | Temporairement suspendu |
| **Accompli** | Montant cible atteint |
| **Echoue** | L'echeance est passee sans atteindre l'objectif |

## Cout en IA

| Action | Requetes IA |
|---|---|
| Creer un objectif (generation du plan incluse) | 2 |
| Regenerer le plan | 2 |
| Consulter les objectifs / la progression | Gratuit |

## FAQ

- **Q : L'IA met-elle a jour le plan automatiquement ?**
  **R :** Non. Le plan est genere une seule fois lors de la creation de l'objectif. Appuyez sur **Regenerer le plan** pour obtenir un plan actualise base sur vos dernieres donnees de depenses.

- **Q : Puis-je avoir plusieurs objectifs en meme temps ?**
  **R :** Oui, vous pouvez creer autant d'objectifs que vous le souhaitez. Chaque objectif est suivi independamment.

- **Q : Comment l'IA connait-elle mes habitudes de depenses ?**
  **R :** Elle analyse votre historique de depenses et de revenus des 3 derniers mois dans le compte actuellement selectionne.

- **Q : Mes donnees d'objectifs sont-elles partagees avec d'autres ?**
  **R :** Les objectifs sont lies a votre compte. Sur les comptes partages, les autres membres ayant acces peuvent voir les objectifs.

---

*Voir aussi : [Chat IA](./07-ai-chat.md) | [Budgets](./05-budgets.md) | [Fat Finder](./19-fat-finder.md)*

---

## Autonomie du fonds d'urgence

L'écran Objectifs et l'accueil affichent l'**autonomie du fonds d'urgence** : votre solde divisé par vos dépenses mensuelles habituelles sur les derniers mois complets. C'est une estimation approximative. Touchez la carte pour voir le détail et créer en un geste un objectif de 3 ou 6 mois.
