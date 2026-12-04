# Base de données — FoundIt

Cette documentation décrit le schéma réellement utilisé par le backend Express + Prisma et sa migration PostgreSQL initiale.

## Source de vérité

| Fichier | Rôle |
|---|---|
| [`../../backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma) | Schéma Prisma utilisé par le backend. |
| [`../../backend/prisma/migrations/20261130000000_init/migration.sql`](../../backend/prisma/migrations/20261130000000_init/migration.sql) | Migration SQL initiale, référence pour les contraintes CHECK, triggers et index partiel. |
| [`foundit_prisma_schema.prisma`](foundit_prisma_schema.prisma) | Miroir documentaire du schéma Prisma backend ; ce n'est pas le fichier à modifier pour changer le modèle applicatif. |
| [`foundit_postgresql_schema.sql`](foundit_postgresql_schema.sql) | Copie documentaire du DDL de la migration initiale du backend. |
| [`foundit_relational_model.md`](foundit_relational_model.md) | Dictionnaire de données, cardinalités, index, contraintes et statut des tables. |
| [`foundit_relational_model.puml`](foundit_relational_model.puml) | Diagramme relationnel des cinq tables et de leurs clés étrangères. |

## Statut fonctionnel des tables

Le schéma physique contient cinq tables : `users`, `categories`, `item_reports`, `claims` et `content_flags`.

Dans l'API Express actuelle, les fonctionnalités actives s'appuient sur `users`, `categories` et `item_reports`. Les modèles `Claim` et `ContentFlag` sont toujours présents dans Prisma et la migration SQL, mais leurs routes ne sont pas enregistrées dans `backend/src/app.ts`. Ils sont donc documentés comme modèles hérités, non comme fonctionnalités applicatives disponibles.

Le matching IA ne possède ni endpoint actif ni table dans ce schéma.

## Prévisualisation du diagramme

Dans VS Code, ouvrir `foundit_relational_model.puml`, puis lancer `PlantUML: Preview Current Diagram` depuis la palette de commandes.

## Ordre de lecture conseillé

1. Lire le dictionnaire relationnel pour comprendre les tables et leurs contraintes.
2. Examiner le diagramme pour visualiser les clés étrangères et cardinalités.
3. Comparer le miroir Prisma avec `backend/prisma/schema.prisma`.
4. Consulter le SQL documentaire puis la migration active pour vérifier les contraintes physiques.

**Important :** ne pas exécuter le fichier SQL documentaire comme une migration supplémentaire. La migration située dans `backend/prisma/migrations/` est la référence utilisée par le projet.