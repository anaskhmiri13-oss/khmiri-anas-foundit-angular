# Diagrammes UML — FoundIt

Les diagrammes sont maintenus sous forme de fichiers PlantUML (`.puml`) afin de rester modifiables et versionnables.

## Diagrammes de cas d'utilisation

| Fichier | Contenu |
|---|---|
| [foundit_use_case_global.puml](foundit_use_case_global.puml) | Vue globale : visiteur, membre, administrateur, fonctionnalités et relations principales. |
| [foundit_use_case_member.puml](foundit_use_case_member.puml) | Détail des parcours du membre : compte, annonces, demandes et restitution. |
| [foundit_use_case_admin.puml](foundit_use_case_admin.puml) | Détail des opérations d'administration : utilisateurs, modération, catégories et signalements. |

## Conventions retenues

- `Visiteur` représente les fonctionnalités publiques.
- `Membre (MEMBER)` hérite des fonctionnalités publiques.
- `Administrateur (ADMIN)` hérite des fonctionnalités du membre.
- Les relations `<<extend>>` représentent des comportements optionnels déclenchés dans certains scénarios.
- Les spécialisations de cas d'utilisation représentent les variantes LOST/FOUND et OWNER_CLAIM/FINDER_SIGNAL.
- Les notes précisent les préconditions et règles métier qui ne doivent pas être interprétées comme de simples relations entre cas.

## Prévisualisation et export

Dans VS Code :

1. Installer l'extension PlantUML.
2. Ouvrir un fichier `.puml`.
3. Exécuter `PlantUML: Preview Current Diagram` depuis la palette de commandes.
4. Vérifier la lisibilité complète du diagramme.
5. Exécuter `PlantUML: Export Current Diagram` et choisir SVG ; produire également un PNG pour la consultation.
6. Enregistrer les exports à côté des sources, avec le même nom de base.

Les exports SVG/PNG seront ajoutés au dépôt après vérification du rendu local.

## Référence fonctionnelle

Les cas d'utilisation sont dérivés du cahier des charges FoundIt v1.1 validé par le responsable du projet.
