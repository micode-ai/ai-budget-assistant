# Importer des transactions depuis votre banque

> Importez des transactions depuis un relevé CSV, XLSX ou PDF de votre banque. Compatible avec mBank, PKO BP, Erste Bank, Alior Bank, Revolut, Wise, monobank, PrivatBank, Nubank, OFX, les banques allemandes (Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank, N26) et toute autre banque via le mappeur universel de colonnes.

## Banques prises en charge

- **mBank** — export CSV
- **PKO BP** — export CSV
- **Erste Bank** — relevé PDF
- **Alior Bank** — relevé PDF
- **Revolut** — export Excel (ou CSV)
- **Wise** — export CSV (multi-devises, conversions FX détectées automatiquement)
- **Banques allemandes** — export CSV de Sparkasse, Volksbank / Raiffeisenbank, DKB, ING Deutschland, comdirect, Commerzbank, N26. Elles apparaissent dans la liste quand l’application est en allemand ; **Détection automatique** reconnaît les fichiers dans toutes les langues. Les opérations en attente (pas encore comptabilisées) sont ignorées, pour ne pas être importées deux fois une fois comptabilisées
- **PrivatBank** — le relevé XLSX de Privat24. Elle apparaît dans la liste quand l’application est en ukrainien ou en russe ; **Détection automatique** reconnaît le fichier dans toutes les langues. Les montants sont importés dans la devise de la carte ; un achat dans une autre devise garde son montant d’origine dans la description. Un ancien fichier .xls doit d’abord être réenregistré en XLSX
- **monobank** — le relevé CSV de l’application monobank, avec des en-têtes en ukrainien ou en anglais. Elle apparaît dans la liste quand l’application est en ukrainien ou en russe ; **Détection automatique** reconnaît le fichier dans toutes les langues. Les montants sont importés dans la devise de la carte ; un achat dans une autre devise garde son montant d’origine dans la description. Les catégories sont proposées d’après le code marchand (MCC). L’argent versé dans une cagnotte (« jar ») ou retiré de celle-ci apparaît **non coché**. Les colonnes de cashback et de commission ne créent pas de transactions séparées
- **Nubank** — export CSV du relevé de compte ou de la facture de carte de crédit (les deux formats). Les mensualités restent visibles dans la description (« Parcela 2/10 »)
- **OFX** — le fichier OFX proposé par Itaú, Inter, Bradesco, Nubank et de nombreuses autres banques, pour les comptes et les cartes. Le paiement de la facture de carte dans un relevé de compte, ainsi que l’argent placé en épargne ou retiré, sont affichés **non cochés** pour que la même dépense ne soit pas comptée deux fois. Cochez le paiement de la facture si vous n’importez pas la facture elle-même. Les entrées brésiliennes apparaissent quand l’application est en portugais (Brésil) ; **Détection automatique** reconnaît les fichiers dans toutes les langues
- **Autre** — toute banque, via le mappeur universel de colonnes (CSV)
- **Tableurs** — les relevés XLSX fonctionnent aussi ; l'app lit la première feuille

## Comment importer

1. Allez dans **Paramètres → Importer des transactions**
2. Choisissez votre banque dans la liste (ou **Autre (CSV)** si elle n'est pas listée)
3. Sélectionnez le fichier exporté depuis votre banque
4. L'application affiche un aperçu — chaque ligne est marquée comme dépense, revenu ou échange de devises
5. Décochez les lignes indésirables et touchez **Importer**

L'application ignore les lignes déjà présentes dans le compte, en correspondant par date, montant et devise.

**Directement depuis l’application de votre banque (Android) :** exportez le relevé, touchez **Partager** et choisissez **AI Budget** — l’aperçu s’ouvre aussitôt, sans enregistrer le fichier au préalable. Fichiers CSV, XLSX et OFX jusqu’à 5 Mo, un relevé à la fois. Après avoir partagé un PDF, choisissez **Relevé bancaire**. Rien n’est importé tant que vous n’avez pas confirmé l’aperçu.

## Dans quel compte va chaque transaction

Si vous tenez plusieurs comptes, l'aperçu suggère celui de chaque ligne : un commerce dont vous avez saisi les derniers achats dans **Maison** est proposé pour **Maison**, avec la catégorie que vous y utilisez. Un commerce utilisé dans plusieurs comptes, ou un nouveau, reste dans le compte actuel.

Touchez le compte et la catégorie d'une ligne pour les changer, pour cette ligne ou pour toutes celles du même bénéficiaire. La carte au-dessus de la liste montre combien de transactions vont dans chaque compte ; **Tout garder dans…** les ramène toutes dans le compte actuel. Les membres d'un compte partagé voient ses transactions : vérifiez la carte avant d'importer.

Seuls les comptes où vous pouvez ajouter des transactions sont proposés, pas les voyages, les comptes d'investissement ni les autres comptes chiffrés. Ce qu'un compte contient déjà n'y est pas importé de nouveau. Annuler l'import retire ses transactions de tous les comptes concernés.

## Saisies confirmées par le relevé

Si vous saisissez vos dépenses à la main, l'aperçu indique combien d'entre elles ce relevé confirme. Avec **Les marquer comme vérifiées, ainsi que les lignes importées** activé (par défaut), l'import coche ces saisies et les nouvelles, même s'il n'y a rien de nouveau à ajouter. Les dépenses en espèces ne sont jamais cochées. Désactivez l'option pour ne rien cocher.

Après l'import, **Voir les non vérifiées** ouvre vos transactions sur les dates du relevé avec seulement les dépenses non cochées hors espèces : ce que la banque ne montre pas, les doublons ou les montants erronés. Annuler un import supprime les lignes importées mais conserve les coches sur vos propres saisies.

## Où trouver l'export dans votre banque

- **Revolut** : application Revolut → Accueil → Comptes → choisir la devise → Plus (...) → Relevé → choisir la période et le type de document **Excel** → Générer
- **Wise** : wise.com → Transactions → Statements and Reports → choisir la période → CSV → choisir la devise/solde → Télécharger

> **Conseil Wise :** Wise génère un CSV par solde de devise. Importez chaque devise séparément. Jusqu'à 469 jours par export.

## Wise — conversions de devises et frais

Lors d'une conversion de devises dans Wise (ex. 100 USD → EUR), deux lignes sont créées. L'application détecte automatiquement ces paires et crée un seul enregistrement d'**Échange de devises** (Portefeuille → Échanges).

Les frais Wise de la colonne `Total fees` sont automatiquement intégrés dans le montant de la dépense.

## Ce qui est importé

Chaque ligne devient une Dépense, un Revenu ou un Échange de devises. Les catégories sont suggérées automatiquement pour les commerçants populaires. Chaque ligne a un ID unique — réimporter le même fichier est sûr.

**Des noms de marchands plus lisibles.** Les grandes enseignes connues sont reconnues automatiquement : une ligne de relevé comme `BIEDRONKA 1234 WARSZAWA` est enregistrée simplement sous **Biedronka**. Un même magasin apparaît ainsi comme un seul marchand dans vos analyses, plutôt que sous des dizaines d'entrées distinctes.

## « Autre » — mappeur universel

Si votre banque n'est pas dans la liste, choisissez **Autre (CSV)**. L'application affiche un aperçu du fichier et vous demande d'indiquer quelle colonne contient la date, le montant et la description. Enregistrez ce mappage pour une utilisation future.

## Quand rien ne reconnaît votre relevé

Si aucune des banques ci-dessus ne correspond et que le fichier n'a pas une disposition de colonnes simple que l'application peut deviner seule, elle peut demander à un modèle d'IA de déterminer les colonnes à votre place — laquelle est la date, laquelle est le montant, etc.

**Avant tout envoi, on vous demande une seule fois.** La première fois que cela se produit pour un compte, un écran vous explique ce qui quitte votre appareil : pour un CSV ou un tableur, seulement la ligne d'en-tête plus jusqu'à 10 lignes d'exemple — jamais le fichier entier. Pour un relevé PDF, ce sont les 20 premières lignes de texte extrait. Vous décidez une fois par compte ; ensuite, l'application se souvient de votre choix.

- **Acceptez**, et le fichier est relu avec les colonnes déterminées par le modèle.
- **Refusez**, et vous passez directement au mappeur manuel décrit ci-dessus. Le refus intervient avant toute analyse, il n'y a donc encore rien à pré-remplir — vous associez les colonnes comme pour toute autre banque non prise en charge.

**Le résultat est affiché, pas supposé.** Quand la correspondance par IA réussit, l'aperçu affiche une rangée de puces au-dessus de vos transactions — quelque chose comme `Date → Data operacji`, `Montant → Kwota` — avec son estimation de la banque concernée. C'est une estimation, pas une certitude : touchez la rangée à tout moment pour ouvrir le mappeur et corriger une colonne mal identifiée.

**Quelques éléments sont signalés pour vérification, jamais supposés silencieusement :**
- Si le fichier n'a aucune colonne de devise, chaque ligne est lue dans la devise de votre propre compte, et une notification vous le signale — touchez-la pour changer la devise avant l'import ; le changement s'applique à tout le fichier.
- Lire des nombres dans un PDF est plus difficile à vérifier que dans un CSV, donc l'application essaie de confirmer que ce qu'elle a trouvé correspond au solde de clôture du relevé. Quand elle ne peut pas le confirmer, vous verrez une notification vous demandant de vérifier la liste. Ce n'est pas une erreur — c'est simplement le cas normal lorsqu'un relevé n'imprime pas de solde courant auquel se comparer, ou lorsque la vérification ne correspond pas.

**Les relevés PDF nécessitent un forfait Pro.** Lire un PDF avec l'IA demande plus de traitement qu'un CSV, c'est donc une fonctionnalité Pro — un compte gratuit y voit un écran de mise à niveau plutôt qu'un message d'échec.

Les banques déjà listées ci-dessus (mBank, PKO BP, Erste, Alior, Revolut, Wise) ne sont pas concernées par tout ceci — elles s'importent exactement comme décrit plus haut sur cette page.

## PDF protégés par mot de passe

Si votre banque ou votre fournisseur verrouille ses fichiers PDF, l’application demande le mot de passe à l’ouverture. Cela fonctionne ici pour les relevés, pour la numérisation de reçus et de factures et pour les fichiers partagés depuis une autre application. Le mot de passe est envoyé à notre serveur uniquement pour ouvrir ce fichier : il n’est ni enregistré ni transmis au service d’IA. Un reçu conservé avec une dépense reste le fichier d’origine verrouillé : le consulter hors de l’application redemande le mot de passe. Les bots de messagerie et le transfert par e-mail ne peuvent pas demander de mot de passe : retirez d’abord la protection ou importez le fichier dans l’application.

## Virements entre vos propres comptes

Quand vous transférez de l'argent d'un de vos comptes vers un autre (par exemple du compte courant vers l'épargne) et importez les deux relevés, le même argent apparaîtrait sinon deux fois : comme dépense sur un compte et comme revenu sur l'autre.

En important le second relevé, l'aperçu affiche une section **« On dirait des virements entre vos comptes »**. Chaque carte indique le montant, la ligne de ce relevé et l'opération correspondante déjà importée dans votre autre compte, ainsi que la fiabilité de la correspondance.

- Les cartes **Correspondance sûre** (même jour, ou un libellé du type « virement interne ») sont acceptées par défaut ; les cartes **Correspondance possible** attendent votre choix.
- Touchez **Accepter** pour enregistrer la paire comme un seul virement, ou **Ignorer** pour importer la ligne normalement.
- Les lignes acceptées sont marquées **Sera enregistré comme virement** dans la liste et ne comptent ni comme dépenses ni comme revenus.

Après l'import, le virement apparaît dans **Portefeuille → Virements** et remplace l'opération correspondante de l'autre compte. Seuls les montants dans la même devise sont rapprochés. **Annuler** cet import rétablit tout.

## Historique des imports et Annuler

La section **Imports précédents** affiche les 20 derniers imports. Touchez la **flèche d'annulation** (↩) pour annuler un import. Toutes les transactions de ce lot seront supprimées.

- Annulation disponible pendant **30 jours** après l'import.

## Votre banque n'est pas là ?

En bas de **Paramètres → Importer des transactions** se trouve une carte **« Votre banque n'est pas là ? »**. Touchez-la, entrez le nom de la banque et joignez un exemple de relevé.

## Vous venez d’une autre application ?

Dans **Paramètres → Importer des transactions**, une carte distincte **« Vous venez d’une autre application ? »** propose Monefy, Wallet by BudgetBakers et Money Manager / 1Money.

Exportez votre historique depuis l’ancienne application, choisissez ici la ligne correspondante, et vos transactions vous suivent — **avec vos catégories**. Une catégorie que vous aviez là-bas et qui n’existe pas encore ici est créée pour vous : votre historique arrive organisé plutôt qu’en un seul tas indifférencié.

Les virements entre vos propres comptes dans l’ancienne application sont ignorés : ce ne sont pas des dépenses, et les importer les compterait deux fois.

Votre application n’est pas dans la liste ? Utilisez **Détection automatique** en haut : les formats inconnus sont analysés automatiquement et s’importent généralement quand même.

---

*Voir aussi : [Dépenses et revenus](./03-expenses-and-income.md) | [Portefeuille et change](./10-wallet-and-exchange.md) | [Paramètres](./11-settings.md)*

## Le rapport après un import

Quand un import apporte une vraie période d'historique (dix dépenses ou plus), l'appli ouvre un court rapport au lieu d'un simple « terminé » :

- **Dépense moyenne par mois** et la période couverte par le relevé.
- **Où est passé votre argent** — vos principales catégories, avec montants et parts.
- **Abonnements trouvés** — des prélèvements du même montant chez le même bénéficiaire à intervalle régulier, mensuel ou hebdomadaire, que vous ne suivez pas encore.
- **Budgets mensuels suggérés** — pour vos plus grosses catégories sans budget, d'après votre dépense mensuelle moyenne arrondie au-dessus.
- **Doublons possibles** — même bénéficiaire et même montant à un jour d'écart. Ce sont souvent deux vrais achats : ils sont seulement signalés, jamais supprimés — mieux vaut vérifier rapidement auprès de votre banque.
- **Où vous dépensez le plus** — vos principaux commerçants.

Toutes les suggestions sont déjà cochées. Touchez **Configurer la sélection** pour créer ces budgets et suivre ces abonnements en une fois, décochez d'abord ce que vous ne voulez pas, ou touchez **Pas maintenant**. Rien n'est créé tant que vous ne touchez pas. Les montants s'affichent dans votre devise d'affichage.
