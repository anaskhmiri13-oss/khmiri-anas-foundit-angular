# Diagrammes UML — FoundIt AI

Les diagrammes sont maintenus sous forme de fichiers PlantUML (`.puml`) afin de rester modifiables et versionnables. Ils sont dérivés du cahier des charges FoundIt AI v1.2 validé le 27/11/2026.

## Diagrammes de cas d'utilisation

| Fichier | Contenu |
|---|---|
| [foundit_use_case_global.puml](foundit_use_case_global.puml) | Vue globale : visiteur, membre, administrateur, fonctionnalités principales et consultation des suggestions IA. |
| [foundit_use_case_member.puml](foundit_use_case_member.puml) | Détail des parcours du membre : compte, annonces, matching bilingue FoundIt AI, demandes et restitution. |
| [foundit_use_case_admin.puml](foundit_use_case_admin.puml) | Détail des opérations d'administration : utilisateurs, modération, catégories et signalements. |

## Représentation de FoundIt AI

- Le membre peut demander des suggestions pour l'une de ses annonces approuvées et non résolues.
- Les annonces candidates sont de type opposé (LOST/FOUND), approuvées et non résolues.
- Le matching analyse les titres et descriptions en français et en anglais, puis classe au maximum cinq suggestions.
- Le score est un indice de similarité sémantique et non une probabilité de propriété ou une preuve.
- Le microservice Python/FastAPI est un composant interne ; il n'est donc pas représenté comme un acteur externe UML.
- La décision de contacter un autre membre et la confirmation de restitution restent humaines.
- L'IA n'approuve, ne rejette et ne modère aucune annonce.

## Conventions retenues

- `Visiteur` représente les fonctionnalités publiques.
- `Membre (MEMBER)` hérite des fonctionnalités publiques.
- `Administrateur (ADMIN)` hérite des fonctionnalités du membre.
- Les relations `<<extend>>` représentent des comportements optionnels déclenchés dans certains scénarios.
- Les relations `<<include>>` indiquent les sous-comportements obligatoires du parcours de matching détaillé.
- Les spécialisations de cas d'utilisation représentent les variantes LOST/FOUND et OWNER_CLAIM/FINDER_SIGNAL.
- Les notes précisent les préconditions et règles métier qui ne doivent pas être interprétées comme de simples relations entre cas.

## Diagramme de classes

| Fichier | Contenu |
|---|---|
| [foundit_class_diagram.puml](foundit_class_diagram.puml) | Cinq entités métier et neuf énumérations, complétées par les services de matching, le client interne et les DTO temporaires. |
| [foundit_class_diagram_notes.md](foundit_class_diagram_notes.md) | Dictionnaire des classes, flux IA, cardinalités, règles métier et décisions réservées au modèle relationnel. |

Les classes `MatchingRequest`, `MatchingCandidateInput` et `MatchSuggestion` sont des DTO non persistés. Aucune nouvelle table PostgreSQL n'est créée pour les scores ou suggestions dans la V1.2.

## Modèle relationnel

Le modèle PostgreSQL et son mapping Prisma sont documentés dans [`../database/foundit_relational_model.md`](../database/foundit_relational_model.md). Le diagramme de classes définit les entités et les services ; le modèle relationnel fixe les types SQL, clés étrangères, contraintes et index.

## Prévisualisation et export

Dans VS Code :

1. Installer l'extension PlantUML.
2. Ouvrir un fichier `.puml`.
3. Exécuter `PlantUML: Preview Current Diagram` depuis la palette de commandes.
4. Vérifier la lisibilité complète du diagramme.
5. Exécuter `PlantUML: Export Current Diagram` et choisir SVG ; produire également un PNG pour la consultation.
6. Enregistrer les exports à côté des sources, avec le même nom de base.

Les exports SVG/PNG seront ajoutés au dépôt après vérification du rendu local.
