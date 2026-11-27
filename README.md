# FoundIt — Plateforme de gestion des objets perdus et trouvés

FoundIt est une application web Full Stack destinée à centraliser les déclarations d'objets perdus et trouvés, faciliter leur recherche et organiser les demandes de récupération.

## Objectifs

- Publier et consulter des annonces d'objets perdus (`LOST`) ou trouvés (`FOUND`).
- Rechercher et filtrer les annonces par mot-clé, type, catégorie, lieu et date.
- Envoyer et traiter des demandes de mise en relation.
- Administrer les utilisateurs, les catégories et la modération.

## Stack technique prévue

| Partie | Technologie |
|---|---|
| Frontend | Angular, TypeScript, Signals, Reactive Forms, Router, HttpClient |
| Backend | Node.js, Express, TypeScript |
| Base de données | PostgreSQL |
| ORM | Prisma |
| Documentation API | OpenAPI / Swagger UI |
| Conteneurisation | Docker, Docker Compose, Nginx |
| Gestion de versions | Git et GitHub |

## Structure du dépôt

```text
foundit/
├── README.md
├── .env.example
├── .gitignore
├── frontend/
├── backend/
├── docs/
│   ├── cahier-des-charges/
│   └── uml/
├── rapport/
└── presentation/
```

## État du projet

Le dépôt est en phase de conception. Le cahier des charges FoundIt v1.1 est validé. Les diagrammes de cas d'utilisation sont validés par le responsable du projet. Le diagramme de classes et le modèle relationnel sont en cours de préparation. Les applications Angular et Express, les migrations PostgreSQL, les tests et les fichiers Docker seront ajoutés progressivement.

**Le projet n'est pas encore exécutable avec Docker Compose.** Le fichier `docker-compose.yml` sera finalisé lorsque les services frontend et backend auront été initialisés et configurés.

## Documentation

- [Cahier des charges FoundIt v1.1](docs/cahier-des-charges/FoundIt_Cahier_des_charges_v1.1.md) — validé le 27/11/2026.
- [Diagramme global de cas d'utilisation](docs/uml/foundit_use_case_global.puml).
- [Diagramme des cas d'utilisation du membre](docs/uml/foundit_use_case_member.puml).
- [Diagramme des cas d'utilisation de l'administrateur](docs/uml/foundit_use_case_admin.puml).
- [Diagramme de classes métier](docs/uml/foundit_class_diagram.puml) — en cours de validation.
- [Notes du diagramme de classes](docs/uml/foundit_class_diagram_notes.md).
- [Index des diagrammes UML](docs/uml/README.md).

## Configuration locale

1. Copier `.env.example` vers `.env` lorsque les services seront configurés.
2. Remplacer toutes les valeurs de démonstration par des valeurs locales sécurisées.
3. Ne jamais committer `.env`, des mots de passe, des jetons ou des clés secrètes.

Les instructions d'installation et de lancement seront complétées après l'initialisation du frontend, du backend et de Docker Compose.

## Organisation Git

Branches prévues :

- `main` : version stable.
- `feature/...` : développement d'une fonctionnalité.
- `docs/...` : documentation et conception.
- `fix/...` : correction d'un problème.

Les changements seront intégrés par Pull Request et suivis avec GitHub Issues et GitHub Projects.

## Sources et crédits

Les dépendances, ressources graphiques, tutoriels et sources externes utilisés pendant le développement seront référencés ici.
