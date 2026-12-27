# Données de référence

> Catégories, commerçants, étiquettes et projets sont les briques de l'organisation des dépenses. Gérez-les tous depuis **Paramètres → Données de référence**.

## Aperçu

Les quatre types de données de référence sont gérés depuis un emplacement unique dans les Paramètres. L'interface est cohérente : **appuyez sur une ligne pour modifier**, **+** pour ajouter, **icône poubelle** pour supprimer.

![Centre des données de référence avec catégories, commerçants, étiquettes et projets](../img/reference-data.jpg)

> **Rôle Observateur** : les membres avec ce rôle peuvent consulter les données de référence mais ne peuvent pas ajouter, renommer ni supprimer.

## Catégories

Les catégories classifient les dépenses et revenus. Chacune a un nom et une couleur.

- Appuyez sur une catégorie pour la renommer ou changer sa couleur
- Les noms de catégorie doivent être uniques au sein d'un type : renommer une catégorie avec un nom déjà utilisé est refusé, avec une explication
- Appuyez sur **+** pour créer une nouvelle catégorie (Dépenses ou Revenus)
- Appuyez sur la poubelle pour supprimer (bloqué si la catégorie est utilisée)
- Les catégories système ne peuvent pas être supprimées
- Si une catégorie que vous avez attribuée n'apparaît pas sur vos autres appareils, ouvrez l'application une fois en ligne : les attributions sont renvoyées automatiquement
- Une catégorie encore utilisée par des dépenses, des budgets ou des sous-catégories ne peut pas être supprimée : supprimez-les ou réaffectez-les d'abord

### Fusionner des catégories

Pour regrouper deux catégories, ouvrez une catégorie, touchez **Fusionner avec une autre catégorie** et choisissez celle qui reprend tout. Les transactions, sous-catégories et limites de budget y sont déplacées (les limites d’un même budget sont additionnées). La catégorie fusionnée est ensuite supprimée. Cette action est irréversible et nécessite une connexion internet.

Quand la suppression d’une catégorie est bloquée parce qu’elle est encore utilisée, le message propose **Fusionner avec une autre catégorie** comme solution. Seuls les propriétaires et éditeurs peuvent fusionner, et uniquement des catégories du même type (dépense avec dépense, revenu avec revenu). Les catégories par défaut ne peuvent pas être fusionnées dans une autre, mais d’autres catégories peuvent être fusionnées avec elles.

### Archiver des catégories

Vous n’utilisez plus une catégorie mais voulez garder son historique ? Ouvrez-la et touchez **Archiver**. Elle disparaît des listes de choix lors de l’ajout d’opérations et de budgets, et la catégorisation automatique ne la choisit plus. Ses sous-catégories sont archivées avec elle. Les anciennes opérations, les analyses, les budgets et les paiements récurrents ne changent pas.

Les catégories archivées sont listées en bas de l’écran ; touchez **Restaurer** pour en récupérer une. Créer une catégorie du même nom la restaure aussi. Une règle de commerçant qui vise une catégorie archivée est en pause tant que vous n’avez pas restauré la catégorie ou supprimé la règle. L’archivage nécessite une connexion internet.

## Commerçants

Les commerçants sont créés automatiquement lors de l'ajout de dépenses. Utilisez l'écran Commerçants pour nettoyer les doublons.

- Appuyez sur un commerçant pour le renommer
- Renommer fusionne toutes les dépenses sous le nouveau nom
- Supprimer retire le nom du commerçant de toutes les dépenses correspondantes

> Les commerçants ne peuvent pas être créés manuellement.

### Règles de catégorie

L'app apprend de vos corrections. Chaque fois que vous modifiez la catégorie d'une dépense ayant un nom de commerçant, une **règle de catégorie** est enregistrée automatiquement. La prochaine fois que ce commerçant apparaît — dans un relevé bancaire ou CSV Wise importé, sur un reçu scanné, ou via une notification bancaire capturée automatiquement (Android) —, l'app applique votre règle et attribue la catégorie sans correction manuelle.

- Un achat inhabituel ne change pas la règle : si un commerçant a déjà une catégorie habituelle, une nouvelle n'est apprise que lorsque trois de ses dix dernières dépenses s'y trouvent
- Les règles apprises apparaissent dans la section **Règles de catégorie** en bas de l'écran Commerçants
- Appuyez sur la corbeille pour supprimer une règle
- Appuyez sur l'icône d'actualisation à côté d'une règle pour la **réappliquer** — cela retrouve les dépenses de ce commerçant déjà classées dans une autre catégorie et propose de les déplacer aussi vers la catégorie de la règle, afin que les anciennes dépenses rattrapent les règles apprises plus tard
- Les règles sont stockées sur le serveur et synchronisées sur tous vos appareils

### Plafonds mensuels par commerçant

Fixez un plafond mensuel pour un commerçant sur l'écran Commerçants (touchez **+** dans la carte *Plafonds mensuels par commerçant*). Une fine barre montre les dépenses du mois et vous êtes alerté à 80 % et 100 %. Les plafonds ne modifient pas vos budgets.

- Touchez la flèche **›** d'un commerçant (ou son nom dans une dépense ou dans Analyses) pour ouvrir sa page : total dépensé, cette année, panier moyen, visites, premier et dernier achat, graphique sur 12 mois, règle de catégorie et plafond mensuel, et tous les achats

## Étiquettes

Les étiquettes permettent de marquer les dépenses avec des mots-clés libres.

- Appuyez sur **+** pour créer une étiquette (nom et couleur)
- Appuyez sur une étiquette pour modifier le nom ou la couleur
- Appuyez sur la poubelle pour supprimer l'étiquette

## Projets

Les projets regroupent les dépenses par objectif ou activité.

- Appuyez sur **+** pour créer un projet (nom, description, couleur, budget optionnel)
- Appuyez sur un projet pour ouvrir l'écran de détails
  - Voir toutes les dépenses liées, le total et le budget restant
  - Utilisez l'**icône crayon** (en haut à droite) pour modifier
  - Utilisez l'**icône poubelle** (en haut à droite) pour supprimer

---

*Voir aussi : [Dépenses et revenus](./03-expenses-and-income.md) | [Analyses](./06-analytics.md) | [Paramètres](./11-settings.md)*
