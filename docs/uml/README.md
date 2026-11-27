# Diagrammes UML — FoundIt

Les diagrammes sont maintenus sous forme de fichiers PlantUML (`.puml`) afin de rester modifiables et versionnables.

## Diagrammes de cas d'utilisation

| Fichier | Contenu |
|---|---|
| [foundit_use_case_global.puml](foundit_use_case_global.puml) | Vue globale : visiteur, membre, administrateur, fonctionnalités et relations principales. |
| [foundit_use_case_member.puml](foundit_use_case_member.puml) | Détail des parcours du membre : compte, annonces, demandes et restitution. |
| [foundit_use_case_admin.puml](foundit_use_case_admin.puml) | Détail des opérations d'administration : utilisateurs, modération, catégories et signalements. |

## Diagramme de classes

- [foundit_class_diagram.puml](foundit_class_diagram.puml) : classes métier, attributs, énumérations, associations et cardinalités.
- [foundit_class_diagram_notes.md](foundit_class_diagram_notes.md) : dictionnaire des classes, règles métier, choix de modélisation et décisions réservées au modèle relationnel.

## Conventions et modélisation

- `User` porte le rôle `MEMBER` ou `ADMIN` ; ces rôles ne sont pas deux classes séparées.
- `ItemReport` porte le type `LOST` ou `FOUND`.
- `Claim` porte le type `OWNER_CLAIM` ou `FINDER_SIGNAL`.
- Les statuts de modération et de résolution d'une annonce sont séparés.
- Les cardinalités sont exprimées explicitement sur les associations.
- Les notes du diagramme décrivent les contraintes métier qui ne sont pas représentées par une simple association UML.

## Prévisualisation et export

Dans VS Code :

1. Installer l'extension PlantUML.
2. Ouvrir un fichier `.puml`.
3. Exécuter `PlantUML: Preview Current Diagram` depuis la palette de commandes.
4. Vérifier la lisibilité complète du diagramme.
5. Exécuter `PlantUML: Export Current Diagram` et choisir SVG ; produire également un PNG pour la consultation.
6. Enregistrer les exports à côté des sources, avec le même nom de base.

Les exports graphiques seront ajoutés au dépôt après vérification du rendu local.

## Références fonctionnelles

- Cahier des charges FoundIt v1.1 validé le 27/11/2026.
- Diagrammes de cas d'utilisation validés par le responsable du projet.
