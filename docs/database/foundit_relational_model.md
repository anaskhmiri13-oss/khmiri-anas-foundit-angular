# FoundIt — Modèle relationnel PostgreSQL

**Référence technique principale :** `backend/prisma/schema.prisma` et `backend/prisma/migrations/20261130000000_init/migration.sql`.  
**Base Docker :** PostgreSQL 16.  
**Périmètre applicatif actif :** `users`, `categories`, `item_reports`.  
**Modèles hérités toujours persistés :** `claims`, `content_flags`.

## 1. Statut et périmètre

Ce document décrit le schéma réellement présent dans le backend, et non une proposition indépendante.

Le schéma physique comprend cinq tables :

1. `users`
2. `categories`
3. `item_reports`
4. `claims`
5. `content_flags`

Les trois premières sont utilisées par les routes Express actuellement enregistrées. Les tables `claims` et `content_flags` ainsi que leurs enums et relations restent dans Prisma et dans la migration initiale, mais l'application Express n'enregistre aucune route correspondante. Leur présence en base ne signifie donc pas que les workflows de demande de mise en relation ou de signalement de contenu sont actifs.

Les fichiers de documentation sont organisés ainsi :

- `backend/prisma/schema.prisma` : schéma Prisma utilisé par le backend ;
- `backend/prisma/migrations/20261130000000_init/migration.sql` : migration SQL réellement appliquée ;
- `foundit_prisma_schema.prisma` : miroir documentaire du schéma Prisma actif ;
- `foundit_postgresql_schema.sql` : copie documentaire du DDL de la migration initiale ;
- `foundit_relational_model.puml` : représentation graphique des cinq tables.

## 2. Conventions physiques

| Sujet | Valeur dans le schéma réel |
|---|---|
| Identifiants | UUID avec `gen_random_uuid()` |
| Chaînes courtes | VARCHAR avec tailles définies dans Prisma et SQL |
| Textes longs | TEXT |
| Date de perte/découverte | DATE |
| Horodatages | TIMESTAMPTZ |
| Suppression d'un signalement | Logique via `item_reports.deleted_at` |
| Clés étrangères | `ON DELETE RESTRICT` et `ON UPDATE RESTRICT` |
| Mise à jour des horodatages | `@updatedAt` Prisma et triggers SQL `set_updated_at` |
| Moteur de base | PostgreSQL 16 dans Docker Compose |

## 3. Énumérations PostgreSQL

| Enum | Valeurs | Usage |
|---|---|---|
| `user_role` | MEMBER, ADMIN | Rôle d'un utilisateur |
| `account_status` | ACTIVE, SUSPENDED | État du compte |
| `item_type` | LOST, FOUND | Type de signalement |
| `moderation_status` | PENDING, APPROVED, REJECTED | Modération d'un signalement |
| `resolution_status` | OPEN, IN_PROGRESS, RESOLVED | État de résolution |
| `claim_type` | OWNER_CLAIM, FINDER_SIGNAL | Modèle Claim hérité |
| `claim_status` | PENDING, ACCEPTED, REJECTED, CANCELLED, COMPLETED | Modèle Claim hérité |
| `flag_reason` | SPAM, INAPPROPRIATE, FRAUD, DUPLICATE, OTHER | Modèle ContentFlag hérité |
| `flag_status` | PENDING, UNDER_REVIEW, ACTION_TAKEN, DISMISSED | Modèle ContentFlag hérité |

## 4. Tables et attributs

### 4.1 `users` — utilisée par l'authentification

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK, généré par défaut |
| full_name | VARCHAR(120) | Non | Nom non vide selon CHECK |
| email | VARCHAR(255) | Non | Unique, normalisé selon CHECK |
| password_hash | VARCHAR(255) | Non | Hash bcrypt, jamais renvoyé par l'API |
| phone | VARCHAR(30) | Oui | Facultatif |
| share_phone_after_acceptance | BOOLEAN | Non | Défaut FALSE ; champ hérité du parcours Claim |
| role | user_role | Non | Défaut MEMBER |
| account_status | account_status | Non | Défaut ACTIVE |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Trigger SQL et Prisma |

Le backend normalise l'e-mail à l'inscription et impose MEMBER. Le compte est actif par défaut. Le rôle ADMIN n'est pas accepté depuis le formulaire public.

### 4.2 `categories` — utilisée par la gestion des catégories

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| name | VARCHAR(80) | Non | Unique, non vide et sans espaces périphériques selon CHECK |
| description | TEXT | Oui | Facultatif |
| is_active | BOOLEAN | Non | Défaut TRUE |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Trigger SQL et Prisma |

L'endpoint public liste uniquement les catégories actives. Les opérations de création, modification et suppression nécessitent ADMIN. L'API autorise la modification de `is_active`. La suppression physique est refusée par le handler lorsqu'une annonce référence encore la catégorie.

### 4.3 `item_reports` — utilisée par les signalements LOST/FOUND

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| title | VARCHAR(160) | Non | Non vide selon CHECK |
| description | TEXT | Non | Non vide selon CHECK |
| type | item_type | Non | LOST ou FOUND |
| country | VARCHAR(100) | Non | Non vide selon CHECK |
| city | VARCHAR(100) | Non | Non vide selon CHECK |
| location_details | TEXT | Oui | Facultatif |
| item_date | DATE | Non | Date de perte/découverte |
| image_url | TEXT | Oui | URL facultative |
| moderation_status | moderation_status | Non | Défaut PENDING |
| resolution_status | resolution_status | Non | Défaut OPEN |
| user_id | UUID | Non | FK vers `users.id` |
| category_id | UUID | Non | FK vers `categories.id` |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Trigger SQL et Prisma |
| deleted_at | TIMESTAMPTZ | Oui | Date de suppression logique |

Une création via `POST /api/reports` impose PENDING / OPEN. Les endpoints publics de liste et de détail excluent les annonces non APPROVED, RESOLVED ou dont `deleted_at` est renseigné. Lorsqu'un champ principal est modifié sur une annonce APPROVED, l'API la repasse à PENDING. `DELETE /api/reports/:id` renseigne `deleted_at` au lieu de supprimer la ligne.

### 4.4 `claims` — modèle hérité, non exposé par les routes actives

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| type | claim_type | Non | OWNER_CLAIM ou FINDER_SIGNAL |
| message | TEXT | Non | Non vide selon CHECK |
| proof_details | TEXT | Oui | Facultatif |
| status | claim_status | Non | Défaut PENDING |
| item_report_id | UUID | Non | FK vers `item_reports.id` |
| claimant_id | UUID | Non | FK vers `users.id` |
| owner_confirmed_at | TIMESTAMPTZ | Oui | Champ hérité |
| claimant_confirmed_at | TIMESTAMPTZ | Oui | Champ hérité |
| created_at / updated_at | TIMESTAMPTZ | Non | Horodatages |

La migration impose que le statut COMPLETED soit accompagné des deux dates de confirmation. Un index unique partiel garantit au plus un Claim ACCEPTED par annonce. Ces contraintes décrivent le schéma persistant ; le backend actuel n'expose aucune route `/api/claims`.

### 4.5 `content_flags` — modèle hérité, non exposé par les routes actives

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| reporter_id | UUID | Non | FK vers `users.id` |
| item_report_id | UUID | Non | FK vers `item_reports.id` |
| reason | flag_reason | Non | Motif parmi les valeurs de l'enum |
| details | TEXT | Oui | Facultatif |
| status | flag_status | Non | Défaut PENDING |
| created_at / updated_at | TIMESTAMPTZ | Non | Horodatages |

La table et ses relations sont toujours créées par la migration et représentées dans Prisma. Aucune route ContentFlag n'est enregistrée dans l'application Express active.

## 5. Relations et cardinalités

| Relation | Cardinalité | FK | Règle de suppression |
|---|---|---|---|
| User → ItemReport | 1 → 0..* | `item_reports.user_id` | RESTRICT |
| Category → ItemReport | 1 → 0..* | `item_reports.category_id` | RESTRICT |
| User → Claim | 1 → 0..* | `claims.claimant_id` | RESTRICT |
| ItemReport → Claim | 1 → 0..* | `claims.item_report_id` | RESTRICT |
| User → ContentFlag | 1 → 0..* | `content_flags.reporter_id` | RESTRICT |
| ItemReport → ContentFlag | 1 → 0..* | `content_flags.item_report_id` | RESTRICT |

Chaque clé étrangère est obligatoire. Chaque enregistrement enfant est donc relié à exactement un enregistrement parent ; un parent peut ne posséder aucun enfant ou en posséder plusieurs.

## 6. Contraintes et index de la migration

### Contraintes CHECK et UNIQUE

La migration initiale définit :

- `users_full_name_nonempty_ck` ;
- `users_email_normalized_ck` et `users_email_uk` ;
- `categories_name_nonempty_ck`, `categories_name_trimmed_ck` et `categories_name_uk` ;
- les CHECK de non-vacuité pour le titre, la description, le pays et la ville de `item_reports` ;
- `claims_message_nonempty_ck` ;
- `claims_completed_confirmations_ck` ;
- les six clés étrangères avec RESTRICT ;
- `claims_one_active_accepted_per_report_uk`, index unique partiel sur `claims(item_report_id)` lorsque `status = 'ACCEPTED'`.

### Index secondaires

| Index | Colonnes | Utilité prévue |
|---|---|---|
| `item_reports_candidate_search_idx` | type, country, city, category_id, item_date DESC | Recherche de signalements |
| `item_reports_public_status_idx` | moderation_status, resolution_status, created_at DESC | Visibilité publique |
| `item_reports_author_created_idx` | user_id, created_at DESC | Accès par auteur |
| `item_reports_category_idx` | category_id | Filtre catégorie |
| `claims_report_status_created_idx` | item_report_id, status, created_at DESC | Modèle Claim hérité |
| `claims_claimant_created_idx` | claimant_id, created_at DESC | Modèle Claim hérité |
| `content_flags_status_created_idx` | status, created_at DESC | Modèle ContentFlag hérité |
| `content_flags_report_created_idx` | item_report_id, created_at DESC | Modèle ContentFlag hérité |

La recherche textuelle actuelle utilise des filtres Prisma `contains` insensibles à la casse. La migration ne définit pas d'index trigramme ou full-text spécifique.

### Triggers

La migration définit la fonction `set_updated_at()` et un trigger `BEFORE UPDATE` pour chacune des cinq tables : users, categories, item_reports, claims et content_flags.

## 7. Correspondance Prisma / SQL

Le schéma actif `backend/prisma/schema.prisma` décrit les cinq modèles, les neuf enums, les types natifs, les noms physiques via `@map` / `@@map`, les six relations FK et les index ordinaires.

Les points suivants restent dans la migration SQL et ne sont pas représentés comme contraintes Prisma natives dans le schéma actif :

- les CHECK de validation des champs ;
- les triggers `updated_at` ;
- l'index unique partiel Claim ACCEPTED.

Le commentaire d'en-tête du schéma Prisma backend indique explicitement que la migration SQL reste l'autorité pour ces contraintes physiques. La version documentaire `foundit_prisma_schema.prisma` est maintenue comme miroir du fichier backend, avec un chemin de génération adapté à son emplacement documentaire.

Le fichier `foundit_postgresql_schema.sql` est une copie documentaire du DDL de `backend/prisma/migrations/20261130000000_init/migration.sql`. La migration du backend reste la référence à appliquer ; ne lance pas séparément le fichier documentaire.

## 8. Utilisation dans l'application actuelle

Les routeurs enregistrés dans `backend/src/app.ts` sont `/api/auth`, `/api/categories` et `/api/reports`.

- Les fonctionnalités actives utilisent principalement users, categories et item_reports.
- Les modèles claims et content_flags sont conservés dans le schéma physique, sans endpoints actifs.
- Le matching IA ne possède ni table dédiée ni endpoint actif.
- Les fonctions de gestion de catégorie et de modération sont disponibles par API ; l'interface d'administration Angular n'est pas livrée.

