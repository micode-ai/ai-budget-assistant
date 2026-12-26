# Dettes et Prets

> Suivez l'argent que vous pretez et empruntez. Voyez qui vous doit et a qui vous devez, enregistrez les remboursements et surveillez les echeances — le tout integre a vos depenses et revenus.

## Apercu

La fonctionnalite «Dettes et Prets» vous permet de suivre deux types d'obligations financieres :

![Écran Dettes et Prêts avec l'argent prêté et emprunté](../img/debts.jpg)

- **Argent prete** — argent que vous avez donne a quelqu'un (enregistre comme depense avec indicateur de dette)
- **Argent emprunte** — argent que quelqu'un vous a donne (enregistre comme revenu avec indicateur de dette)

Les remboursements fonctionnent de la meme maniere :
- Quand quelqu'un vous **rembourse** — c'est enregistre comme revenu lie a la depense de dette originale
- Quand **vous remboursez** — c'est enregistre comme depense liee au revenu de dette original

Le statut de la dette est calcule automatiquement :
- **Active** — il reste un solde impaye
- **Payee** — la dette a ete entierement remboursee
- **En retard** — la date d'echeance est passee et le solde est toujours impaye

## Creer une dette

Le moyen le plus rapide d'ajouter une dette est depuis l'ecran **Dettes et Prets** :

1. Ouvrez l'ecran **Dettes et Prets** (depuis le widget du Tableau de bord ou les Parametres)
2. Appuyez sur le bouton **+** dans le coin inferieur droit
3. Choisissez **Preter de l'argent** ou **Emprunter de l'argent**
4. Remplissez le montant, la description, le nom du contact et la date d'echeance optionnelle
5. Appuyez sur **Enregistrer**

Vous pouvez egalement creer des dettes manuellement depuis les formulaires de depenses ou de revenus (voir ci-dessous).

## Preter de l'argent

### Etape par etape

1. Allez dans **Transactions** et appuyez sur le bouton **+**
2. Selectionnez **Saisie manuelle**
3. Entrez le **montant** que vous pretez
4. Entrez une **description** (ex. «Pret a Jean»)
5. Activez l'interrupteur **J'ai prete de l'argent**
6. Entrez le **nom du contact** — a qui vous pretez
7. Optionnellement, definissez une **date d'echeance** — quand vous attendez le remboursement
8. Appuyez sur **Enregistrer la depense**

La depense sera marquee comme dette et apparaitra dans l'ecran Dettes et Prets.

> **Note :** Le montant affecte votre solde comme une depense reguliere (argent sortant).

## Emprunter de l'argent

### Etape par etape

1. Allez dans **Transactions**, basculez vers l'onglet **Revenus** et appuyez sur **+**
2. Entrez le **montant** que vous empruntez
3. Entrez une **description** (ex. «Emprunt aupres de Marie»)
4. Activez l'interrupteur **J'ai emprunte de l'argent**
5. Entrez le **nom du contact** — a qui vous empruntez
6. Optionnellement, definissez une **date d'echeance** — quand vous devez rembourser
7. Appuyez sur **Enregistrer le revenu**

Le revenu sera marque comme dette et apparaitra dans l'ecran Dettes et Prets.

> **Note :** Le montant affecte votre solde comme un revenu regulier (argent entrant).

## Enregistrer un remboursement

### Quand quelqu'un vous rembourse (pour l'argent prete)

1. Ouvrez la **depense** originale (le pret que vous avez accorde)
2. Appuyez sur **Enregistrer un remboursement**
3. Vous serez redirige vers un formulaire de nouveau revenu pre-rempli avec le nom du contact et la devise
4. Entrez le **montant du remboursement** (peut etre partiel)
5. Appuyez sur **Enregistrer le revenu**

### Quand vous remboursez (pour l'argent emprunte)

1. Ouvrez le **revenu** original (le pret que vous avez recu)
2. Appuyez sur **Enregistrer un remboursement**
3. Vous serez redirige vers un formulaire de nouvelle depense pre-rempli avec le nom du contact et la devise
4. Entrez le **montant du remboursement** (peut etre partiel)
5. Appuyez sur **Enregistrer la depense**

> **Astuce :** Vous pouvez enregistrer plusieurs remboursements partiels. Le solde restant se met a jour automatiquement.

## Ecran Dettes et Prets

Accedez a l'ecran Dettes et Prets depuis **Parametres > Dettes et Prets** ou en appuyant sur le widget de dettes sur le Tableau de bord.

### Cartes de resume

En haut de l'ecran, deux cartes affichent :
- **On vous doit** — montant total restant que les autres vous doivent (vert)
- **Vous devez** — montant total restant que vous devez (rouge)

Les montants sont automatiquement convertis dans votre devise de base aux taux de change actuels.

### Onglets

Basculez entre deux vues :
- **Argent prete** — dettes ou vous avez prete de l'argent a d'autres
- **Argent emprunte** — dettes ou vous avez emprunte de l'argent

### Filtres

Filtrez les dettes par statut :
- **Toutes** — afficher toutes les dettes
- **Actives** — uniquement les dettes avec solde impaye
- **En retard** — uniquement les dettes en retard
- **Payees** — uniquement les dettes entierement remboursees

### Carte de dette

Chaque dette affiche :
- **Nom du contact** — avec qui la dette est liee
- **Description** — la raison de la dette
- **Badge de statut** — Active (bleu), En retard (rouge) ou Payee (vert)
- **Montant original** — le montant initial de la dette dans la devise d'origine
- **Montant restant** — combien reste a payer
- **Barre de progression** — indicateur visuel de la progression du remboursement (pourcentage)
- **Date d'echeance** — quand la dette est due (si definie)

Appuyez sur une carte de dette pour voir les details complets de la depense ou du revenu et enregistrer des remboursements.

## Paiements échelonnés (BNPL)

Un achat payé en plusieurs fois — Klarna, PayPo, un crédit à 0 % — peut être suivi comme **paiement échelonné**. La carte **Paiements échelonnés** se trouve sur l’écran Dettes et Prêts, sous les cartes de synthèse.

1. Touchez **Ajouter un plan** sur la carte (ou **+** → **Paiement échelonné**)
2. Saisissez le marchand ou un nom, le montant total, la devise et le nombre d’échéances
3. Choisissez la fréquence (tous les N mois ou semaines) et la date de la première échéance
4. Choisissez éventuellement une catégorie, puis touchez **Créer le plan**

Rien n’est enregistré à la création. Chaque ligne indique combien d’échéances sont payées, le montant et la date de la suivante et ce qui reste ; l’en-tête de la carte indique ce qui est dû dans les 30 prochains jours.

Ouvrez un plan pour voir tout l’échéancier. **Payer la prochaine échéance** la marque payée et l’enregistre comme dépense à la date du jour, dans la catégorie du plan. **Annuler le plan** ignore les échéances non payées ; les dépenses déjà enregistrées restent. Les lecteurs d’un compte partagé voient les plans sans pouvoir les modifier. Les échéances reçoivent les mêmes rappels que les dettes — 3 jours avant et le lendemain de la date — et toucher le rappel ouvre le plan. Sur ordinateur, le plan et le formulaire s’ouvrent dans une fenêtre au-dessus de l’écran des dettes.

**Corriger une erreur.** **Annuler** sur la dernière échéance payée la remet impayée et supprime la dépense enregistrée ; si vous avez modifié cette dépense depuis, vous choisissez de la conserver ou non. **Modifier le plan** change le nom, la catégorie ainsi que les dates et montants des échéances impayées ; le total du plan suit les montants et les échéances payées restent verrouillées. Quand vous supprimez une dépense issue d’une échéance, l’application propose de la rouvrir ; c’est aussi possible plus tard depuis le plan.

**Solde anticipé.** Si vous avez payé les échéances restantes en un seul virement, ouvrez le plan et touchez **Solder le reste**. Le montant reprend ce qui reste dû ; modifiez-le en cas de remise ou de frais, vérifiez la date et touchez **Enregistrer le solde**. Une seule dépense est enregistrée, toutes les échéances impayées passent à payées et le plan est clôturé, les rappels s’arrêtent. Si une dépense de ce montant est déjà enregistrée (un virement importé, par exemple), sélectionnez-la et touchez **Lier et clôturer le plan** : rien n’est compté deux fois. **Annuler** sur la dernière échéance du solde les rouvre toutes ; une dépense liée est conservée. Seul le reste complet peut être soldé en une fois.

## Prêts bancaires et crédits immobiliers

Un crédit immobilier, auto ou à la consommation a son propre écran **Prêts et crédits immobiliers** : via le bouton de l’écran des dettes et prêts ou via **Toutes les fonctionnalités**.

1. Touchez **Ajouter un prêt**
2. Saisissez le nom, le montant, la devise, le taux annuel, la durée en mois, la date de déblocage et le jour de paiement
3. Facultatif, le **libellé du paiement à la banque** : les dépenses dont le commerçant ou la description le contient marquent les échéances comme payées

Vous voyez le reste à rembourser, la part remboursée, les intérêts payés, la prochaine échéance, la date de fin et le tableau complet. Saisissez un **versement en plus chaque mois** pour voir de combien le prêt se terminerait plus tôt et les intérêts économisés.

**Si votre taux change**, ouvrez le prêt et, sous **Changements de taux**, saisissez le nouveau taux et la date à partir de laquelle il s’applique, indiquez si la banque garde la durée ou la mensualité, puis touchez **Le taux a changé**. Les échéances jusqu’à cette date ne changent pas ; la première après elle utilise le nouveau taux. Vous voyez comment la mensualité ou la date de fin ont changé. Le taux du formulaire est celui du début : si vous l’avez déjà remplacé par le nouveau, remettez d’abord l’ancien.

**Après un remboursement anticipé**, ouvrez le prêt et, sous **Remboursements anticipés effectués**, saisissez le montant et la date, choisissez **Raccourcir la durée** ou **Baisser la mensualité**, puis touchez **J'ai remboursé**. L'échéancier est recalculé à partir de cette date et chaque ligne indique les intérêts et les mois gagnés. Si une dépense du même montant est trouvée, vous pouvez la lier ; elle ne marquera aucune mensualité comme payée.

Le tableau est une estimation pour des mensualités constantes payées à temps. Si les chiffres de la banque diffèrent, utilisez **Ajuster au solde de la banque** : saisissez le capital restant et la suite est recalculée. Les prêts nécessitent une connexion. En ajouter un n’enregistre aucune dépense.

## Notifications push

Si une dette a une date d'échéance, l'application envoie des notifications push automatiques :

- **3 jours avant l'échéance** — rappel : « Dette dans 3 jours : Jean »
- **Le lendemain de l'échéance** — alerte de retard : « Dette en retard : Jean »
- **7 et 30 jours après l'échéance** — un nouveau rappel si une somme reste due. Après le second, l'application s'arrête.

Sur l'écran des dettes, **Me le rappeler plus tard** sur une dette en retard la met en sourdine pour 3 jours, une semaine ou un mois ; ce jour-là, vous recevez un rappel. **Désactiver les rappels** les coupe pour une dette jusqu'à ce que vous les réactiviez. Pendant la pause d'absence, les relances à 7 et 30 jours sont ignorées. Ces deux réglages nécessitent une connexion internet.

Les notifications sont envoyées au propriétaire de la dette (celui qui l'a enregistrée), pas à la contrepartie.

Pour activer ou désactiver les rappels, rendez-vous dans **Paramètres → Notifications → Rappels de dettes**.

## Widget sur le tableau de bord

Le widget Dettes et Prets est toujours visible sur le Tableau de bord (lorsqu'il est active dans les parametres de widgets) :

- **Quand vous avez des dettes :** affiche les totaux «On vous doit» et «Vous devez», ainsi qu'un bouton **+** pour naviguer rapidement vers l'ecran Dettes et Prets
- **Quand vous n'avez pas de dettes :** affiche un etat vide avec un bouton **Ajouter une dette** pour commencer

Appuyez sur le widget pour aller directement a l'ecran Dettes et Prets.

## Support multi-devises

Les dettes peuvent etre dans n'importe quelle devise supportee. Les totaux sur le Tableau de bord et l'ecran Dettes sont automatiquement convertis dans votre devise de base aux taux de change en temps reel. Les cartes individuelles affichent toujours les montants dans la devise d'origine.

## Questions frequentes

- **Q : Puis-je preter de l'argent dans une devise et recevoir le remboursement dans une autre ?**
  **R :** Les remboursements sont enregistres dans la meme devise que la dette originale pour assurer un suivi precis.

- **Q : Preter de l'argent affecte-t-il mon budget ?**
  **R :** Oui, preter est enregistre comme depense et emprunter comme revenu. Ils affectent votre solde et le suivi budgetaire comme toute autre transaction.

- **Q : Puis-je modifier une dette apres l'avoir creee ?**
  **R :** Oui, appuyez sur la dette pour voir ses details, puis utilisez le bouton Modifier. Vous pouvez changer la description, le nom du contact et la date d'echeance.

- **Q : Que se passe-t-il quand une dette est entierement remboursee ?**
  **R :** Le statut passe automatiquement a «Payee» et la barre de progression affiche 100%. La dette reste dans votre historique pour reference.

- **Q : Comment supprimer une dette ?**
  **R :** Ouvrez les details de la dette et appuyez sur Supprimer. Notez que cela supprime egalement l'entree de depense ou de revenu associee.

---

*Voir aussi : [Depenses et revenus](./03-expenses-and-income.md) | [Portefeuille et change](./10-wallet-and-exchange.md)*
