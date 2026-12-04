# V10.4 — intégration partielle, validation locale
Base : V10.3 fournie. Intégration du moteur et de l'écran tarifaire V10.2, stockage D1 indépendant, vérification du panier côté serveur, correction de l'écriture des paramètres Wave/WhatsApp si l'ancienne colonne tariff existe. Les frais sont répartis par mode de transport et proportionnellement à la valeur physique. Les anciennes commandes gardent leurs montants.

## Déploiement de test uniquement
Sauvegarder D1 et R2. Utiliser une copie de la base et un environnement de prévisualisation. Ne pas rejouer les migrations ALTER TABLE déjà appliquées. Vérifier le schéma de la migration 0006_central_orders.sql ; selon l'historique D1, une réconciliation manuelle des colonnes peut être nécessaire. 0010_shipping_tariffs.sql est idempotente, la table est également créée à la demande. Configurer DB, KV, MEDIA et le lien Wave de test. Exécuter npm test (Node 22+ avec node:sqlite), puis contrôler les écrans dans le navigateur.

## Limites bloquantes pour les fonds réels
La base V10.3 traite encore les paiements par sous-commande et non par panier unique. La réservation préalable des stocks, les révisions partielles, les remboursements, les dépôts groupés et l'ensemble des rapports ne sont pas finalisés. Le rapprochement complet avec la V10.2 (favoris, historique, catalogue et autres améliorations) n'a pas été validé. Pas de test sur Cloudflare réel. Ne pas utiliser pour des transactions commerciales réelles avant correction et validation de ces points. Aucun déploiement effectué.
