# Base de données — FoundIt AI

Cette documentation décrit le modèle relationnel proposé à partir du diagramme de classes validé et du cahier des charges FoundIt AI v1.2.

## Livrables

| Fichier | Rôle |
|---|---|
| [foundit_relational_model.puml](foundit_relational_model.puml) | Diagramme des cinq tables, clés primaires, clés étrangères et cardinalités. |
| [foundit_relational_model.md](foundit_relational_model.md) | Dictionnaire de données, choix SQL, contraintes métier, index et décisions restant à confirmer. |
| [foundit_postgresql_schema.sql](foundit_postgresql_schema.sql) | DDL PostgreSQL initial : enums, tables, clés étrangères, checks, index et triggers. |
| [foundit_prisma_schema.prisma](foundit_prisma_schema.prisma) | Mapping Prisma correspondant au DDL. Brouillon conservé dans la documentation avant initialisation du backend. |

## Prévisualisation du diagramme

Dans VS Code, ouvrir `foundit_relational_model.puml`, puis lancer `PlantUML: Preview Current Diagram` depuis la palette de commandes.

## Ordre de lecture conseillé

1. Lire le dictionnaire relationnel pour comprendre les décisions.
2. Examiner le diagramme pour voir les cardinalités et les clés.
3. Lire le DDL SQL pour les contraintes réellement appliquées par PostgreSQL.
4. Comparer le mapping Prisma avec les tables SQL.

**Important :** ces fichiers sont des livrables de conception. Ils ne sont pas encore appliqués à une base de données du projet, et le fichier Prisma n'a pas encore été placé dans `backend/prisma/schema.prisma`.
