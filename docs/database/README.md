# Base de données — FoundIt

Cette documentation décrit le schéma PostgreSQL réellement utilisé par le backend Express + Prisma, sur la base des migrations présentes dans le dépôt.

## Source de vérité

| Fichier | Rôle |
|---|---|
| [`../../backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma) | Schéma Prisma utilisé par le backend (source de vérité applicative). |
| [`../../backend/prisma/migrations/20261130000000_init/migration.sql`](../../backend/prisma/migrations/20261130000000_init/migration.sql) | Migration SQL initiale : enums/tables initiaux, CHECK, triggers `updated_at`, index partiel Claim ACCEPTED. |
| [`../../backend/prisma/migrations/20261211000000_add_private_messaging/migration.sql`](../../backend/prisma/migrations/20261211000000_add_private_messaging/migration.sql) | Migration SQL messagerie privée : tables `conversations` et `messages`, contraintes, index, trigger `updated_at` sur `conversations`. |
| [`foundit_prisma_schema.prisma`](foundit_prisma_schema.prisma) | Miroir documentaire du schéma Prisma backend (snapshot). Ce n'est pas le fichier à modifier pour changer le modèle applicatif. |
| [`foundit_postgresql_schema.sql`](foundit_postgresql_schema.sql) | Snapshot SQL documentaire consolidé (init + messagerie privée), dérivé des migrations backend. Ce n'est pas une migration à exécuter séparément. |
| [`foundit_relational_model.md`](foundit_relational_model.md) | Dictionnaire de données, cardinalités, index, contraintes et statut des tables. |
| [`foundit_relational_model.puml`](foundit_relational_model.puml) | Diagramme relationnel des tables et clés étrangères (modèles actifs + hérités). |

## Statut fonctionnel des tables

Le schéma physique actuel (migrations cumulées) contient **7 tables** :

- **Modèles actifs exposés par l'API** : `users`, `categories`, `item_reports`, `conversations`, `messages`.
- **Modèles hérités persistés (aucune route active)** : `claims`, `content_flags`.

L'API Express actuelle s'appuie sur les 5 tables actives. Les modèles `Claim` et `ContentFlag` restent présents dans Prisma et dans la migration initiale, mais leurs routes ne sont pas enregistrées dans `backend/src/app.ts`. Ils sont donc documentés comme modèles hérités, non comme fonctionnalités applicatives exposées.

Le matching IA ne possède ni endpoint actif ni table dans ce schéma.

## Prévisualisation du diagramme

Dans VS Code, ouvrir `foundit_relational_model.puml`, puis lancer `PlantUML: Preview Current Diagram` depuis la palette de commandes.

## Ordre de lecture conseillé

1. Lire le dictionnaire relationnel (`foundit_relational_model.md`) pour comprendre les tables, contraintes et statut fonctionnel.
2. Examiner le diagramme (`foundit_relational_model.puml`) pour visualiser les clés étrangères et cardinalités.
3. Comparer le miroir Prisma documentaire avec `backend/prisma/schema.prisma`.
4. Consulter le snapshot SQL documentaire, puis les migrations backend pour vérifier les contraintes physiques exactes.

**Important :** ne pas exécuter `foundit_postgresql_schema.sql` comme migration supplémentaire. Les migrations situées dans `backend/prisma/migrations/` sont la référence à appliquer.
