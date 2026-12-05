# DIABO BOUTIQUE V10.12 — Catalogue sécurisé

## Mise à jour V10.12

- Correction de l’identifiant résiduel du formulaire : un nouvel article ne remplace plus l’article précédemment modifié.
- Références générées au-delà du maximum existant, y compris les articles archivés ; aucun plafond de cinq ou six articles.
- Protection serveur contre la disparition accidentelle d’articles dans un instantané incomplet. La suppression explicite reste un archivage ; la restauration volontaire d’une sauvegarde reste possible après confirmation.
- Aucune nouvelle migration D1. Conserver la base et les liaisons existantes. Déployer le dossier public complet, fermer les anciens onglets de gestion et effectuer un rechargement forcé.
- Test local : 250 ajouts consécutifs et rechargements, modification et archivage ; voir TESTS-V10.12.txt. Le catalogue repose toujours sur un instantané D1 (limite technique de 1,7 million de caractères, hors images R2) : aucune limite fixe en nombre d’articles, mais capacité non infinie.
- Les produits déjà écrasés ne sont pas reconstitués par le correctif. Consulter une sauvegarde antérieure ou une restauration D1 sur une copie distincte ; ne jamais écraser la base active pour récupérer un seul produit.


## Déploiement obligatoire

1. Sauvegarder D1 et R2. Tester sur une copie de la base avant production.
2. Depuis le projet, exécuter `npx wrangler d1 migrations apply mirabelle_d1 --remote` (migration 0006). Ne pas recréer D1, KV ou R2.
3. Déployer le dossier `public` avec la configuration existante, puis ouvrir Super Admin > Paiement. Renseigner et vérifier le véritable lien marchand Wave de DIABO BOUTIQUE et le WhatsApp central. Le compte Wave des boutiques n'est plus utilisé pour les nouvelles commandes.
4. Tester une commande de faible montant de bout en bout avec un compte client et une boutique de test.

## Fonctionnement

- Toutes les nouvelles sous-commandes et les anciennes commandes encore en attente de validation sont centralisées. Les commandes déjà acceptées ou payées avant la migration restent dans leur circuit d'origine afin de ne pas changer le bénéficiaire d'un paiement potentiellement déjà effectué. Le Super Admin voit aussi cet historique.
- Transmission par le Super Admin, acceptation boutique, paiement Wave déclaré par le client, rapprochement manuel par le Super Admin, stock et vente boutique enregistrés. Le vendeur ne reçoit pas de fonds en caisse avant le reversement. Les frais de livraison sont conservés dans la trésorerie centrale, hors chiffre d'affaires boutique. Aucun taux de commission n'a été fixé : reversement intégral du sous-total articles, après livraison/prestation terminée, en une fois. Le transfert réel est effectué hors application, puis enregistré avec référence.
- Dépôt de colis, quantité, observations, étiquette 100 x 150 mm par colis, expédition puis confirmation livraison. Retrait gratuit à l'entrepôt pour les nouvelles commandes. Pour les services, confirmation de réalisation sans colis. L'étiquette reprend la liste de la sous-commande (pas une ventilation par colis) ; contrôler l'impression si la liste est longue. Les étiquettes contiennent des coordonnées personnelles : accès réservé à l'administration.
- Trésorerie des commandes centralisées : entrées rapprochées, sorties charges et reversements, dettes boutiques et solde théorique. Ne pas confondre avec le solde du compte Wave ni les abonnements historiques. Bilan par boutique imprimable.
- Les références de paiements centralisés sont uniques, avec contrôle du montant exact et des droits. Les stocks ne sont pas réservés avant paiement ; vérifier disponibilité avant d'accepter et traiter manuellement les litiges. Remboursements, annulations après règlement, reversements partiels, rapprochement automatique Wave et ventilation par colis ne sont pas implémentés. Vérifier les conditions contractuelles Wave et les obligations applicables avant encaissement pour compte de tiers.

## Notifications manuelles exclusivement

Le Super Admin dispose de liens WhatsApp et SMS préremplis dans les actions des commandes, adaptés à leur état : transmission boutique, confirmation client, paiement, réception entrepôt, expédition, livraison et reversement. Le Super Admin vérifie puis envoie chaque message dans son application. Aucun appel API Meta ni SMS automatique, aucune preuve d’envoi ou de réception enregistrée. Les frais SMS éventuels dépendent de l’opérateur. Les statuts internes restent indépendants des messages externes. Aucune migration supplémentaire au-delà de 0006 de la V10.0.

## Vérifications locales

`npm test` couvre le nouveau cycle central, les droits, paiements, stocks, colis, reversements, charges, tarifs, services et R2 simulé. Le rendu navigateur, les étiquettes physiques, les liens WhatsApp/SMS et le paiement Wave réel restent à valider avant production.

---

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

## V10.2 — Navigation stable et interfaces administratives
Navigation interne sans rechargement complet entre les sections Super Admin, client et catalogue d'accueil. Menu conservé, lien actif et indicateur de chargement. Les pages centrales utilisent des formulaires adaptatifs, des tableaux harmonisés et des actions différenciées. Les anciennes liaisons et la migration 0006 restent inchangées. Aucun nouveau SQL. Les commissions proposées ne sont pas intégrées dans cette version. Tests métier et syntaxe vérifiés ; rendu navigateur à valider après déploiement.

## V10.3 — Suivi des notifications manuelles
Après envoi réel via WhatsApp ou SMS, confirmer le canal utilisé. Les deux liens sont désactivés pour ce destinataire et cette étape, avec date de confirmation. Les notifications de la nouvelle étape sont disponibles automatiquement. Données persistées dans D1 (colonnes shop_notice/client_notice de la migration 0006). Aucun accusé de réception externe ni historique exhaustif des étapes : le dernier envoi par destinataire est conservé. Aucune migration supplémentaire.

### V10.5 — Catalogue et information acheteur
Réintégration ciblée depuis V9.9.10 dans V10.4 : suppression logique des articles avec confirmation, exclusion des articles archivés du catalogue, des étiquettes et des nouvelles ventes manuelles ; conservation des références historiques. Option Informer l’acheteur (message obligatoire, 2 000 caractères maximum), confirmation avant ajout et augmentation de quantité, vérification de l’information côté serveur. Données dans le JSON existant : aucune migration supplémentaire pour ces deux fonctions. Les tests npm et les contrôles syntaxiques locaux passent. Le rendu navigateur et le déploiement Cloudflare ne sont pas vérifiés. Les limites du circuit centralisé V10.4 restent applicables (voir LIMITES-V10.4.md).

### V10.6 — Espace client
- Favoris en liste verticale, retrait explicite même pour les articles indisponibles.
- Les commandes centralisées payées mais non livrées restent dans Mes commandes ; les commandes livrées et prestations terminées passent dans l'historique. Les anciennes commandes non centralisées payées restent dans l'historique. Les refusées restent dans Mes commandes jusqu'au retrait.
- Le retrait personnel des commandes refusées ou terminées ne modifie ni la vente ni la commande originale. La nouvelle table `gg_client_hidden_orders` est créée à la demande ; migration idempotente `0011_client_hidden_orders.sql` disponible. Les anciens masquages `client_history_hidden`, si présents, sont respectés.
- Liens vers les fiches publiques des articles dans l'historique (les articles retirés du catalogue restent indisponibles), sans bouton de relance.
- Tests locaux : `npm test` sous Node 22 ; voir `TESTS-V10.6.txt`. Interface et déploiement Cloudflare non testés en production. Les limites financières documentées dans `LIMITES-V10.4.md` restent applicables.


### V10.7 — Étiquette récapitulative de dépôt
- Super Admin > Entrepôt > Enregistrer le dépôt : sélectionner les commandes physiques payées, en préparation, de la même boutique (1 à 40), puis saisir le nombre total de colis réellement reçus.
- Une opération atomique associe une référence DEP unique à toutes les commandes. Les anciens dépôts individuels restent consultables et imprimables.
- Après enregistrement, le dépôt apparaît dans le registre avec les informations complètes et le bouton d'impression. Une seule page de 100 × 100 mm est générée, indépendamment du nombre de colis.
- Choisir le papier 100 × 100 mm, l'échelle 100 %, sans marges ni en-têtes/pieds de page. Si les informations dépassent la capacité physique, la version abrégée le signale et renvoie au détail via le QR.
- QR généré localement sans prestataire externe, contient uniquement une URL et la référence du dépôt. Le détail nécessite une session Super Admin. Les données imprimées restent confidentielles : utiliser les étiquettes dans le circuit logistique autorisé.
- Aucun nouveau schéma D1 pour cette version : réutilisation de gg_orders.parcel. Les migrations précédentes doivent rester appliquées. Sauvegarder les données avant déploiement.
- Tests : voir TESTS-V10.7.txt. L'impression matérielle et la production Cloudflare restent à vérifier.
- QRCode for JavaScript, Kazuhiko Arase, MIT, modules locaux issus de qrcode-terminal 0.12.0 ; voir THIRD-PARTY-NOTICES.txt.


### V10.8 — Bordereau de dépôt 10 × 15 cm et registre horizontal
- Le bordereau logistique utilise une présentation de type facture : logo, référence, boutique, date, statistiques, tableau des articles par commande, destinataire, destination et QR de suivi. Il ne constitue pas une facture de vente.
- Format portrait 100 mm de largeur × 150 mm de hauteur, à imprimer à 100 %, sans marges ni en-têtes. Une seule étiquette par dépôt ; si le contenu dépasse la capacité, un résumé explicite et le QR donnent accès au document complet.
- Registre des dépôts sous forme de tableau de largeur fixe, sans retour à la ligne ni barre de défilement horizontal. Les valeurs longues sont abrégées visuellement et accessibles intégralement via Détails. Les actions des commandes sont accessibles depuis un bouton Actions, afin de préserver la largeur du registre.
- Aucune migration D1 supplémentaire. Les dépôts existants conservent leurs références et restent imprimables.
- Tests locaux automatisés : TESTS-V10.8.txt. Le rendu navigateur n'a pas pu être vérifié car le binaire Chromium local est absent ; vérifier à l'écran et sur l'imprimante avant production.

### V10.9 — Bordereau de livraison
- Le bordereau de dépôt V10.8 reste inchangé. Un bordereau de livraison individuel par commande physique payée et reçue à l'entrepôt est désormais imprimable depuis Entrepôt > Actions, Détails de la commande ou Détails du dépôt.
- Format portrait 100 × 150 mm ; référence BL dérivée de l'identifiant de commande, référence du dépôt, boutique, destinataire, adresse, mode de livraison, date d'édition, statut enregistré, articles et quantités, zones de signature du remettant et du destinataire.
- Le QR renvoie au dépôt associé, après authentification Super Admin. L'impression ne modifie pas les statuts et ne confirme pas la remise. Les commandes livrées restent réimprimables.
- Pour une liste trop longue, le bordereau affiche un avertissement et renvoie au détail intégral dans le dépôt via le QR.
- Aucun changement du schéma D1. Tests automatisés : TESTS-V10.9.txt. Le rendu à l'imprimante et dans le navigateur de production reste à vérifier.

### V10.10 — Commandes générales et Trésorerie générale
- Registres compacts à colonnes fixes, une ligne par enregistrement, valeurs longues abrégées visuellement et consultation complète dans les détails.
- Les commandes conservent leurs actions métier, notifications et impressions, regroupées sous Actions. L'historique antérieur utilise également le registre horizontal.
- La trésorerie affiche les six indicateurs sur une ligne sur grand écran, un formulaire de charge horizontal et un journal avec recherche, filtre entrée/sortie et détails complets. Les calculs financiers et le serveur restent inchangés.
- Sur écrans étroits, les indicateurs et le formulaire s'adaptent à la largeur disponible ; les cellules restent sur une seule ligne. Aucune nouvelle migration SQL.
- Tests locaux : TESTS-V10.10.txt. Rendu navigateur et production non vérifiés.

### V10.11 — Bilans, paiement central et tarification
- Bilans des boutiques : registre horizontal, montants alignés, détail par boutique, impression conservée.
- Paiement central : lien Wave, WhatsApp et validation alignés sur grand écran ; adaptation sur petit écran ; confirmation d'enregistrement intégrée à la page.
- Tarification : paramètres minimum/maximum/activation alignés, paliers numérotés, champs éditables de largeur proportionnée, ajout/suppression/enregistrement conservés.
- Les calculs, les neuf paliers existants et les API serveur ne sont pas modifiés. Aucune migration supplémentaire.
- Tests automatisés : TESTS-V10.11.txt. Le rendu navigateur et la production restent à vérifier.
