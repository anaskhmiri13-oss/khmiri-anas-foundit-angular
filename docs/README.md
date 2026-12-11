# Documentation FoundIt

Documentation du projet sur la branche `feat/private-messaging` :

- `cahier-des-charges/` : exigences fonctionnelles, règles de gestion et exigences non fonctionnelles.
- `uml/` : diagrammes de cas d'utilisation, de classes et de séquence (distinction explicite entre parcours actifs as-built et séquences historiques conservées sans suppression : `Claim` et matching IA).
- `api/` : contrat API as-built (`foundit-api.md`).
- `database/` : modèle relationnel, schéma Prisma/SQL documentaires et notes.

Repères d'alignement as-built :
- Accès public (visiteur) : consultation/recherche (excluant annonces non `APPROVED`, `RESOLVED` ou supprimées), inscription et connexion (non réservées au membre).
- Espace membre authentifié : gestion de ses signalements, résolution (propriétaire ou `ADMIN`, annonce obligatoirement `APPROVED`), et messagerie privée (utilisateur connecté non propriétaire sur annonce `APPROVED`, `OPEN`, non supprimée ; `409 CONVERSATION_EXISTS` récupéré par Angular).
- Administration : l'écran Angular `/admin/categories` existe (`GET /api/categories/admin`) ; la modération (`PATCH /api/reports/:id/moderation`) reste uniquement API, sans écran Angular dédié ni file d'attente `PENDING`.
