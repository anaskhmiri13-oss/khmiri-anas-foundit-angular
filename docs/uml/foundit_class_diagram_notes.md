# FoundIt — Notes du diagramme de classes

**Référence technique :** `backend/prisma/schema.prisma`, `backend/src/types.ts`, `backend/src/app.ts` et les routeurs Express actifs.  
**Périmètre fonctionnel actif :** authentification, catégories et signalements LOST/FOUND.  
**Statut :** documentation alignée sur la branche `feat/frontend-angular-foundit`.

## 1. Lecture du diagramme

Le diagramme distingue deux choses qui ne doivent pas être confondues :

- **Modèle actif de l'application** : `User`, `Category` et `ItemReport`, utilisés par les endpoints Express enregistrés.
- **Modèles hérités persistés** : `Claim` et `ContentFlag`, encore présents dans le schéma Prisma et la migration SQL initiale, mais sans route API active dans cette version.

Les classes représentent le modèle de données. Les fonctions Express sont représentées dans les diagrammes de séquence plutôt que comme des classes de service inventées.

## 2. Entités actives

### User

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `fullName` | VARCHAR(120) | Nom complet |
| `email` | VARCHAR(255) | Unique, normalisé à l'inscription |
| `passwordHash` | VARCHAR(255) | Hash bcrypt, jamais retourné |
| `phone` | VARCHAR(30), nullable | Facultatif |
| `sharePhoneAfterAcceptance` | Boolean | Champ conservé dans le schéma, hérité du périmètre Claim |
| `role` | UserRole | MEMBER par défaut ; ADMIN contrôlé côté serveur |
| `accountStatus` | AccountStatus | ACTIVE par défaut |
| `createdAt`, `updatedAt` | TIMESTAMPTZ | Horodatages |

Les routes d'authentification créent des comptes MEMBER actifs, vérifient le mot de passe avec bcrypt et émettent un JWT à la connexion. Le middleware recharge l'utilisateur et refuse les comptes suspendus. Le rôle n'est pas fourni par le formulaire d'inscription.

### Category

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `name` | VARCHAR(80) | Unique |
| `description` | TEXT, nullable | Facultatif |
| `isActive` | Boolean | Vrai par défaut |
| `createdAt`, `updatedAt` | TIMESTAMPTZ | Horodatages |

La consultation publique ne retourne que les catégories actives. La création, la modification et la suppression nécessitent une authentification et le rôle ADMIN. La suppression est refusée tant que des annonces référencent la catégorie.

### ItemReport

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `title` | VARCHAR(160) | Titre |
| `description` | TEXT | Description |
| `type` | ItemType | LOST ou FOUND |
| `country`, `city` | VARCHAR(100) | Localisation |
| `locationDetails` | TEXT, nullable | Précision facultative |
| `itemDate` | DATE | Date de perte ou de découverte |
| `imageUrl` | TEXT, nullable | URL facultative |
| `moderationStatus` | ModerationStatus | PENDING par défaut |
| `resolutionStatus` | ResolutionStatus | OPEN par défaut |
| `userId` | UUID | FK obligatoire vers User |
| `categoryId` | UUID | FK obligatoire vers Category |
| `createdAt`, `updatedAt` | TIMESTAMPTZ | Horodatages |
| `deletedAt` | TIMESTAMPTZ, nullable | Suppression logique |

Une annonce nouvellement créée reçoit les statuts PENDING / OPEN. La liste et le détail publics masquent les annonces non approuvées, résolues ou supprimées. La modification d'un champ principal d'une annonce APPROVED la renvoie à PENDING. La suppression d'une annonce renseigne `deletedAt`.

## 3. Énumérations réellement définies

| Énumération | Valeurs |
|---|---|
| UserRole | MEMBER, ADMIN |
| AccountStatus | ACTIVE, SUSPENDED |
| ItemType | LOST, FOUND |
| ModerationStatus | PENDING, APPROVED, REJECTED |
| ResolutionStatus | OPEN, IN_PROGRESS, RESOLVED |
| ClaimType (héritée) | OWNER_CLAIM, FINDER_SIGNAL |
| ClaimStatus (héritée) | PENDING, ACCEPTED, REJECTED, CANCELLED, COMPLETED |
| FlagReason (héritée) | SPAM, INAPPROPRIATE, FRAUD, DUPLICATE, OTHER |
| FlagStatus (héritée) | PENDING, UNDER_REVIEW, ACTION_TAKEN, DISMISSED |

## 4. Associations et cardinalités

| Relation | Cardinalité | Justification |
|---|---|---|
| User — ItemReport | User 1 / ItemReport 0..* | Chaque annonce possède exactement un auteur ; un utilisateur peut publier plusieurs annonces. |
| Category — ItemReport | Category 1 / ItemReport 0..* | Chaque annonce référence exactement une catégorie ; une catégorie peut être utilisée par plusieurs annonces. |
| User — Claim | User 1 / Claim 0..* | FK `claims.claimant_id`, modèle hérité. |
| ItemReport — Claim | ItemReport 1 / Claim 0..* | FK `claims.item_report_id`, modèle hérité. |
| User — ContentFlag | User 1 / ContentFlag 0..* | FK `content_flags.reporter_id`, modèle hérité. |
| ItemReport — ContentFlag | ItemReport 1 / ContentFlag 0..* | FK `content_flags.item_report_id`, modèle hérité. |

Les cardinalités sont déduites des FK obligatoires et des relations Prisma. Le côté parent peut exister sans enfant ; chaque ligne enfant référence exactement un parent.

## 5. Services et routes actifs

Aucun service de matching, client FastAPI ou DTO IA n'est représenté : ces éléments ne sont pas présents dans l'application Express active.

| Domaine | Routes actives | Autorisations principales |
|---|---|---|
| Authentification | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Inscription/connexion publiques ; logout et profil protégés |
| Catégories | `GET /api/categories`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` | Lecture publique ; écritures ADMIN |
| Signalements | `GET /api/reports`, `GET /api/reports/:id`, `POST /api/reports`, `PATCH /api/reports/:id`, `DELETE /api/reports/:id`, `PATCH /api/reports/:id/moderation` | Lecture publique filtrée ; création authentifiée ; modification/suppression propriétaire ou ADMIN ; modération ADMIN |

La route de modération modifie uniquement `moderationStatus` (PENDING, APPROVED ou REJECTED). Il n'existe pas d'endpoint actif de file d'attente des annonces en attente. L'API de catégories est disponible, mais l'interface d'administration Angular n'est pas livrée dans cette version.

## 6. Modèles hérités : statut technique

`Claim` et `ContentFlag` figurent toujours dans `backend/prisma/schema.prisma` et dans `backend/prisma/migrations/20261130000000_init/migration.sql`. Leurs tables et relations ne sont donc pas effacées de la base de données.

Cependant, `backend/src/app.ts` n'enregistre que les routeurs `/api/auth`, `/api/categories` et `/api/reports`. Les parcours de demande de mise en relation, de restitution et de signalement de contenu ne sont pas exposés dans l'API actuelle. Ils sont par conséquent exclus des cas d'utilisation et des séquences actives.

Le matching IA (Python/FastAPI/PyTorch) n'est pas une fonctionnalité implémentée dans cette branche et ne fait pas partie du modèle actif.

## 7. Limites de ce diagramme

- Le diagramme décrit les données et leurs relations ; il ne signifie pas que chaque champ est exposé dans les réponses publiques.
- `passwordHash` n'est jamais exposé par les DTO publics.
- `userId` est retiré de la représentation publique d'une annonce ; le détail ajoute un identifiant de propriétaire pour les contrôles d'interface.
- Les règles d'accès et les transitions de statut sont détaillées dans les diagrammes de séquence et dans le code backend.
- Les modèles hérités sont affichés uniquement pour conserver la cohérence entre UML, Prisma et PostgreSQL.