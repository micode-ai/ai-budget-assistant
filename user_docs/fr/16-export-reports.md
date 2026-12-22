# Export et rapports

> Generez des rapports PDF, Excel et CSV de vos finances. Consultez les resumes mensuels de vos depenses, creez des sauvegardes chiffrees et recevez des resumes automatises par email.

## Apercu

L'ecran **Export et rapports** vous permet de generer des rapports financiers, de consulter des resumes mensuels, de telecharger/partager des rapports et de gerer les sauvegardes de donnees. Accedez-y depuis l'onglet Analyses via le bouton **Exporter le rapport**, ou depuis **Parametres** > **Rapports et email** > **Generer un rapport**.

![Écran Données et rapports avec synchronisation, résumés par email et sauvegarde](../img/data-reports.jpg)

## Formats de rapport

Trois formats d'export disponibles :

| Format | Description | Disponibilite |
|---|---|---|
| **CSV** | Valeurs separees par des virgules, compatible avec Excel et Google Sheets | Tous les plans |
| **PDF** | Rapport formate avec resume, repartition par categorie et liste des transactions | Tous les plans |
| **Excel** | Classeur multi-feuilles avec feuilles Resume, Depenses et Revenus | Tous les plans |

Generer des rapports et creer des sauvegardes est gratuit dans tous les forfaits. Seul l'envoi automatique par e-mail decrit ci-dessous necessite un forfait payant.

Les totaux sont exprimes dans **votre devise d'affichage**, celle du bouton sur l'ecran d'accueil, et non dans la devise d'une transaction particuliere. Les montants enregistres dans une autre devise sont convertis aux taux actuels avant toute addition, et le rapport le precise. Chaque transaction de la liste conserve sa propre devise, vous voyez donc toujours ce qui a reellement ete enregistre. Si aucun taux n'est disponible, le montant reste en dehors des totaux plutot que d'etre compte dans la mauvaise devise, et le rapport le signale aussi.

## Generer un rapport

1. Selectionnez un **format** (CSV, PDF ou Excel)
2. Choisissez une **periode** :
   - **Semaine derniere** — les 7 derniers jours
   - **Ce mois** — du 1er a aujourd'hui
   - **Trimestre dernier** — le dernier trimestre civil *complet* (en aout, avril-juin). Une periode close : ses chiffres ne bougent plus
   - **Cette annee** — du 1er janvier a aujourd'hui
   - **Mois precis** — un seul mois entier parmi les 24 derniers
   - **Periode personnalisee** — vos propres dates de debut et de fin
3. Appuyez sur **Generer**
4. Le rapport est genere et **enregistre**. Sous Android, un selecteur de dossier s'ouvre et le fichier est ecrit la ou vous l'indiquez - l'application vous montre ensuite le chemin. Sous iOS, la feuille de partage s'ouvre pour vous permettre d'utiliser "Enregistrer dans Fichiers". Dans la version web, le fichier se telecharge simplement. Si vous annulez le selecteur de dossier, rien n'est enregistre : le rapport vous attend toujours dans la liste ci-dessous.
5. Le rapport apparait egalement dans **Rapports recents** pour un acces ulterieur

Si votre compte a un **Mois financier** (par exemple à partir du jour de paie, le 10), **Ce mois-ci** commence ce jour-là et **Mois précis** couvre cette période — *octobre* va du 10 octobre au 9 novembre. Semaine, trimestre et année restent calendaires.

Sous les boutons figurent les dates exactes que couvrira le rapport — les memes que celles imprimees dans l'en-tete du fichier. Si une periode personnalisee est incomplete, ou si son debut est apres sa fin, **Generer** reste desactive.

Si vous ouvrez cet ecran via **Exporter le rapport** dans l'onglet Analyses, la periode que vous consultiez vous suit : si vous y etiez revenu a juin, le rapport est prepare pour juin et non pour le mois en cours. Une periode en cours s'arrete aujourd'hui ; une periode terminee couvre toute son etendue.

Les rapports sont conserves pendant 7 jours puis automatiquement supprimes.

## Périmètre du rapport

Sous **Le rapport couvre**, choisissez ce que le fichier contient :

- **Ce compte** - le compte dans lequel vous êtes (par défaut).
- **Tous les comptes** - tous vos comptes, sauf ceux que vous avez désactivés sur l'écran Tous les comptes.
- **Groupe** - l'un de vos groupes de comptes (Pro).

Un rapport sur plusieurs comptes comporte une colonne **Compte** et une colonne **Note**, et affiche un sous-total par compte. Les lignes avec une note - dépenses prévues, montants d'additions partagées et virements entre vos comptes - sont listées pour que vous les voyiez, mais ne sont **pas** incluses dans les totaux. Les comptes entièrement chiffrés sont exclus et nommés à la fin du rapport. Les chiffres correspondent à l'écran Tous les comptes. Ce rapport est conservé 7 jours, comme les autres, et s'ouvre depuis n'importe quel compte.

## Resume mensuel

Un apercu de votre activite financiere du mois en cours :

- **Total des revenus** et **Total des depenses**
- **Taux d'epargne** — pourcentage des revenus economises
- **Principales categories** — vos plus grandes categories de depenses avec montants
- Les donnees sont mises en cache pendant 7 jours et se rafraichissent automatiquement
- Toujours le mois **en cours** — independant de la periode choisie ci-dessus

## Rapports recents

Une liste de vos rapports recemment generes affichant :

- Icone de format (CSV/PDF/Excel)
- Nom de fichier et date de creation
- Taille du fichier
- Bouton **Telecharger** — enregistre le fichier directement sur votre appareil (Android : choisissez le dossier via SAF ; iOS : enregistrer dans Fichiers)
- Bouton **Partager** — ouvre la feuille de partage du systeme pour envoyer le rapport par email, messagerie ou d'autres applications

## Sauvegarde des donnees

Disponible sur **tous les plans** :

- **Exporter la sauvegarde** — cree une sauvegarde JSON complete des donnees de votre compte (depenses, revenus, budgets, categories, etiquettes, projets, portefeuilles, etc.)
  - **Ou le fichier est enregistre :** Sur Android, un selecteur de dossier s'ouvre et la sauvegarde est ecrite dans le dossier que vous choisissez ; l'application affiche ensuite le chemin exact. Si vous ignorez le selecteur (ou sur iOS), le menu de partage du systeme s'ouvre afin que vous puissiez "Enregistrer dans Fichiers", Telechargements ou un espace cloud. Le message de reussite n'apparait qu'une fois le fichier reellement enregistre ou partage.
- **Restaurer la sauvegarde** — importer une sauvegarde precedemment exportee
- Si le chiffrement est active, les champs chiffres sont inclus tels quels dans la sauvegarde
- **Dernière sauvegarde** — la ligne au-dessus du bouton indique l’âge de votre dernière sauvegarde de ce compte et avertit s’il n’y en a pas ou si elle a plus de 3 mois. Les comptes de plus de 100 transactions (plus de 20 pour les comptes entièrement chiffrés) voient aussi une carte de rappel sur l’écran d’accueil ; la fermer la masque pendant 60 jours. Aucun e-mail ni notification push n’est envoyé.

Accedez a la sauvegarde depuis **Parametres** > **Rapports et email**.

## Exporter toutes mes données

Emportez tout, depuis **tous les comptes** à la fois : **Paramètres** > **Données et rapports** > **Exporter toutes mes données**. Disponible sur tous les plans.

Vous obtenez un fichier ZIP avec votre profil et vos réglages, un tableau CSV de toutes les dépenses et recettes, vos autres données (discussions, objectifs, listes de courses, investissements, etc.) et une sauvegarde par compte que **Restaurer la sauvegarde** sait lire.

- Des comptes appartenant à quelqu’un d’autre, seules vos propres saisies sont incluses.
- Les photos de reçus et les pièces jointes ne sont incluses que si vous les activez, dans la limite de 100 Mo.
- Les comptes chiffrés de bout en bout sont exportés chiffrés et seule l’application peut les lire avec votre clé. Enregistrez des rapports lisibles avant de partir.
- Le fichier est créé sur le serveur : synchronisez d’abord. 5 exports par heure au maximum.

## Rapports par email

Resumes automatises par email livres dans votre boite de reception :

| Fonctionnalite | Description | Plan requis |
|---|---|---|
| **Resume hebdomadaire par email** | Apercu hebdomadaire des depenses avec principales categories | Business |
| **Resume mensuel par email** | Synthese mensuelle avec comparaison mois par mois | Pro et Business |

Le bilan mensuel arrive le 1er pour le mois civil qui vient de se terminer. Si le compte a un **Mois financier** (par exemple à partir du jour de paie, le 10), il arrive ce jour-là et couvre la période qui vient de se terminer — du 10 octobre au 9 novembre — comparée à la précédente.

Configurez-les dans **Parametres** > **Rapports et email** :

- Activer/desactiver les emails hebdomadaires/mensuels
- Choisir le jour de la semaine pour les rapports hebdomadaires (lundi par defaut)

## Chiffrement et rapports

- **Niveau 0** (pas de chiffrement) — toutes les donnees s'affichent correctement dans les rapports
- **Niveau 1** (chiffrement du texte) — les montants s'affichent correctement ; les noms de categories et les descriptions peuvent apparaitre vides dans les rapports generes par le serveur. Le resume mensuel resout les noms de categories a partir des donnees locales de votre appareil
- **Niveau 2** (chiffrement complet) — les rapports ne sont pas disponibles (les montants sont chiffres cote serveur)

## FAQ

- **Q : Pourquoi vois-je des noms de categories vides dans mon rapport PDF ?**
  **R :** Si vous avez active l'E2EE (Niveau 1), les noms de categories sont chiffres sur le serveur. Le rapport genere par le serveur ne peut pas les dechiffrer. Les montants restent precis.

- **Q : Combien de temps les rapports sont-ils conserves ?**
  **R :** Les rapports sont automatiquement supprimes apres 7 jours. Telechargez-les rapidement apres leur generation.

- **Q : Puis-je exporter des donnees d'un compte partage ?**
  **R :** Oui, tout membre du compte peut generer des rapports et des sauvegardes pour le compte partage.

- **Q : Qu'est-ce qui est inclus dans une sauvegarde ?**
  **R :** Tout : depenses, revenus, budgets, categories, etiquettes, projets, portefeuilles, virements et echanges de devises pour le compte actuel.

---

*Voir aussi : [Analyses](./06-analytics.md) | [Parametres](./11-settings.md) | [Abonnement](./12-subscription.md) | [Chiffrement](./15-encryption.md)*
