# FoundIt — Notes du diagramme de classes

**Référence technique :** `backend/prisma/schema.prisma`, `backend/src/types.ts`, `backend/src/app.ts`, `backend/src/auth.ts`, `backend/src/categories.ts`, `backend/src/reports.ts`, `backend/src/conversations.ts`, `backend/src/store.ts`.
**Périmètre as-built :** authentification, catégories, signalements LOST/FOUND, messagerie privée (conversations/messages). Branche de référence documentaire : `feat/private-messaging`.

## 1. Lecture du diagramme

Le diagramme distingue deux choses qui ne doivent pas être confondues :

- **Modèle actif exposé par l'API** : `User`, `Category`, `ItemReport`, `Conversation`, `Message` — utilisés par les routeurs Express enregistrés.
- **Modèles hérités persistés** : `Claim` et `ContentFlag` — encore présents dans le schéma Prisma et les migrations SQL, mais **sans route API active** dans cette version.

Les classes représentent le modèle de données (Prisma / types). Les règles d'autorisation et les workflows sont portés par les handlers Express et le store, non par des classes de service fictives.

## 2. Entités actives

### User

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `fullName` | VARCHAR(120) | Nom complet |
| `email` | VARCHAR(255) | Unique, normalisé à l'inscription |
| `passwordHash` | VARCHAR(255) | Hash bcrypt, jamais retourné |
| `phone` | VARCHAR(30) | Optionnel |
| `sharePhoneAfterAcceptance` | BOOLEAN | Préférence persistée (pas de workflow Claim actif exposé) |
| `role` | `UserRole` | `MEMBER` par défaut |
| `accountStatus` | `AccountStatus` | `ACTIVE` ou `SUSPENDED` |
| `createdAt` / `updatedAt` | TIMESTAMPTZ | Audit |

### Category

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `name` | VARCHAR(80) | Unique |
| `description` | TEXT | Optionnelle |
| `isActive` | BOOLEAN | Filtre les catégories proposées en création de signalement |
| `createdAt` / `updatedAt` | TIMESTAMPTZ | Audit |

### ItemReport

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `title` | VARCHAR(160) | Titre |
| `description` | TEXT | Description |
| `type` | `ItemType` | `LOST` ou `FOUND` |
| `country` | VARCHAR(100) | Pays |
| `city` | VARCHAR(100) | Ville |
| `locationDetails` | TEXT | Optionnel |
| `itemDate` | DATE | Date de perte/trouvaille (non future à la validation) |
| `imageUrl` | TEXT | URL optionnelle |
| `moderationStatus` | `ModerationStatus` | Défaut schéma Prisma : `PENDING` |
| `resolutionStatus` | `ResolutionStatus` | Défaut schéma Prisma : `OPEN` |
| `userId` | UUID | Auteur (`User`) |
| `categoryId` | UUID | Catégorie (`Category`) |
| `createdAt` / `updatedAt` | TIMESTAMPTZ | Audit |
| `deletedAt` | TIMESTAMPTZ | Suppression logique |

### Conversation

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `itemReportId` | UUID | Annonce concernée (`ItemReport`) |
| `ownerId` | UUID | Propriétaire de l'annonce (`User`) |
| `interestedUserId` | UUID | Utilisateur intéressé (`User`) |
| `lastMessageAt` | TIMESTAMPTZ | Date du dernier message (nullable) |
| `createdAt` / `updatedAt` | TIMESTAMPTZ | Audit |

Contraintes/règles réelles : unicité (`itemReportId`, `interestedUserId`) ; interdiction d'auto-conversation ; création autorisée seulement si l'annonce est `APPROVED`, `OPEN` et non supprimée.

### Message

| Attribut | Type | Remarque |
|---|---|---|
| `id` | UUID | Clé primaire |
| `conversationId` | UUID | Conversation parente |
| `senderId` | UUID | Expéditeur (`User`) |
| `content` | TEXT | Contenu (1..2000 côté validation API) |
| `readAt` | TIMESTAMPTZ | Date de lecture (nullable) |
| `createdAt` | TIMESTAMPTZ | Date de création |

## 3. Modèles hérités persistés (non exposés par des routes actives)

### Claim

Présent dans Prisma/migration initiale (`claims`, enums `claim_type`/`claim_status`, index, règle d'unicité partielle ACCEPTED en SQL). **Aucune route `/api/claims` ni route claim sous reports n'est enregistrée** dans `app.ts`.

### ContentFlag

Présent dans Prisma/migration initiale (`content_flags`, enums `flag_reason`/`flag_status`). **Aucune route de signalement de contenu n'est enregistrée** dans `app.ts`.

Ces modèles sont conservés dans le diagramme pour refléter fidèlement la base ; ils ne représentent pas des fonctionnalités actives exposées.

## 4. Relations

| Relation | Cardinalité | Statut | Implémentation |
|---|---|---|---|
| User publie ItemReport | 1..0..* | Actif | `item_reports.user_id -> users.id` |
| Category classe ItemReport | 1..0..* | Actif | `item_reports.category_id -> categories.id` |
| ItemReport a des Conversation | 1..0..* | Actif | `conversations.item_report_id -> item_reports.id` |
| User (owner) participe à Conversation | 1..0..* | Actif | `conversations.owner_id -> users.id` |
| User (intéressé) participe à Conversation | 1..0..* | Actif | `conversations.interested_user_id -> users.id` |
| Conversation contient Message | 1..0..* | Actif | `messages.conversation_id -> conversations.id` |
| User envoie Message | 1..0..* | Actif | `messages.sender_id -> users.id` |
| User soumet Claim | 1..0..* | Hérité | `claims.claimant_id -> users.id` |
| ItemReport reçoit Claim | 1..0..* | Hérité | `claims.item_report_id -> item_reports.id` |
| User signale ContentFlag | 1..0..* | Hérité | `content_flags.reporter_id -> users.id` |
| ItemReport fait l'objet de ContentFlag | 1..0..* | Hérité | `content_flags.item_report_id -> item_reports.id` |

## 5. Règles métier reflétées par le backend actuel

- **Authentification** : inscription/login/me/logout ; JWT Bearer ; utilisateur rechargé depuis le store à chaque requête protégée ; compte `SUSPENDED` refusé.
- **Catégories** : `GET /api/categories` public (actives). `GET /api/categories/admin` + POST/PATCH/DELETE réservés ADMIN. Suppression refusée si la catégorie est utilisée (`CATEGORY_IN_USE`).
- **Signalements (création)** : `POST /api/reports` authentifié ; auteur = JWT ; catégorie existante/active ; `itemDate` valide et non future ; statuts initiaux imposés par le backend = **`APPROVED` / `OPEN`**.
- **Signalements (lecture)** : `GET /api/reports` public (filtres + pagination) et `GET /api/reports/:id` public ne retournent que les annonces **APPROVED, non RESOLVED, non supprimées**. `GET /api/reports/mine` retourne les annonces non supprimées du compte authentifié (filtres/pagination). `GET /api/reports/mine/:id` : propriétaire ou ADMIN.
- **Signalements (modification)** : `PATCH /api/reports/:id` propriétaire ou ADMIN ; validation partielle ; catégorie active si fournie ; `itemDate` non future si fournie ; **pas de retour automatique à `PENDING`**.
- **Modération** : `PATCH /api/reports/:id/moderation` ADMIN ; `moderationStatus` ∈ {`PENDING`,`APPROVED`,`REJECTED`}.
- **Résolution** : `PATCH /api/reports/:id/resolve` propriétaire ou ADMIN ; annonce doit être `APPROVED` ; marque `RESOLVED` (idempotente si déjà résolue).
- **Suppression** : `DELETE /api/reports/:id` propriétaire ou ADMIN ; suppression logique (`deletedAt`).
- **Messagerie** : routes `/api/conversations` actives (liste, création, détail, liste messages, envoi message, marquage lu). Accès participant uniquement. Création/envoi soumis aux règles d'éligibilité de l'annonce (APPROVED/OPEN/non supprimée) et anti-auto-conversation/anti-doublon.

## 6. Routes/backend réellement exposés (synthèse)

Le tableau ci-dessous répertorie les **routes métier** exposées par les routeurs enregistrés.

| Domaine | Routes actives (métier) | Accès |
|---|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Public / Auth |
| Catégories | `GET /api/categories`, `GET /api/categories/admin`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` | Public / ADMIN |
| Signalements | `GET /api/reports`, `POST /api/reports`, `GET /api/reports/mine`, `GET /api/reports/mine/:id`, `GET /api/reports/:id`, `PATCH /api/reports/:id`, `PATCH /api/reports/:id/moderation`, `PATCH /api/reports/:id/resolve`, `DELETE /api/reports/:id` | Public / Auth / Owner ou ADMIN / ADMIN |
| Conversations | `GET /api/conversations`, `POST /api/conversations`, `GET /api/conversations/:id`, `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/messages`, `PATCH /api/conversations/:id/messages/:messageId/read` | Auth + participant |

Aucun routeur n'est enregistré pour Claim, ContentFlag, matching IA, ou administration utilisateurs/stats.

### Routes techniques également présentes (`backend/src/app.ts`)

| Route | Rôle | Accès |
|---|---|---|
| `GET /api/health` | Sonde de disponibilité de l'API | Public |
| `GET /api-docs.json` | Spécification OpenAPI JSON | Public |
| `GET /api-docs` | Interface Swagger UI | Public |

## 7. Invariants techniques à retenir

- Les champs `updatedAt` sont gérés côté Prisma/DB (`@updatedAt` + trigger SQL de migration).
- `email` (User) et `name` (Category) sont uniques.
- Conversation a une contrainte d'unicité (`itemReportId`, `interestedUserId`).
- Les relations Prisma critiques utilisent `onDelete: Restrict`.
- La contrainte "un seul claim ACCEPTED par report" est une règle SQL/migration (partielle) héritée ; elle n'est pas gérée par Prisma Client et aucun workflow claim n'est exposé.
- La présence de `Claim`/`ContentFlag` en base ne signifie pas exposition fonctionnelle.

## 8. Limites de cette version

- Pas de workflow Claim/ContentFlag exposé.
- Pas de matching IA.
- Pas d'interface d'administration Angular complète (seule une gestion de catégories existe côté frontend, hors périmètre de ce diagramme de classes backend).
- La messagerie est implémentée côté backend/API ; tout diagramme de séquence messagerie dédié reste à produire/valider séparément.