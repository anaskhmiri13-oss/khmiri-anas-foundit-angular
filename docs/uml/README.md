# Diagrammes UML — FoundIt

Les diagrammes sont maintenus en fichiers PlantUML (`.puml`) éditables et versionnables. Cette documentation décrit la version actuellement livrée : Angular, API Express + TypeScript et PostgreSQL via Prisma.

## Périmètre fonctionnel représenté

- Inscription, connexion, restauration de session et déconnexion.
- Consultation, recherche et filtrage des signalements publics.
- Création de signalements LOST et FOUND.
- Modification et suppression logique d'un signalement par son propriétaire ou ADMIN.
- Gestion API des catégories, réservée à ADMIN pour les écritures.
- Changement du statut de modération par ADMIN via l'endpoint disponible.

Les demandes Claim, les signalements ContentFlag et le matching IA ne sont pas des parcours actifs de cette version.

## Diagrammes de cas d'utilisation

| Fichier | Contenu |
|---|---|
| [foundit_use_case_global.puml](foundit_use_case_global.puml) | Acteurs Visiteur, Membre et Administrateur ; fonctionnalités publiques, CRUD des signalements et opérations admin disponibles par API. |
| [foundit_use_case_member.puml](foundit_use_case_member.puml) | Déconnexion, création LOST/FOUND, modification et suppression de son propre signalement. |
| [foundit_use_case_admin.puml](foundit_use_case_admin.puml) | Gestion des catégories et mise à jour du statut de modération via API. |

**Limite UI :** les opérations d'administration existent dans l'API, mais l'interface d'administration Angular n'est pas livrée dans cette version.

## Diagramme de classes

| Fichier | Contenu |
|---|---|
| [foundit_class_diagram.puml](foundit_class_diagram.puml) | Modèles actifs User, Category et ItemReport ; modèles hérités Claim et ContentFlag séparés visuellement. |
| [foundit_class_diagram_notes.md](foundit_class_diagram_notes.md) | Attributs, énumérations, cardinalités, routes actives et statut des modèles hérités. |

Le diagramme reflète le schéma Prisma réel. Claim et ContentFlag restent persistés dans le schéma et la migration SQL, mais leurs routes ne sont pas enregistrées dans `backend/src/app.ts`.

## Diagrammes de séquence actifs

| Fichier | Scénario |
|---|---|
| [foundit_sequence_authentication.puml](foundit_sequence_authentication.puml) | Inscription, connexion, restauration de session et déconnexion. |
| [foundit_sequence_publish_report.puml](foundit_sequence_publish_report.puml) | Création d'un signalement et statuts initiaux PENDING / OPEN. |
| [foundit_sequence_public_search.puml](foundit_sequence_public_search.puml) | Recherche avec filtres réels, pagination de réponse et détail public. |
| [foundit_sequence_update_delete_report.puml](foundit_sequence_update_delete_report.puml) | Modification, retour à PENDING et suppression logique. |
| [foundit_sequence_category_management.puml](foundit_sequence_category_management.puml) | Création, modification, activation/désactivation et suppression conditionnelle d'une catégorie. |
| [foundit_sequence_admin_moderation.puml](foundit_sequence_admin_moderation.puml) | Mise à jour du statut PENDING / APPROVED / REJECTED par ADMIN. |

Voir [les notes des séquences](foundit_sequence_diagrams_notes.md) pour les permissions et limites connues des endpoints.

## Scénarios historiques conservés

Les trois fichiers ci-dessous restent présents pour conserver la trace des propositions antérieures. Leur contenu les marque explicitement comme archivés :

- [foundit_sequence_create_claim.puml](foundit_sequence_create_claim.puml)
- [foundit_sequence_claim_resolution.puml](foundit_sequence_claim_resolution.puml)
- [foundit_sequence_ai_matching.puml](foundit_sequence_ai_matching.puml)

Ils ne sont pas inclus dans la liste des séquences actives.

## Modèle relationnel

Le modèle relationnel et son mapping Prisma sont documentés dans [`../database/README.md`](../database/README.md). Les diagrammes UML fonctionnels décrivent les parcours de l'application ; le modèle relationnel conserve aussi les modèles hérités encore présents dans PostgreSQL.

## Prévisualisation

Dans VS Code, ouvrir un fichier `.puml`, puis lancer `PlantUML: Preview Current Diagram`. Vérifier visuellement chaque diagramme avant d'exporter en SVG/PNG. La mise à jour distante des sources ne remplace pas cette vérification du rendu.