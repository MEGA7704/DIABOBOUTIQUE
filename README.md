## V9.9.10

Suppression logique des produits et services : retrait du catalogue, des nouvelles ventes et des étiquettes, conservation des références historiques et des commandes existantes. Aucune migration SQL.

# DIABO BOUTIQUE — adaptation Cloudflare

Version intermédiaire, à valider avant exploitation commerciale. Les modules HTML d'origine sont conservés dans public/gestion.html, avec stockage D1 et contrôle de concurrence optimiste. Le serveur ne recalcule pas encore les écritures financières : les administrateurs transmettent un instantané JSON. Ne pas utiliser pour des données réelles avant audit et tests.

## Déploiement
1. Décompresser et importer le contenu du dossier dans un dépôt GitHub privé.
2. Installer Node.js, puis `npm install`, `npx wrangler login`.
3. Vérifier les ressources D1/KV dans wrangler.toml. Appliquer `npm run migrate` (tables préfixées gg_).
4. Dans Cloudflare Pages, connecter le dépôt GitHub, framework Aucun, commande de build vide, dossier de sortie `public`. Configurer les bindings DB et KV selon wrangler.toml dans les paramètres de production.
5. Ajouter le secret SUPER_ADMIN_PASSWORD dans les paramètres Pages (secret fort recommandé). Déployer. Première connexion : mega@services.local et le secret choisi, puis changement obligatoire.
6. Créer une boutique, enregistrer des produits dans Gestion commerciale, publier depuis votre espace après connexion. Les paiements d'abonnement Wave doivent être vérifiés manuellement avant approbation.

## Tests et limites
`npm test` vérifie la syntaxe JS. Aucun test distant effectué. Tester l'inscription, les sessions, l'isolation, les conflits de sauvegarde, les expirations et les impressions sur une instance de test. Les commandes clients, panier, favoris, permissions internes, récupération administrative, justificatifs, Open Graph dynamique, audit financier détaillé, notifications et validation financière côté serveur restent à développer. Le catalogue publié est un instantané, à republier après modification. Les images utilisent des URL HTTPS externes. Les routes et l'interface ne couvrent pas encore toutes les exigences. L'expiration bloque les sauvegardes serveur et masque le catalogue, mais la fenêtre automatique n'est pas implémentée. Les anciens JSON peuvent être restaurés via les paramètres, sous réserve de validation ; conserver une copie originale. Les données ne se synchronisent pas automatiquement en temps réel : actualiser la page. Les tests de sécurité et de charge sont indispensables. La configuration n'a pas été déployée sur votre compte.

## Identité et navigation
Le projet est nommé `diabo-boutique`. Le menu public comporte Accueil et les deux accès de connexion/inscription. Les identifiants techniques des anciennes sauvegardes JSON sont conservés pour la compatibilité. Si vous mettez à jour un projet Pages existant, conservez son nom dans Cloudflare ou créez un nouveau projet nommé diabo-boutique.

## Correction inscription V4.1
Dans Cloudflare > D1 > mirabelle_d1 > Console, exécuter le contenu de migrations/0001_initial.sql si les tables n'existent pas. Ce script est idempotent pour les tables compatibles et ne supprime pas les données. Si DB_SCHEMA persiste, vérifier les colonnes via PRAGMA table_info(gg_users); et consulter les logs Pages Functions. Ne pas supprimer les tables. Vérifier le binding DB dans l'environnement Production (et Preview si utilisé). Redéployer. Les inscriptions utilisent des colonnes explicites et une transaction D1. Les erreurs de doublon, de liaison et de schéma ont des messages distincts.

## V4.2 — Interface pleine largeur
Les deux accès publics ouvrent une fenêtre modale avec connexion et inscription. Les URL directes restent accessibles. Aucun changement des migrations ni des bindings.

## V5 — Inspiration GLOBAL MARKET
Catalogue sans grande bannière, catégories rapides, filtres boutique/type, 16 offres par page, deux colonnes mobiles, partage WhatsApp. Design de gestion harmonisé. Aucun changement de schéma, de Worker, de tarifs ou de bindings. Les fonctionnalités non finalisées de V4 restent non finalisées.

### V5.1
V5.2 : les administrateurs arrivent sur `/gestion/dashboard`. La publication est intégrée au formulaire Produits & services. Les publications existantes sont récupérées à la lecture. Les images JPEG compressées sont stockées dans D1, sans R2 ; limite par image 110 000 caractères, limite globale des données 1,7 million de caractères. Les nouvelles fiches sont masquées par défaut. Aucun changement SQL. Recharger les anciens onglets après déploiement.

## V5.3 — Espace client et commandes multi-boutiques
**Avant déploiement :** exécuter `migrations/0002_client_orders.sql` dans la console D1 mirabelle_d1, ou appliquer les migrations avec Wrangler. Ne pas supprimer les anciennes tables. Ce script est réexécutable. Les nouvelles tables sont gg_client_state et gg_orders.
Après connexion, les clients arrivent sur /client/panier. Les favoris, coordonnées et profil sont enregistrés sur D1. Les commandes sont séparées par boutique, avec prix vérifiés côté serveur. Le commerçant utilise /gestion/commandes pour valider ou refuser, puis enregistrer le montant intégral réellement reçu et une référence unique. L’encaissement crée une facture, une vente et la mise à jour du stock dans un batch D1. Une commande en attente ou validée mais non payée ne crée aucune vente. Les stocks ne sont pas réservés avant paiement ; ils sont vérifiés de nouveau à l’encaissement. Les frais de livraison ne sont pas calculés. Aucun débit automatique ni contrôle de transaction Wave n’est fourni. Paiements partiels et remboursements des commandes web non pris en charge. Le changement de mot de passe demande le mot de passe actuel hors première connexion forcée. Les anciennes écritures commerciales hors commandes web reposent toujours sur le système JSON existant, non audité.
Tests : `npm test` avec Node 22+ (SQLite expérimental) exécute des requêtes Worker sur un adaptateur D1 local transactionnel. Les tests distants, concurrence réelle D1 et tests navigateur restent indispensables.

## V5.4 — Paiement, livraison et expédition
Appliquer `migrations/0003_delivery.sql` sur D1 avant le déploiement (les migrations précédentes restent nécessaires pour une base neuve). Dans Paramètres > Définir paiement-livraison-expéditions, saisir la ville, jusqu'à 15 quartiers et 15 autres villes, ainsi que les modes et tarifs fixes. Les 15 emplacements de quartiers sont à renseigner, faute de liste de noms fournie. Retrait gratuit même avant configuration. Le barème local s'applique au sous-total de chaque boutique, arrondi au franc le plus proche ; sous 5 F, frais nuls. Les moyens d'expédition sont facturés au tarif fixe uniquement. Dans le panier, choisir par boutique puis calculer les frais avant l'envoi. Le serveur recalcule et vérifie le total lors de la commande. Les frais figurent sur la facture comme ligne de service ; les coûts réels de transport doivent être enregistrés en dépenses. Wave et USDT sont optionnels, propres à chaque boutique, affichés après validation de commande. Le lien Wave contient le montant total en FCFA ; l'adresse TRC20 est contrôlée syntaxiquement seulement et le montant USDT doit être convenu avec le commerçant (pas de conversion automatique). Aucun encaissement automatique : confirmation manuelle du paiement intégral. Tests locaux Node/SQLite, pas de test Cloudflare ni navigateur réel.

## V5.5 — Règlement des achats
Appliquer une seule fois `migrations/0004_payment_declaration.sql` sur D1 avant de déployer (deux colonnes ajoutées, aucune suppression). Si la migration a déjà été appliquée, ne pas la rejouer. Après validation de la commande, le client ouvre « Régler mon achat », consulte les coordonnées de paiement configurées, puis déclare le règlement avec sa référence. La déclaration ne constitue pas une preuve de paiement. Le commerçant peut signaler un paiement non reçu (motif et nouvelle tentative) ou confirmer le montant réellement reçu pour clôturer la vente. Les règlements directs constatés par le commerçant restent possibles. Les écritures de vente et de stock restent atomiques avec la clôture de commande. Actualiser les commandes pour voir les nouveaux états. Wave et USDT ne sont pas vérifiés automatiquement ; pour USDT, convenir du montant avec la boutique. Tests locaux : npm test (Node 22 avec SQLite). Déploiement Cloudflare réel non testé.

## V5.6 — Navigation authentifiée
Le catalogue public détecte la session professionnelle et affiche Mon espace boutique et Déconnexion. Les accès client ne remplacent pas une session professionnelle existante. Le cookie HttpOnly reste valable 24 heures; changement de mot de passe et expiration restent des exceptions de sécurité. Aucune migration supplémentaire.


## Mise à jour V5.7
- Menu horizontal boutique réorganisé sur une seule ligne.
- Icônes retirées des onglets du menu principal.
- Lien "Paramètres / abonnement" retiré du coin supérieur.
- Bouton "Déconnexion" remplacé par une icône seule.

## V5.8
Menu boutique sans défilement horizontal : Commerce, Finances, Suivi et accès directs. Sur mobile, bouton Menu déroulant. Aucune migration.

## V5.9 — Panier et commande
Liste unique, fenêtre de commande, adresse par boutique et devis serveur. Aucun changement SQL requis.


## Mise à jour V6.0
- Refonte visuelle de la section Mon panier.
- Nouveau pop-up de commande plus professionnel.
- Présentation en cartes et résumé amélioré.


## Mise à jour V6.1
- Commandes en petites bandes cliquables.
- Détail des commandes en pop-up.
- Bouton « Régler mon achat » déplacé dans le pop-up.

## V6.2
Commandes reçues : liste compacte et détail en fenêtre modale, actions existantes conservées. Aucune migration.

## V6.3 — Confirmation obligatoire de la déclaration client
Aucun encaissement de commande sans déclaration préalable. Référence, mode, montant et identifiant de déclaration contrôlés côté serveur. En cas de non-réception, rejeter la déclaration pour permettre au client de la renouveler. Aucune migration supplémentaire.


## V6.4 — Catalogue public
Cartes compactes, images non recadrées, filtres regroupés et pagination masquée pour une seule page. Aucune migration.

## V6.5
Catalogue public simplifié : suppression du titre, du sous-titre, du compteur, des catégories rapides et du filtre localisation.

## V6.6 — Administration
Tableau des boutiques, plans, prolongations, archivage réversible, sessions et demandes de paiement. Aucune migration supplémentaire.

## V6.7 — Récupération de compte
Exécuter migrations/0005_password_recovery.sql avant déploiement. Demandes clients et boutiques, validation manuelle de l’identité par le Super Admin, code aléatoire à usage unique valable 30 minutes, transmis manuellement par canal vérifié. Aucun envoi automatique.


## V6.8 — Paramètres et notifications
Rubriques internes par boutons, formulaires conservés, fenêtres communes pour alertes, confirmations, saisies et messages dynamiques. Aucune migration supplémentaire. Les validations natives des champs et fenêtres système du navigateur restent natives.


## V6.9 — Charges de livraison et expédition
Les frais facturés au client sont inclus dans le total de facture et neutralisés par un coût direct équivalent. Les anciens frais de commandes en ligne sont corrigés au calcul des rapports et obligations, sans réécriture des ventes protégées. Les entrées de caisse restent les sommes réellement encaissées ; aucun décaissement fictif n'est créé. Si le coût réel du transport est enregistré en dépense, éviter une seconde imputation de la même charge dans le résultat (la présente version ne rapproche pas automatiquement ces dépenses). Les obligations déjà réglées ne sont pas annulées automatiquement. Aucune migration D1 supplémentaire.


## V7.0
Champ Frais de service (FCFA) affiché uniquement pour le type Service, enregistré dans le catalogue interne, valeur par défaut 0. Aucun changement des calculs de vente ou de bénéfice. Aucune migration SQL.

## V7.1 — Catégories et modes de facturation des services
35 catégories prédéfinies et 11 modes, avec Autre dans chaque liste. Les valeurs personnalisées sont conservées dans les données D1 propres à chaque boutique. Le mode de facturation est descriptif, sans calcul automatique de durée, surface ou commission. Aucune migration SQL.

## V7.2 — Formulaire de tarification des services

Stock et seuil d'alerte réservés aux produits. Prix libellé selon le mode, marge brute en pourcentage du prix de vente (coût estimé = prix × (1 − marge/100), arrondi au FCFA), taux général pour le mode au pourcentage. Sur devis : aucun champ de tarification dans la fiche. Frais de service conservés pour les modes à prix fixe, non ajoutés automatiquement au prix. Les modes variables (sur devis/au pourcentage) restent internes afin d'éviter des commandes publiques à 0 F ; le prix réel est saisi manuellement à la vente, ainsi que le coût réel pour un devis. À l'année : prix mensuel selon la demande, pas de multiplication automatique par 12. Pas de calcul automatique de l'assiette du pourcentage. Les anciennes ventes ne sont pas modifiées. Aucune migration SQL.

## V7.3 — Frais de service et bénéfices
Les frais de service configurés sont désormais un supplément unitaire facturé lors des nouvelles ventes, au comptoir et en ligne. Le prix public affiché comprend le prix de base + les frais, sans calcul fiscal. Le coût estimé reste calculé sur le prix de base, les frais de service n'ont pas de coût direct. Le montant unitaire des frais est figé dans chaque nouvelle ligne de vente et de commande. Le résumé financier, le détail par article, l'impression et le CSV distinguent les frais facturés nets des remises proportionnelles, déjà inclus dans le CA et la marge. La quote-part des frais encaissés est estimée proportionnellement aux paiements reçus durant la période. Les frais de livraison restent neutralisés. Les anciennes ventes et commandes sans frais figés ne sont pas rétroactivement augmentées. Aucune migration supplémentaire.


### V7.4 — Relance WhatsApp
Dans Paramètres > Paiement · Livraison · Expéditions, renseigner le numéro WhatsApp international de la boutique (ex. +225 07 00 00 00 00). Le numéro est enregistré dans la configuration existante. Dans le détail client, la relance est disponible après déclaration du règlement par le client et après confirmation par la boutique ; elle est masquée avant déclaration, en cas de rejet du règlement et pour les commandes refusées. Le message prérempli est ouvert dans WhatsApp ; le client doit confirmer son envoi. Aucun statut de livraison distinct n’existe actuellement. Aucune migration SQL supplémentaire.

## V7.5
Panier de services : détail des prestations, aucune adresse ou option de livraison par boutique sans produit, frais nuls contrôlés côté serveur. Panier mixte : livraison des produits seulement, barème sur leur sous-total. Coordonnées client conservées. Aucune migration.

## V7.6
Suppression des deux mentions FNE demandées dans le modèle de facture commerciale. Cette modification visuelle ne confère aucune certification fiscale. Aucune migration.


## Mise à jour V7.7
- Sous-texte de la page Commandes clients retiré.
- Pieds de page centrés et maintenus en bas des pages.


## Mise à jour V7.8
- Retrait des textes d'introduction du tableau de bord.
- Suppression du bandeau de synchronisation Cloudflare D1.


## V7.9 — Paramètres épurés
- Retrait du titre redondant et de son sous-titre.
- Le lien Wave est modifiable uniquement dans Paiement · Livraison · Expéditions ; les relances de créances utilisent ce lien. Si aucune configuration de livraison n'existe, un ancien lien Wave valide est proposé. Une configuration existante prévaut, même si son lien est vide.
- Aucune migration.


## Mise à jour V8.0
- Refonte professionnelle de la fiche de détail produit/service.
- Présentation en deux colonnes avec image, prix, disponibilité et actions améliorées.
- Boutons de contact, partage et copie de lien mieux organisés.


## Mise à jour V8.1
- Cadre image aligné en hauteur avec le panneau d'information du produit/service.
- Bouton « Copier le lien » supprimé.
- Boutons d'action maintenus sur une seule ligne, sans défilement sur grand écran.

## V8.2 — Connexion unique
Un seul bouton Connexion. Authentification commune, orientation selon le rôle retourné par le serveur, inscription client ou boutique au choix et récupération commune. Anciennes routes conservées.

## V8.3 — Obligations à durée définie
Nouvelles obligations exclusivement proportionnelles aux bénéfices, sans jour d’échéance. Durée de 1, 3, 6, 12 ou 1 à 120 mois personnalisés, à compter du mois courant inclus. Les anciennes obligations et leurs règlements sont conservés sans conversion automatique.


## V8.4
Rapports : sélection générale, mensuelle (année et mois) ou personnalisée. Impression et PDF selon les dates sélectionnées.

## V8.5
Modification des obligations avec conservation des règlements; suppression définitive avec annulation des écritures de dépense liées, après confirmation. Aucun remboursement réel automatique.

## V8.6
Suppression corrective des ventes comptoir actives avec restitution des stocks et recalcul des comptes. Les ventes en ligne payées et les annulations déjà comptabilisées restent protégées. Aucun remboursement externe automatique.

## V8.7
Suppression groupée des ventes comptoir sélectionnées, sélection de toutes les lignes filtrées, retrait du bouton Annuler. Validation du lot avant sauvegarde unique. Les commandes payées et ventes annulées restent protégées.

## V8.8 — Trésorerie mensuelle
Sélection générale, mensuelle ou personnalisée ; solde initial, flux, solde final, soldes par mode à fin de période et journal imprimable. Aucune migration.

## V8.9 — Étiquettes personnalisables
- Formats A4 de 2 à 30 étiquettes selon les formats proposés, quantités individuelles, maximum 500 par lot.
- QR texte : référence, prix imprimé et URL publique. Le lien ne fonctionne que pour les offres publiées et actives ; réimprimer après changement de prix.
- Tests existants et décodage QR local réussis. Impression physique non vérifiée.

## V9.0 — QR de vente avec lien direct
Le QR contient exclusivement l’URL de la fiche publique du produit ou service. Le prix et la référence restent visibles sur l’étiquette imprimée. Les offres non publiées restent inaccessibles au public. Les anciennes étiquettes doivent être réimprimées pour bénéficier du nouveau QR.


## V9.1 — stockage R2 des photos catalogue
Créer un bucket privé `diabo-boutique-media` dans Cloudflare R2, puis vérifier la liaison `MEDIA` dans Workers & Pages > projet > Settings > Bindings. Redéployer. Ne pas activer r2.dev. D1/KV et migrations existantes inchangés. Les photos JPEG importées (y compris anciennes photos Base64) sont transférées lors de la prochaine sauvegarde réussie de chaque boutique. Les liens externes HTTPS et les logos des rapports restent inchangés. Les images non publiées sont réservées au propriétaire connecté. Les objets sont dédupliqués par empreinte SHA-256 dans chaque boutique. Les anciens objets sont conservés pour éviter de casser les sauvegardes ; aucun nettoyage automatique. Les sauvegardes JSON contiennent des références R2 et ne sont donc plus autonomes : sauvegarder séparément le bucket, sans le supprimer. Les limites existantes de compression et taille des requêtes sont conservées. Tester sur Cloudflare avant usage réel.

## V9.3 — Logo responsive
Logo optimisé, nom non répété dans le catalogue, dimensions adaptées aux petits écrans. R2 conservé.


## V9.4 — Catalogue aléatoire
Les offres publiques sont mélangées à chaque chargement du catalogue (Fisher–Yates). Les filtres et la pagination conservent cet ordre jusqu’au prochain chargement. Les espaces de gestion ne changent pas.

## V9.5 — Connexion client et livraison
- Redirection client vers le catalogue public.
- Coordonnées et ville communes préremplies, choix de réception par boutique, aucun retrait imposé en cas de ville non desservie.

## V9.6 — Réception unique
- Ville et adresse reprises des coordonnées enregistrées, sans champs dans le popup.
- Choix commun livraison/expédition ou retrait; quartier et transporteur communs si nécessaires. Les frais restent calculés par boutique. Si aucune option commune ne convient, le client peut modifier ses coordonnées, choisir le retrait ou répartir ses achats.

## V9.7 — Destinations de réception
- Ville du client : quartiers locaux communs et barème automatique.
- Hors ville : liste des villes configurées par les boutiques du panier, tarif fixe du moyen commun.
- Pour une expédition hors ville, le point de réception est à convenir avec le destinataire.
- Retrait gratuit et commandes de services sans livraison conservés.
- Aucune migration SQL.

## V9.8 — Listes de réception cumulées
Les quartiers de la ville du client, les villes hors de celle-ci et les moyens d’expédition sont cumulés à partir des boutiques du panier, sans doublons ni intersection obligatoire. Les choix sont vérifiés côté serveur. Le barème local est inchangé. Pour les expéditions, le tarif propre au vendeur est prioritaire ; si le vendeur ne dispose pas du moyen choisi, le plus bas tarif enregistré pour ce moyen dans le panier sert de référence. Les choix hors configuration sont signalés au client lors du calcul et au vendeur avant validation. Aucun paiement avant validation. Aucune migration SQL.

## V9.9 — Relance après règlement
Relance WhatsApp disponible après déclaration du règlement et après confirmation. Le numéro WhatsApp doit être renseigné. Aucun statut distinct de livraison ne permet encore de masquer la relance après réception. Aucune migration SQL.

## V9.9.1 — retour au circuit autonome et interface V10.2
Base fonctionnelle V9.9, navigation sans rechargement entre sections client et Super Admin, styles administratifs repris de V10.2. Super Admin limité aux boutiques, activations et récupération de mots de passe. Aucun endpoint de gestion centrale.

**Attention : avant retour depuis V10.x, sauvegarder D1 et vérifier les commandes centralisées.** Si la migration 0006 a été appliquée, exécuter `npx wrangler d1 execute mirabelle_d1 --remote --command "SELECT central,status,COUNT(*) AS nombre FROM gg_orders WHERE central=1 GROUP BY central,status"`. Si des lignes existent, ne pas déployer avant rapprochement des fonds, commandes, bénéficiaires de paiement et reversements. Cette archive ne convertit pas ces commandes et ne supprime aucune donnée centrale. Si aucune migration 0006 n’a été appliquée, cette requête n’est pas nécessaire. Pas de migration supplémentaire pour une installation V9.9.

## V9.9.2 — Historique client
- Articles cliquables dans le détail des achats payés ; relance retirée de ce popup uniquement.
- Suppression individuelle de l’historique client, sans supprimer la commande de Mes commandes ni les ventes et stocks de la boutique.
- Avant déploiement, appliquer la migration D1 0006 via `npm run migrate`.

## V9.9.3 — Mes favoris
Liste verticale de tous les favoris, liens de détail, retrait individuel et ajout au panier. Les articles indisponibles restent retirables. Réutilise le stockage client existant ; aucune nouvelle migration D1.

## V9.9.4 — Classement des commandes client
Les commandes payées et refusées sont exclusivement dans l’historique (sauf celles masquées par le client). Les commandes en attente ou validées restent dans Mes commandes jusqu’à la décision finale. Le classement est recalculé à chaque consultation ou actualisation. Les commandes refusées peuvent aussi être masquées. Aucune nouvelle migration D1. Il n’existe pas de statut distinct de livraison.

## V9.9.5 — Suppression des commandes refusées
Les commandes refusées non masquées restent dans Mes commandes, avec un bouton Supprimer. Les commandes payées restent exclusivement dans Mon historique d’achats. La suppression réutilise la migration 0006 et ne modifie pas les données boutique.

## Version 9.9.6
Confirmation de suppression des commandes dans une boîte de dialogue personnalisée, avec bouton rouge Supprimer et Annuler. Aucune migration supplémentaire.

## Version 9.9.7
- Option Informer l’acheteur dans la création et modification des produits/services. Message obligatoire si activé, 2 000 caractères maximum.
- Confirmation avant tout ajout ou augmentation de quantité ; contrôle côté serveur du message accepté. Annulation sans modification du panier.
- Stockage dans le JSON existant gg_data : aucune migration SQL supplémentaire.

## Version 9.9.8
- Aucun quota commercial de références par boutique, quel que soit le plan.
- Les images R2 déjà enregistrées ne sont plus vérifiées à chaque sauvegarde ; les nouvelles références restent contrôlées.
- Une erreur de sauvegarde ne bloque plus les sauvegardes suivantes.
- Les limites techniques de taille du stockage D1 existant restent applicables. Aucune migration supplémentaire.

## Version 9.9.9
- Publication différentielle : seuls les articles nouveaux, modifiés ou dépubliés entraînent une écriture dans gg_public.
- Enregistrement produit avant actualisation de l'interface, notification de succès après confirmation du serveur, conservation du formulaire en cas d'erreur et message HTTP explicite.
- Indicateur de version visible dans Produits & services. Pas de quota commercial d'articles ; limites techniques D1 et taille de l'état global toujours applicables.
- Aucune nouvelle migration. Tests SQLite locaux : ajouts successifs de 6 à 40 articles, sans réécriture des fiches précédentes ; tests existants de 250 articles. La cause exacte du blocage en production reste à confirmer.

## V10.1 — correction de compatibilité de la tarification (pilote)
Le barème est désormais stocké dans `gg_shipping_tariffs`, indépendamment des paramètres Wave/WhatsApp. À la première lecture, un ancien barème valide est repris automatiquement ; à défaut, le barème officiel est initialisé. Les anciennes tables restent intactes. Le worker crée automatiquement la table si nécessaire ; la migration additive `0008_shipping_tariffs.sql` est aussi fournie pour une application manuelle. Après déploiement, ouvrir la tarification en Super Admin, vérifier les tarifs, modifier/enregistrer puis recharger pour contrôler la persistance. Tests locaux : six configurations de schéma, droits, CSRF et conservation des paramètres anciens. Le nouveau circuit financier reste pilote et doit rester désactivé en production (`CENTRAL_PILOT` absent ou `false`). Aucune conversion des anciennes commandes centralisées.

## V10.2 — supervision (intégration partielle)
Tableau de bord commandes, regroupement par checkout, filtres date/ville/boutique/statut, détails et notifications manuelles aux boutiques pour le circuit pilote. Journal des déclarations d'envoi par canal et étape. Les anciennes commandes restent en consultation. La table de notification est créée à la consultation de la page; migration 0009 fournie. Aucun changement du circuit financier : paiement centralisé, réservation, entrepôt, logistique, trésorerie, remboursements et versements restent à implémenter. Ne pas activer CENTRAL_PILOT en production. Les tests existants et le test de regroupement passent; interface et notifications non testées sur Cloudflare.
