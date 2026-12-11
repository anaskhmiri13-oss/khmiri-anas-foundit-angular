# FoundIt — Modèle relationnel PostgreSQL (as-built)

**Référence technique principale :** `backend/prisma/schema.prisma` + migrations backend dans `backend/prisma/migrations/`.
**Migrations source (ordre) :**
- `20261130000000_init/migration.sql` (schéma initial : users, categories, item_reports, claims, content_flags + enums/contraintes/index/triggers)
- `20261211000000_add_private_messaging/migration.sql` (messagerie privée : conversations, messages + contraintes/index/trigger)

**Base Docker :** PostgreSQL 16.
**Périmètre applicatif actif exposé par l'API :** `users`, `categories`, `item_reports`, `conversations`, `messages`.
**Modèles hérités toujours persistés (aucune route active) :** `claims`, `content_flags`.

## 1. Statut et périmètre

Ce document décrit le schéma **réellement présent** (migrations cumulées) et son usage par le backend actuel. Ce n'est pas une proposition.

Le schéma physique cumulé comprend **7 tables** :

1. `users` (actif)
2. `categories` (actif)
3. `item_reports` (actif)
4. `conversations` (actif, messagerie privée)
5. `messages` (actif, messagerie privée)
6. `claims` (hérité, non exposé)
7. `content_flags` (hérité, non exposé)

Les routeurs Express actuellement enregistrés (`backend/src/app.ts`) sont `/api/auth`, `/api/categories`, `/api/reports`, `/api/conversations`. Ils s'appuient sur les 5 tables actives. Les tables `claims` et `content_flags` restent dans Prisma/migration initiale, mais **aucune route Claim/ContentFlag n'est enregistrée**.

## 2. Fichiers de référence / provenance des snapshots

| Fichier | Statut | Provenance / version |
|---|---|---|
| `backend/prisma/schema.prisma` | Source de vérité Prisma | Schéma backend actuel (inclut conversations/messages). |
| `backend/prisma/migrations/20261130000000_init/migration.sql` | Migration SQL source | Migration initiale (2026-11-30, nom de dossier). |
| `backend/prisma/migrations/20261211000000_add_private_messaging/migration.sql` | Migration SQL source | Migration messagerie privée (2026-12-11, nom de dossier). |
| `docs/database/foundit_prisma_schema.prisma` | Snapshot documentaire | Miroir du `backend/prisma/schema.prisma` (à garder synchronisé ; ne pas modifier pour faire évoluer le modèle applicatif). |
| `docs/database/foundit_postgresql_schema.sql` | Snapshot documentaire consolidé | Consolidation documentaire des 2 migrations SQL backend (init + messagerie). **Ne pas exécuter comme migration supplémentaire.** |
| `docs/database/foundit_relational_model.puml` | Diagramme documentaire | Vue relationnelle as-built (7 tables). |

## 3. Conventions physiques

| Sujet | Valeur dans le schéma réel |
|---|---|
| Identifiants | UUID (`gen_random_uuid()`) |
| Chaînes courtes | VARCHAR avec tailles définies |
| Textes longs | TEXT |
| Date de perte/découverte | DATE (`item_date`) |
| Horodatages | TIMESTAMPTZ |
| Suppression d'un signalement | Logique via `item_reports.deleted_at` |
| Clés étrangères | `ON DELETE RESTRICT` et `ON UPDATE RESTRICT` |
| Mise à jour des horodatages | `@updatedAt` Prisma + triggers SQL `set_updated_at()` (tables avec `updated_at`) |
| Moteur | PostgreSQL 16 (Docker Compose) |

## 4. Énumérations PostgreSQL

| Enum | Valeurs | Usage / statut |
|---|---|---|
| `user_role` | MEMBER, ADMIN | Utilisateur (actif) |
| `account_status` | ACTIVE, SUSPENDED | Compte utilisateur (actif) |
| `item_type` | LOST, FOUND | Signalement (actif) |
| `moderation_status` | PENDING, APPROVED, REJECTED | Modération signalement (actif) |
| `resolution_status` | OPEN, IN_PROGRESS, RESOLVED | Résolution signalement (actif) |
| `claim_type` | OWNER_CLAIM, FINDER_SIGNAL | Claim (hérité, non exposé) |
| `claim_status` | PENDING, ACCEPTED, REJECTED, CANCELLED, COMPLETED | Claim (hérité, non exposé) |
| `flag_reason` | SPAM, INAPPROPRIATE, FRAUD, DUPLICATE, OTHER | ContentFlag (hérité, non exposé) |
| `flag_status` | PENDING, UNDER_REVIEW, ACTION_TAKEN, DISMISSED | ContentFlag (hérité, non exposé) |

## 5. Tables et attributs

### 5.1 `users` — actif

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK, défaut `gen_random_uuid()` |
| full_name | VARCHAR(120) | Non | CHECK non vide (`btrim`) |
| email | VARCHAR(255) | Non | UNIQUE, CHECK normalisé (`lower(btrim(email))`) |
| password_hash | VARCHAR(255) | Non | Hash bcrypt, jamais renvoyé |
| phone | VARCHAR(30) | Oui | Optionnel |
| share_phone_after_acceptance | BOOLEAN | Non | Défaut FALSE (champ hérité du périmètre Claim) |
| role | user_role | Non | Défaut MEMBER |
| account_status | account_status | Non | Défaut ACTIVE |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Défaut + trigger `users_set_updated_at` |

### 5.2 `categories` — actif

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| name | VARCHAR(80) | Non | UNIQUE, CHECK non vide + trimé |
| description | TEXT | Oui | Optionnel |
| is_active | BOOLEAN | Non | Défaut TRUE |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Trigger `categories_set_updated_at` |

### 5.3 `item_reports` — actif

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| title | VARCHAR(160) | Non | CHECK non vide |
| description | TEXT | Non | CHECK non vide |
| type | item_type | Non | LOST ou FOUND |
| country | VARCHAR(100) | Non | CHECK non vide |
| city | VARCHAR(100) | Non | CHECK non vide |
| location_details | TEXT | Oui | Optionnel |
| item_date | DATE | Non | Date de perte/découverte |
| image_url | TEXT | Oui | URL optionnelle |
| moderation_status | moderation_status | Non | Défaut schéma **PENDING** |
| resolution_status | resolution_status | Non | Défaut **OPEN** |
| user_id | UUID | Non | FK -> `users.id` |
| category_id | UUID | Non | FK -> `categories.id` |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Trigger `item_reports_set_updated_at` |
| deleted_at | TIMESTAMPTZ | Oui | Suppression logique |

**Règles backend actuelles (importantes)** :
- Création (`POST /api/reports`) : impose `moderationStatus = APPROVED` et `resolutionStatus = OPEN` (malgré le défaut Prisma/DB PENDING), auteur = JWT, catégorie active, `itemDate` non future.
- Visibilité publique (`GET /api/reports`, `GET /api/reports/:id`) : uniquement `APPROVED`, non `RESOLVED`, non supprimée.
- Modification (`PATCH /api/reports/:id`) : propriétaire ou ADMIN, **pas de retour automatique à PENDING**.
- Résolution (`PATCH /api/reports/:id/resolve`) : propriétaire ou ADMIN, annonce APPROVED requise, passage à `RESOLVED` (idempotent).
- Suppression (`DELETE /api/reports/:id`) : propriétaire ou ADMIN, soft delete (`deleted_at`).

### 5.4 `conversations` — actif (messagerie privée)

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| item_report_id | UUID | Non | FK -> `item_reports.id` |
| owner_id | UUID | Non | FK -> `users.id` (propriétaire de l'annonce) |
| interested_user_id | UUID | Non | FK -> `users.id` (utilisateur intéressé) |
| last_message_at | TIMESTAMPTZ | Oui | Mis à jour lors de l'envoi de message |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Trigger `conversations_set_updated_at` |

Contraintes : `conversations_distinct_participants_ck` (`owner_id <> interested_user_id`) ; `conversations_report_interested_user_uk` UNIQUE (`item_report_id`, `interested_user_id`).

Règles backend : création réservée à un utilisateur authentifié non propriétaire, sur annonce existante/non supprimée/`APPROVED`/`OPEN` ; participants dérivés serveur (JWT + owner report) ; doublon => conflit.

### 5.5 `messages` — actif (messagerie privée)

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| conversation_id | UUID | Non | FK -> `conversations.id` |
| sender_id | UUID | Non | FK -> `users.id` |
| content | TEXT | Non | CHECK non vide (`length(btrim(content)) > 0`) |
| read_at | TIMESTAMPTZ | Oui | Date de lecture (null tant que non lu) |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |

Règles backend : accès conversation/messages réservé aux participants ; envoi possible seulement si l'annonce reste APPROVED/OPEN/non supprimée ; marquage lu autorisé pour le participant destinataire (pas son propre message). La table `messages` ne possède pas de colonne `updated_at`, mais la colonne `read_at` peut être mise à jour lors du marquage de lecture.

### 5.6 `claims` — hérité (non exposé)

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| type | claim_type | Non | OWNER_CLAIM / FINDER_SIGNAL |
| message | TEXT | Non | CHECK non vide |
| proof_details | TEXT | Oui | Optionnel |
| status | claim_status | Non | Défaut PENDING |
| item_report_id | UUID | Non | FK -> `item_reports.id` |
| claimant_id | UUID | Non | FK -> `users.id` |
| owner_confirmed_at | TIMESTAMPTZ | Oui | Hérité |
| claimant_confirmed_at | TIMESTAMPTZ | Oui | Hérité |
| created_at / updated_at | TIMESTAMPTZ | Non | Triggers/audit |

Contraintes héritées : `claims_completed_confirmations_ck` ; index unique partiel `claims_one_active_accepted_per_report_uk` (`status='ACCEPTED'`). **Aucune route API active.**

### 5.7 `content_flags` — hérité (non exposé)

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| reporter_id | UUID | Non | FK -> `users.id` |
| item_report_id | UUID | Non | FK -> `item_reports.id` |
| reason | flag_reason | Non | Enum |
| details | TEXT | Oui | Optionnel |
| status | flag_status | Non | Défaut PENDING |
| created_at / updated_at | TIMESTAMPTZ | Non | Triggers/audit |

**Aucune route API active.**

## 6. Relations et cardinalités

| Relation | Cardinalité | FK | Suppression | Statut |
|---|---|---|---|---|
| User -> ItemReport | 1 -> 0..* | `item_reports.user_id` | RESTRICT | Actif |
| Category -> ItemReport | 1 -> 0..* | `item_reports.category_id` | RESTRICT | Actif |
| ItemReport -> Conversation | 1 -> 0..* | `conversations.item_report_id` | RESTRICT | Actif |
| User (owner) -> Conversation | 1 -> 0..* | `conversations.owner_id` | RESTRICT | Actif |
| User (interested) -> Conversation | 1 -> 0..* | `conversations.interested_user_id` | RESTRICT | Actif |
| Conversation -> Message | 1 -> 0..* | `messages.conversation_id` | RESTRICT | Actif |
| User (sender) -> Message | 1 -> 0..* | `messages.sender_id` | RESTRICT | Actif |
| User -> Claim | 1 -> 0..* | `claims.claimant_id` | RESTRICT | Hérité |
| ItemReport -> Claim | 1 -> 0..* | `claims.item_report_id` | RESTRICT | Hérité |
| User -> ContentFlag | 1 -> 0..* | `content_flags.reporter_id` | RESTRICT | Hérité |
| ItemReport -> ContentFlag | 1 -> 0..* | `content_flags.item_report_id` | RESTRICT | Hérité |

Toutes les FK sont obligatoires (`NOT NULL`).

## 7. Contraintes, index et triggers (cumul migrations)

### 7.1 Contraintes / index notables

**Init (`20261130000000_init`)** :
- CHECK : `users_full_name_nonempty_ck`, `users_email_normalized_ck`, `categories_name_nonempty_ck`, `categories_name_trimmed_ck`, checks non-vide sur `item_reports` (title/description/country/city), `claims_message_nonempty_ck`, `claims_completed_confirmations_ck`.
- UNIQUE : `users_email_uk`, `categories_name_uk`.
- Index partiel UNIQUE : `claims_one_active_accepted_per_report_uk` sur `claims(item_report_id)` WHERE `status='ACCEPTED'`.
- Index : `item_reports_candidate_search_idx`, `item_reports_public_status_idx`, `item_reports_author_created_idx`, `item_reports_category_idx`, `claims_report_status_created_idx`, `claims_claimant_created_idx`, `content_flags_status_created_idx`, `content_flags_report_created_idx`.

**Messagerie (`20261211000000_add_private_messaging`)** :
- CHECK : `conversations_distinct_participants_ck`, `messages_content_nonempty_ck`.
- UNIQUE : `conversations_report_interested_user_uk` (`item_report_id`, `interested_user_id`).
- Index : `conversations_owner_updated_idx` (`owner_id`, `updated_at DESC`), `conversations_interested_updated_idx` (`interested_user_id`, `updated_at DESC`), `messages_conversation_created_idx` (`conversation_id`, `created_at ASC`), `messages_sender_created_idx` (`sender_id`, `created_at DESC`).

### 7.2 Triggers `updated_at`

Fonction `set_updated_at()` (définie dans la migration initiale). Triggers BEFORE UPDATE :
- init : `users_set_updated_at`, `categories_set_updated_at`, `item_reports_set_updated_at`, `claims_set_updated_at`, `content_flags_set_updated_at`.
- messagerie : `conversations_set_updated_at`.
- `messages` n'a pas de `updated_at` ni de trigger (pas de colonne).

## 8. Correspondance Prisma / SQL

- `backend/prisma/schema.prisma` modélise les 7 tables, les 9 enums, les relations FK, les index ordinaires et les contraintes uniques modélisables par Prisma.
- Restent principalement dans les migrations SQL (non représentés entièrement par Prisma) : CHECK, triggers `updated_at`, et l'index unique partiel ACCEPTED sur `claims`.
- Le miroir `docs/database/foundit_prisma_schema.prisma` doit rester aligné sur `backend/prisma/schema.prisma` (snapshot documentaire).

## 9. Utilisation réelle dans l'application actuelle

- Routes actives (`backend/src/app.ts`) : `/api/auth`, `/api/categories`, `/api/reports`, `/api/conversations` (+ endpoints techniques santé/docs).
- Les fonctionnalités actives utilisent `users`, `categories`, `item_reports`, `conversations`, `messages`.
- `claims` et `content_flags` restent persistés mais ne sont pas exposés par des routes.
- Le matching IA n'a ni table ni endpoint.

## 10. Limites / notes de cohérence

- La migration initiale seule **n'est pas** le schéma PostgreSQL complet actuel ; il faut cumuler la migration messagerie.
- Le snapshot SQL documentaire consolide les deux migrations pour lecture, mais la source d'exécution reste `backend/prisma/migrations/`.
- Certaines règles sont applicatives (store/handlers) plutôt que SQL (ex. création report forcée à APPROVED/OPEN, vérification catégorie active côté API, règles de participation/éligibilité messagerie).
