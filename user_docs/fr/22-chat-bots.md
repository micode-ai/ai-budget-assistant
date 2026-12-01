# Chatbots — Telegram, WhatsApp et Slack

> Gérez vos finances directement depuis Telegram, WhatsApp ou Slack. Chattez avec l'IA, ajoutez des dépenses, scannez des reçus et envoyez des messages vocaux — sans ouvrir l'application.

## Aperçu

Connectez votre compte à **Telegram**, **WhatsApp**, **Slack** ou toute combinaison simultanément. Les trois bots offrent des fonctionnalités identiques — utilisez la messagerie que vous préférez.

Pour connecter : **Paramètres → Chatbots**.

## Lier votre compte

### Telegram
1. Appuyez sur **Connecter Telegram** — un code à 8 caractères apparaît (valide 10 minutes)
2. Ouvrez Telegram et trouvez le bot
3. Envoyez `/link VOTRE_CODE` (ex. `/link A3F2B1`)
4. Vous verrez « Compte lié avec succès ! »

### WhatsApp
1. Appuyez sur **Connecter WhatsApp** — un code et un QR code apparaissent
2. Appuyez sur **Ouvrir WhatsApp** (le message est pré-rempli) ou scannez le QR code
3. Envoyez `link VOTRE_CODE` au bot
4. Vous verrez « Compte lié avec succès ! »

### Slack
1. Appuyez sur **Connecter Slack** — un code à 8 caractères apparaît (valide 10 minutes)
2. Ouvrez Slack, trouvez l'application **AI Budget Assistant** et ouvrez un message direct avec elle
3. Envoyez `link VOTRE_CODE` (ex. `link A3F2B1`)
4. Vous verrez « Compte lié avec succès ! »

> Telegram, WhatsApp et Slack peuvent tous être connectés simultanément au même compte.

## Ce que vous pouvez faire

- **Ajouter des dépenses et revenus** : écrivez naturellement ou utilisez des commandes
- **Chat IA** : posez n'importe quelle question financière — même IA que dans l'application
- **Messages vocaux** : dictez votre dépense ou question (2 requêtes IA par message)
- **Photos de reçus** : envoyez une photo pour la scanner automatiquement (2 requêtes IA)
- **Vérifier l'utilisation IA** : `/usage`
- **Changer de compte** : `/account`

## Commandes

| Commande | Ce qu'elle fait |
|---|---|
| `/link CODE` | Lier la messagerie à l'application |
| `/expense 50 déjeuner` | Ajouter une dépense |
| `/group 120 pizza` | Ajouter une dépense à un groupe partagé |
| `/income 3000 salaire` | Ajouter un revenu |
| `/usage` | Voir l'utilisation IA |
| `/account` | Changer de compte actif |
| `/newchat` | Démarrer une nouvelle conversation IA |
| `/unlink` | Déconnecter le bot |
| `/help` | Afficher toutes les commandes |

> Sur **WhatsApp** et **Slack**, les commandes fonctionnent avec ou sans `/`. Vous pouvez aussi simplement taper un montant et une description : `50 déjeuner`.

## Ajouter une dépense à un groupe partagé

Envoyez `/group 120 pizza` pour ajouter une dépense à l'un de vos groupes partagés (dans WhatsApp et Slack, `group 120 pizza` fonctionne aussi). Si vous faites partie de plusieurs groupes, le bot vous demande lequel : choisissez-le dans la liste. Vérifiez ensuite la carte — groupe, montant, description, *payé par vous*, *à parts égales* — et appuyez sur **Confirmer**, ou sur **Annuler** pour ne rien ajouter. C'est toujours vous qui payez et la dépense est toujours partagée à parts égales entre tous les membres ; pour un autre payeur ou une autre répartition, ajoutez-la dans l'appli. Pour une autre devise, indiquez-la après le montant (`/group 25 EUR taxi`) : la dépense est convertie dans la devise du groupe au taux du jour, et si aucun taux n'est disponible, le bot vous le dit et n'ajoute rien. Les groupes archivés ne sont pas proposés, et cela ne consomme pas de requêtes IA.

## Scan de reçus

1. Photographiez un reçu et envoyez-le au bot
2. Le bot extrait le montant, la date et le commerçant
3. Si la date est incorrecte — envoyez la bonne au format `JJ.MM.AAAA`
4. Confirmez ou annulez

### Corriger les lignes scannées

L'OCR lit parfois mal un prix, invente une ligne ou en oublie une. Appuyez sur **✏️ Lignes** (sur WhatsApp : **✏️ Modifier → Lignes**) et envoyez une correction par message :

| Message | Effet |
|---|---|
| `3 = 14,69` | fixe le prix de la ligne 3 |
| `3: Pain de seigle` | renomme la ligne 3 |
| `3 -` | supprime la ligne 3 |
| `+ Pain 5,99` | ajoute une ligne |
| `= 233,98` | corrige le total du ticket |

`14,69` et `14.69` fonctionnent tous les deux. Après chaque correction, le bot renvoie la liste numérotée et une ligne `Lignes : … · total du ticket : …` — si les deux ne concordent pas, quelque chose est encore mal lu. La répartition par catégories est recalculée à partir des lignes corrigées : corrigez donc aussi le total quand vous changez un prix.

Quand vous avez fini, appuyez sur **Ajouter la dépense** : rien n'est enregistré avant, et annuler abandonne toutes les corrections. Seules les lignes et le total sont corrigeables ici ; pour changer la catégorie d'une ligne, ouvrez la dépense dans l'application.

### Ticket de carburant → carnet de carburant

Si le reçu scanné vient d'une station-service et que les litres et le prix au litre ont été lus clairement, le bot propose **⛽ Ajouter au carnet (votre voiture)** juste après l'enregistrement de la dépense (sur WhatsApp, le bouton s'appelle **⛽ Au carnet** et la voiture est nommée dans le message). Appuyez dessus et tapez le kilométrage, par exemple `123456` ; le plein est enregistré comme réservoir plein pour cette voiture. La voiture est choisie comme dans l'app : votre seule voiture, sinon celle du dernier plein enregistré, sinon la seule voiture avec ce carburant — si c'est encore ambigu, aucun bouton n'apparaît. Appuyez sur **Ignorer** pour laisser la dépense sans plein ; tout autre message part dans le chat comme d'habitude. Les lecteurs ne peuvent pas enregistrer de plein.

## Coût des requêtes IA

| Action | Requêtes IA |
|---|---|
| Message texte / chat IA | 1 |
| Message vocal | 2 |
| Photo de reçu | 2 |

## Graphiques

Demandez au bot une image de vos dépenses. Envoyez `/stats` dans Telegram (ou `stats` dans WhatsApp et dans un message privé Slack), choisissez un graphique, puis une période.

| Graphique | Offre |
|---|---|
| Dépenses sur une période | Gratuit |
| Par catégorie | Gratuit |
| Mois contre mois | Pro |
| Budgets | Pro |
| Reste à dépenser | Pro |
| Revenus et dépenses (6 mois) | Pro |
| Top commerçants | Pro |
| Calendrier des dépenses (un mois par jours) | Pro |
| Tendances par catégorie (6 mois) | Pro |
| Prélèvements à venir (30 jours) | Pro |
| Par membre (comptes partagés) | Pro |
| Objectifs et dettes | Pro |

Le sélecteur de graphiques est regroupé : **Dépenses**, **Budget & argent** et **Famille/objectifs**. Sous un graphique, vous voyez les graphiques de son groupe et trois boutons de groupe ; touchez un groupe pour changer — le graphique reste à l’écran et la période reste sélectionnée.

Remarques : le calendrier des dépenses montre un mois (celui-ci ou le précédent), les jours futurs restent vides. Les tendances par catégorie, les prélèvements à venir et les objectifs et dettes ignorent la période. « Par membre » ne fonctionne que sur les comptes partagés, professionnels et de voyage avec au moins deux membres. Avec le niveau de chiffrement intermédiaire, les tendances par catégorie, les prélèvements à venir et les objectifs et dettes ne sont pas disponibles non plus.

**Périodes :** cette semaine, ce mois-ci, le mois dernier, les 3 derniers mois. Une plage de dates personnalisée est une fonction Pro : demandez-la dans le chat, par ex. « montre mes dépenses du 1er au 20 octobre ».

**Demandez dans le chat :** vous pouvez aussi écrire « montre-moi où est passé mon argent ce mois-ci » — le bot répond puis envoie le graphique.

**Tout graphique sur question :** demandez un graphique d'un projet, d'une catégorie, d'un magasin ou d'un mot (« café par semaine en courbe ») ou de vos revenus, et le bot l'envoie en image. Seules les dépenses par catégorie de cette semaine ou ce mois sont gratuites ; le reste est Pro.

**Chiffrement :** avec le niveau de chiffrement le plus élevé, aucun graphique n'est disponible ; avec le niveau intermédiaire, les graphiques par catégorie, budgets et top commerçants ne le sont pas (les noms sont chiffrés).

Les chiffres viennent de vos propres données, jamais de l'IA. S'il n'y a pas de données pour la période, le bot l'indique au lieu de dessiner un graphique vide. Dans Slack, les graphiques ne fonctionnent qu'en message privé. Vous pouvez demander jusqu'à 10 graphiques toutes les 10 minutes.

## FAQ

**Q : Puis-je connecter Telegram, WhatsApp et Slack ?**
Oui — ce sont des liens indépendants et ils fonctionnent tous simultanément.

---

*Voir aussi : [Chat IA](./07-ai-chat.md) | [Comptes](./09-accounts.md) | [Paramètres](./11-settings.md)*
