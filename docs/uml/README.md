# Diagrammes UML — FoundIt

Les diagrammes sont maintenus en fichiers PlantUML (`.puml`) éditables et versionnables. Cette documentation décrit l'état actuel du projet sur la branche `feat/private-messaging` (Angular + API Express/TypeScript + PostgreSQL/Prisma).

## Périmètre fonctionnel représenté

- Visiteur (accès public) : consultation, recherche et filtrage des annonces publiques (excluant les annonces non `APPROVED`, `RESOLVED` ou supprimées logiquement), inscription et connexion (actions publiques non réservées au membre authentifié).
- Membre authentifié (`MEMBER`, JWT) : consultation de sa session (`/auth/me`), déconnexion et création de signalements `LOST` / `FOUND`.
- Consultation de « Mes signalements » (membre connecté) et détail propriétaire/admin (`/reports/mine/:id`).
- Modification et suppression logique (`deletedAt`) d'un signalement par son propriétaire ou un `ADMIN`.
- Résolution d'un signalement par son propriétaire ou un `ADMIN` (`PATCH /api/reports/:id/resolve` + actions Angular) : annonce obligatoirement `APPROVED`, action idempotente.
- Gestion des catégories : consultation publique des catégories actives (`GET /api/categories`) ; gestion admin complète (`GET /api/categories/admin`, `POST`/`PATCH`/`DELETE /api/categories`) via l'écran Angular `/admin/categories` (`adminGuard`).
- Modération d'un signalement par `ADMIN` via l'API (`PATCH /api/reports/:id/moderation`), sans écran Angular dédié ni file d'attente `PENDING`.
- Messagerie privée liée à une annonce : création réservée à un utilisateur connecté non propriétaire pour une annonce `APPROVED`, `OPEN` et non supprimée (`POST /api/conversations` renvoie `409 CONVERSATION_EXISTS` si la conversation existe déjà ; Angular récupère alors la conversation existante), et échange/marquage lu (`/messages`, `/messages/:id`).

Les demandes Claim, les signalements ContentFlag et le matching IA ne sont pas des parcours actifs implémentés dans cette version.

## Diagrammes de cas d'utilisation

| Fichier | Contenu |
|---|---|
| [foundit_use_case_global.puml](foundit_use_case_global.puml) | Vue globale : Visiteur (non authentifié), Membre authentifié (`MEMBER`), Administrateur (`ADMIN`) ; consultation/auth publiques, espace membre (dont résolution), messagerie, administration. |
| [foundit_use_case_member.puml](foundit_use_case_member.puml) | Distinction Visiteur (inscription/connexion publiques) vs Membre authentifié (session, signalements dont résolution, messagerie privée). |
| [foundit_use_case_admin.puml](foundit_use_case_admin.puml) | Cas administrateur : gestion catégories (`/admin/categories` + API) et modération/résolution (`APPROVED` requise). |

**Limites UI / exposition :** l'écran Angular d'administration des catégories (`/admin/categories`, `adminGuard`) existe et utilise `GET /api/categories/admin`. En revanche, la modération reste disponible uniquement par API (`PATCH /api/reports/:id/moderation`), sans écran Angular dédié ni file d'attente `PENDING`. La résolution (`PATCH /api/reports/:id/resolve`, propriétaire ou `ADMIN`, annonce `APPROVED` requise) est disponible côté API et déclenchable dans Angular (détail / « Mes signalements »). La messagerie privée est disponible en Angular (`/messages`, `/messages/:id`) pour les membres authentifiés.

## Diagramme de classes

| Fichier | Contenu |
|---|---|
| [foundit_class_diagram.puml](foundit_class_diagram.puml) | Modèles actifs (User, Category, ItemReport, Conversation, Message) et modèles hérités (Claim, ContentFlag) séparés. |
| [foundit_class_diagram_notes.md](foundit_class_diagram_notes.md) | Attributs, relations, statuts, routes actives et statut des modèles hérités. |

## Diagrammes de séquence actifs

| Fichier | Scénario |
|---|---|
| [foundit_sequence_authentication.puml](foundit_sequence_authentication.puml) | Inscription, connexion, restauration de session et déconnexion. |
| [foundit_sequence_publish_report.puml](foundit_sequence_publish_report.puml) | Création d'un signalement (statuts initiaux backend actuels). |
| [foundit_sequence_public_search.puml](foundit_sequence_public_search.puml) | Recherche publique avec filtres/pagination et détail public. |
| [foundit_sequence_update_delete_report.puml](foundit_sequence_update_delete_report.puml) | Modification et suppression logique d'un signalement. |
| [foundit_sequence_category_management.puml](foundit_sequence_category_management.puml) | Gestion des catégories (écran Angular `/admin/categories` + `GET /api/categories/admin`, `POST`/`PATCH`/`DELETE`). |
| [foundit_sequence_admin_moderation.puml](foundit_sequence_admin_moderation.puml) | Mise à jour du statut de modération par `ADMIN` (API uniquement, sans écran Angular ni file d'attente ; rappel visibilité publique). |

Voir [les notes des séquences](foundit_sequence_diagrams_notes.md). La messagerie privée est implémentée côté backend/frontend, mais un diagramme de séquence dédié reste à produire.

## Scénarios historiques conservés

Les fichiers ci-dessous sont conservés sans suppression comme traces historiques / non actives (non implémentés dans l'application actuelle) :

- [foundit_sequence_create_claim.puml](foundit_sequence_create_claim.puml)
- [foundit_sequence_claim_resolution.puml](foundit_sequence_claim_resolution.puml)
- [foundit_sequence_ai_matching.puml](foundit_sequence_ai_matching.puml)

Ils ne doivent pas être interprétés comme des parcours actifs.

## Modèle relationnel

Le modèle relationnel et les snapshots Prisma/SQL sont documentés dans [`../database/README.md`](../database/README.md). Le schéma physique conserve aussi les modèles hérités (`claims`, `content_flags`) sans routes actives.

## Prévisualisation

Dans VS Code, ouvrir un fichier `.puml`, puis lancer `PlantUML: Preview Current Diagram` (extension PlantUML + Java/Graphviz selon votre installation).
