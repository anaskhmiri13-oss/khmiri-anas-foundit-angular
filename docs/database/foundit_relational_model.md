# FoundIt AI — Modèle relationnel PostgreSQL

**Version :** 1.2  
**Référence :** cahier des charges FoundIt AI v1.2 et diagramme de classes validés le 27/11/2026  
**Statut :** proposition de modèle relationnel pour revue.

## 1. Périmètre

Le modèle relationnel conserve les cinq entités métier du diagramme de classes :

1. `users`
2. `categories`
3. `item_reports`
4. `claims`
5. `content_flags`

Les neuf énumérations métier deviennent des types ENUM PostgreSQL. Les classes de service et les DTO du matching IA ne sont pas des tables.

## 2. Décisions physiques proposées

| Sujet | Décision | Justification |
|---|---|---|
| Identifiants | UUID avec `gen_random_uuid()` | Identifiants non séquentiels et génération côté base. |
| Horodatages | `TIMESTAMPTZ(6)` | Conservation d'instants avec fuseau/UTC. |
| Date de perte/découverte | `DATE` | La date métier n'exige pas une heure précise. |
| Suppression d'annonce | Suppression logique avec `deleted_at` | Préserver l'historique des demandes et signalements. |
| Suppression référentielle | `ON DELETE RESTRICT` | Éviter de supprimer les auteurs, annonces ou catégories encore référencés. |
| Coordonnées privées | Stockées uniquement dans `users` et les détails privés de `claims` | Aucun champ privé n'est transmis au service IA. |
| Résultats IA | DTO calculés à la demande, non persistés | Cohérence avec le diagramme de classes et le périmètre V1.2. |
| État de mise à jour | Trigger PostgreSQL sur `updated_at`, complété par Prisma `@updatedAt` | Garantir la mise à jour lors des écritures SQL et via Prisma. |

La version PostgreSQL cible est 13 ou ultérieure, pour utiliser la fonction native `gen_random_uuid()`.

## 3. Tables et attributs

### 3.1 `users`

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK, généré par défaut |
| full_name | VARCHAR(120) | Non | Nom non vide |
| email | VARCHAR(255) | Non | Unique, stocké en minuscules et sans espaces périphériques |
| password_hash | VARCHAR(255) | Non | Hash uniquement, jamais de mot de passe en clair |
| phone | VARCHAR(30) | Oui | Téléphone facultatif |
| share_phone_after_acceptance | BOOLEAN | Non | Défaut FALSE |
| role | user_role | Non | Défaut MEMBER |
| account_status | account_status | Non | Défaut ACTIVE |
| created_at | TIMESTAMPTZ | Non | Défaut CURRENT_TIMESTAMP |
| updated_at | TIMESTAMPTZ | Non | Maintenu par trigger et Prisma |

Le rôle ADMIN reste attribué exclusivement par un mécanisme serveur contrôlé. L'e-mail est normalisé avant insertion ; une contrainte CHECK renforce cette règle au niveau de la base.

### 3.2 `categories`

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| name | VARCHAR(80) | Non | Unique, non vide, sans espaces périphériques |
| description | TEXT | Oui | Description facultative |
| is_active | BOOLEAN | Non | Défaut TRUE |
| created_at / updated_at | TIMESTAMPTZ | Non | Horodatages |

La contrainte unique sur `name` est sensible à la casse dans cette version. L'API doit normaliser les espaces et les conventions de casse avant insertion. Une unicité insensible à la casse pourra être ajoutée par index d'expression si elle devient nécessaire.

### 3.3 `item_reports`

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| title | VARCHAR(160) | Non | Non vide |
| description | TEXT | Non | Non vide |
| type | item_type | Non | LOST ou FOUND |
| country | VARCHAR(100) | Non | Non vide |
| city | VARCHAR(100) | Non | Non vide |
| location_details | TEXT | Oui | Précision facultative |
| item_date | DATE | Non | Date de perte/découverte |
| image_url | TEXT | Oui | Référence d'image facultative |
| moderation_status | moderation_status | Non | Défaut PENDING |
| resolution_status | resolution_status | Non | Défaut OPEN |
| user_id | UUID | Non | FK vers users.id |
| category_id | UUID | Non | FK vers categories.id |
| created_at / updated_at | TIMESTAMPTZ | Non | Horodatages |
| deleted_at | TIMESTAMPTZ | Oui | Date de suppression logique |

### 3.4 `claims`

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| type | claim_type | Non | OWNER_CLAIM ou FINDER_SIGNAL |
| message | TEXT | Non | Message non vide |
| proof_details | TEXT | Oui | Détail privé et facultatif |
| status | claim_status | Non | Défaut PENDING |
| item_report_id | UUID | Non | FK vers item_reports.id |
| claimant_id | UUID | Non | FK vers users.id |
| owner_confirmed_at | TIMESTAMPTZ | Oui | Confirmation du propriétaire |
| claimant_confirmed_at | TIMESTAMPTZ | Oui | Confirmation du demandeur |
| created_at / updated_at | TIMESTAMPTZ | Non | Horodatages |

Une contrainte CHECK interdit le statut COMPLETED si l'une des deux dates de confirmation manque.

### 3.5 `content_flags`

| Colonne | Type PostgreSQL | Null | Règle |
|---|---|---:|---|
| id | UUID | Non | PK |
| reporter_id | UUID | Non | FK vers users.id |
| item_report_id | UUID | Non | FK vers item_reports.id |
| reason | flag_reason | Non | Motif du signalement |
| details | TEXT | Oui | Détail facultatif |
| status | flag_status | Non | Défaut PENDING |
| created_at / updated_at | TIMESTAMPTZ | Non | Horodatages |

## 4. Clés étrangères et cardinalités

| Relation | Cardinalité | Clé étrangère | Suppression |
|---|---|---|---|
| User → ItemReport | 1 → 0..* | item_reports.user_id | RESTRICT |
| Category → ItemReport | 1 → 0..* | item_reports.category_id | RESTRICT |
| User → Claim | 1 → 0..* | claims.claimant_id | RESTRICT |
| ItemReport → Claim | 1 → 0..* | claims.item_report_id | RESTRICT |
| User → ContentFlag | 1 → 0..* | content_flags.reporter_id | RESTRICT |
| ItemReport → ContentFlag | 1 → 0..* | content_flags.item_report_id | RESTRICT |

L'auteur de l'annonce liée à une demande est obtenu par `claims.item_report_id → item_reports.user_id`. Il n'y a donc pas de deuxième FK propriétaire dans `claims`.

## 5. Contraintes et règles métier

### Garanties directement dans PostgreSQL

- PK UUID sur chaque table.
- Unicité de l'e-mail et du nom de catégorie.
- Valeurs contrôlées par les neuf types ENUM.
- Champs obligatoires et textes non vides.
- Toutes les clés étrangères en `ON DELETE RESTRICT` et `ON UPDATE RESTRICT`.
- `claims.status = COMPLETED` exige `owner_confirmed_at` et `claimant_confirmed_at`.
- Un index unique partiel garantit qu'une seule demande au statut ACCEPTED existe par annonce à un instant donné :

```sql
CREATE UNIQUE INDEX claims_one_active_accepted_per_report_uk
ON claims (item_report_id)
WHERE status = 'ACCEPTED';
```

### Garanties à réaliser dans le backend Express avec transaction

Certaines règles dépendent de plusieurs tables et ne sont pas représentables par une simple contrainte CHECK :

- `OWNER_CLAIM` doit viser une annonce FOUND.
- `FINDER_SIGNAL` doit viser une annonce LOST.
- Le demandeur ne doit pas être l'auteur de l'annonce.
- L'annonce doit être APPROVED, OPEN et non supprimée au moment de la demande.
- Le demandeur doit être un compte actif.
- Le signalant ne doit pas être l'auteur de l'annonce.
- Seul l'auteur de l'annonce peut accepter/refuser une demande.
- À l'acceptation, l'annonce passe à IN_PROGRESS.
- À la seconde confirmation, la demande passe à COMPLETED et l'annonce à RESOLVED.

Pour éviter deux acceptations concurrentes, le backend doit exécuter la transition dans une transaction et verrouiller la ligne `item_reports` correspondante (`SELECT ... FOR UPDATE`). L'index unique partiel reste la protection finale en base.

### Suppressions

Une annonce est masquée par renseignement de `deleted_at`, pas par suppression physique. Les catégories utilisées sont désactivées plutôt que supprimées. Les comptes sont suspendus plutôt que supprimés physiquement dans les parcours ordinaires de l'application.

## 6. Index proposés

| Index | Colonnes | Utilité |
|---|---|---|
| `users_email_uk` | email UNIQUE | Connexion et unicité |
| `categories_name_uk` | name UNIQUE | Unicité de catégorie |
| `item_reports_candidate_search_idx` | type, country, city, category_id, item_date DESC | Préfiltrer les candidates LOST/FOUND |
| `item_reports_public_status_idx` | moderation_status, resolution_status, created_at DESC | Consultation publique |
| `item_reports_author_created_idx` | user_id, created_at DESC | Tableau de bord du membre |
| `item_reports_category_idx` | category_id | Filtre par catégorie |
| `claims_report_status_created_idx` | item_report_id, status, created_at DESC | Demandes reçues |
| `claims_claimant_created_idx` | claimant_id, created_at DESC | Demandes envoyées |
| `claims_one_active_accepted_per_report_uk` | item_report_id WHERE status=ACCEPTED | Une seule demande acceptée active |
| `content_flags_status_created_idx` | status, created_at DESC | File de modération |
| `content_flags_report_created_idx` | item_report_id, created_at DESC | Signalements d'une annonce |

Les index de recherche textuelle avancée (trigrammes ou full-text) ne sont pas imposés à ce stade. Ils seront choisis après mesure des requêtes réelles. Le matching sémantique V1.2 calcule ses embeddings à la demande : aucun vecteur ni score n'est stocké dans PostgreSQL.

## 7. Mapping Prisma

Le fichier `foundit_prisma_schema.prisma` fournit une représentation des mêmes modèles pour Prisma :

- `@map` et `@@map` relient les noms camelCase TypeScript aux noms snake_case SQL.
- Les types `String @db.Uuid`, `DateTime @db.Date` et `DateTime @db.Timestamptz(6)` correspondent aux types physiques.
- Les relations Prisma reflètent exactement les six relations FK.
- Les index ordinaires sont déclarés avec `@@index`.
- Le CHECK de complétion et les triggers `updated_at` sont conservés dans le SQL de migration. L'index unique partiel des demandes ACCEPTED est aussi déclaré dans le schéma Prisma avec la fonctionnalité Preview partialIndexes (Prisma ORM 7.4+), et figure dans le DDL PostgreSQL de référence.

Le fichier Prisma est un brouillon de conception placé dans `docs/database/`. Il cible le générateur prisma-client de Prisma ORM 7 et active la fonctionnalité Preview partialIndexes disponible à partir de Prisma 7.4. Avec Prisma ORM 7, l'URL de connexion sera configurée dans prisma.config.ts plutôt que dans le bloc datasource. Le fichier sera déplacé vers `backend/prisma/schema.prisma` lorsque le backend sera initialisé ; le chemin de sortie du client généré et le fichier de configuration seront alors adaptés à l'arborescence réelle.

## 8. Fichiers du livrable

- `foundit_relational_model.puml` : diagramme relationnel éditable.
- `foundit_postgresql_schema.sql` : DDL PostgreSQL de référence.
- `foundit_prisma_schema.prisma` : mapping Prisma proposé.
- `foundit_relational_model.md` : dictionnaire de données, contraintes et décisions.

## 9. Décisions restant à confirmer

- Version exacte de PostgreSQL dans l'image Docker.
- Politique de suppression et anonymisation des comptes pour les demandes RGPD éventuelles.
- Longueurs maximales de certains champs selon les maquettes finales.
- Nécessité d'une unicité de catégorie insensible à la casse.
- Index spécialisés de recherche après les premiers tests de charge.

Ces décisions n'empêchent pas de valider la structure relationnelle proposée.
