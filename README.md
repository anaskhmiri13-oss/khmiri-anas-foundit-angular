# FoundIt AI — Plateforme intelligente de gestion des objets perdus et trouvés

FoundIt AI est une application web Full Stack destinée à centraliser les déclarations d'objets perdus et trouvés, faciliter leur recherche et organiser les demandes de récupération. Son périmètre validé inclut un moteur de matching sémantique bilingue (français/anglais) basé sur un encodeur de phrases pré-entraîné puis adapté avec PyTorch.

## Objectifs

- Publier et consulter des annonces d'objets perdus (`LOST`) ou trouvés (`FOUND`).
- Rechercher et filtrer les annonces par mot-clé, type, catégorie, lieu et date.
- Envoyer et traiter des demandes de mise en relation.
- Obtenir des suggestions de correspondance sémantique entre annonces LOST et FOUND (FR/EN).
- Administrer les utilisateurs, les catégories et la modération.

## Stack technique prévue

| Partie | Technologie |
|---|---|
| Frontend | Angular, TypeScript, Signals, Reactive Forms, Router, HttpClient |
| Backend | Node.js, Express, TypeScript |
| Base de données | PostgreSQL |
| ORM | Prisma |
| Service IA | Python, FastAPI, PyTorch, Sentence Transformers (périmètre validé v1.2) |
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
├── ai-service/             # Service Python/FastAPI prévu pour FoundIt AI
├── docs/
│   ├── cahier-des-charges/
│   ├── uml/
│   └── database/
├── rapport/
└── presentation/
```

## État du projet

Le dépôt est en phase de conception. Le cahier des charges FoundIt AI v1.2 est la référence fonctionnelle validée. Les diagrammes UML, le modèle relationnel et les maquettes sont en cours d'alignement sur ce périmètre. Les applications Angular, Express et Python/FastAPI, les migrations PostgreSQL, les tests et les fichiers Docker seront ajoutés progressivement.

**Le projet n'est pas encore exécutable avec Docker Compose.** Le fichier `docker-compose.yml` sera finalisé lorsque les services frontend, backend et IA auront été initialisés et configurés.

## Documentation

- [Cahier des charges FoundIt v1.1](docs/cahier-des-charges/FoundIt_Cahier_des_charges_v1.1.md) — version de référence initiale.
- [Cahier des charges FoundIt AI v1.2](docs/cahier-des-charges/FoundIt_Cahier_des_charges_v1.2.md) — périmètre IA validé.
- [Diagramme global de cas d'utilisation](docs/uml/foundit_use_case_global.puml)
- [Cas d'utilisation détaillés du membre](docs/uml/foundit_use_case_member.puml)
- [Cas d'utilisation détaillés de l'administrateur](docs/uml/foundit_use_case_admin.puml)
- [Diagramme de classes FoundIt AI](docs/uml/foundit_class_diagram.puml)
- [Notes de conception du diagramme de classes](docs/uml/foundit_class_diagram_notes.md)
- [Index des diagrammes de séquence](docs/uml/foundit_sequence_diagrams_notes.md)
- [Modèle relationnel PostgreSQL](docs/database/foundit_relational_model.md)
- [Diagramme relationnel](docs/database/foundit_relational_model.puml)
- [DDL PostgreSQL](docs/database/foundit_postgresql_schema.sql)
- [Mapping Prisma proposé](docs/database/foundit_prisma_schema.prisma)
- `docs/cahier-des-charges/` : spécifications fonctionnelles et techniques.
- `docs/uml/` : diagrammes UML.
- `docs/database/` : conception PostgreSQL et mapping Prisma.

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
