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
│   ├── api/
│   ├── cahier-des-charges/
│   ├── uml/
│   └── database/
├── rapport/
└── presentation/
```

## État du projet

Le cahier des charges FoundIt AI v1.2 reste la référence fonctionnelle validée.

- **Frontend Angular** : parcours public (accueil, recherche, détail, création, connexion, inscription) branché sur l'API via `HttpClient`. La recherche filtre par mot-clé, type, catégorie, pays et ville ; les nouvelles annonces sont publiées immédiatement avec le statut `APPROVED`.
- **Backend Express** : MVP opérationnel (authentification JWT, catégories, annonces avec modération) avec Prisma/PostgreSQL et tests sans base.
- **Docker Compose** : stack PostgreSQL, API Express et frontend Angular servi par Nginx (`docker compose up --build`).
- **Modération** : l'API expose `PATCH /reports/:id/moderation` pour les administrateurs, mais aucune interface d'administration n'est encore disponible.
- **Pas encore implémenté** : demandes de mise en relation, signalements, administration avancée, matching sémantique.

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
- [Contrat API du MVP](docs/api/foundit-api.md)
- Frontend : `http://localhost:8080`
- API via Nginx : `http://localhost:8080/api`
- Swagger UI : `http://localhost:8080/api-docs`
- OpenAPI JSON : `http://localhost:8080/api-docs.json` (routes protégées par Bearer JWT).
- `docs/cahier-des-charges/` : spécifications fonctionnelles et techniques.
- `docs/uml/` : diagrammes UML.
- `docs/database/` : conception PostgreSQL et mapping Prisma.

## Démarrage Docker complet

Si `.env` n'existe pas, créez-le depuis `.env.example` sans écraser un fichier existant, puis remplacez `POSTGRES_PASSWORD` et `JWT_SECRET` par des valeurs locales robustes. Depuis la racine du dépôt :

```powershell
docker compose up --build
```

Le service ponctuel `migrate` applique les migrations avec `prisma migrate deploy` avant le démarrage de l'API. Pour arrêter les conteneurs sans supprimer le volume PostgreSQL :

```powershell
docker compose down
````


## Configuration locale

1. Si `.env` n'existe pas, le créer depuis `.env.example` sans écraser un fichier existant, puis renseigner `POSTGRES_PASSWORD` et `JWT_SECRET`.
2. Démarrer toute la stack : `docker compose up --build` (PostgreSQL, migrations Prisma, API et frontend Nginx).
3. Charger les données de démonstration si nécessaire : `docker compose exec api npm run db:seed`. Les migrations sont appliquées par le service `migrate` au démarrage.
4. Lancer le frontend depuis `frontend/` : `npm install`, `npm start` (http://localhost:4200). En développement, l'URL de l'API est définie dans `frontend/src/environments/environment.ts`.
5. Ne jamais committer `.env`, des mots de passe, des jetons ou des clés secrètes.

Le détail des routes et des règles métier implémentées est dans [docs/api/foundit-api.md](docs/api/foundit-api.md).

## Organisation Git

Branches prévues :

- `main` : version stable.
- `feature/...` : développement d'une fonctionnalité.
- `docs/...` : documentation et conception.
- `fix/...` : correction d'un problème.

Les changements seront intégrés par Pull Request et suivis avec GitHub Issues et GitHub Projects.

## Sources et crédits

Les dépendances, ressources graphiques, tutoriels et sources externes utilisés pendant le développement seront référencés ici.
