# FoundIt — Plateforme de gestion des objets perdus et trouvés

Dépôt GitHub : `anaskhmiri13-oss/khmiri-anas-foundit-angular` (branche `feat/private-messaging`).

FoundIt est une application web full-stack permettant de publier et consulter des annonces d'objets perdus (`LOST`) ou trouvés (`FOUND`), de rechercher des annonces, et d'échanger via une messagerie privée liée à une annonce. Le projet inclut aussi un périmètre documentaire (UML, base de données, cahier des charges, rapport et présentation).

> Etat actuel : Angular, API Express, PostgreSQL/Prisma, Docker et Nginx. Les parcours de restitution Claim, ContentFlag, moderation et administration sont actifs. Matching IA explicitement hors perimetre; aucun service de matching IA n est present.

## Fonctionnalités actuelles

### Disponibles dans Angular (frontend)
- Visiteur : accueil, recherche avec filtres de dates, tri et pagination, detail, inscription et connexion.
- Membre : gestion des annonces, profil, messagerie et demandes de restitution.
- Chaque annonce creee passe en moderation PENDING et reste privee jusqu a validation.
- Administration (/admin) : tableau de bord, moderation, gestion des utilisateurs, demandes Claim et ContentFlag.
- Administration des categories (/admin/categories).

### Hors perimetre
- Matching IA : aucun calcul de similarite, service ou endpoint de matching.

## Architecture Angular (points techniques clés)
- **Communication composant** : `ReportCard` (`input.required`, `input`, `output`).
- **Directives** : contrôle de flux (`@if`, `@for`), routage (`routerLink`, `routerLinkActive`), formulaires (`ReactiveFormsModule`) et liaisons de classes (`[class.*]`).
- **Pipe personnalisé** : `ReportTypeLabelPipe` (`reportTypeLabel`).
- **Services, `HttpClient` et Signals** : `AuthService`, `CategoriesService`, `ReportsService`, `ConversationsService`, plus `authInterceptor` (Bearer JWT) et guards (`authGuard`, `adminGuard`).
- **Reactive Forms avec validateurs personnalisés** : `notFutureDate` (annonce), `passwordsMatch` et `meaningfulName` (inscription).
- **CRUD complet sur 2 entités minimum** : `ItemReport` (création, recherche/détail, édition, résolution, suppression logique) et `Category` (liste publique/admin, création, modification/activation, suppression).

## Stack technique

| Partie | Technologie |
|---|---|
| Frontend | Angular (standalone), TypeScript, Router, Reactive Forms, HttpClient |
| Backend | Node.js, Express, TypeScript |
| Base de données | PostgreSQL |
| ORM / migrations | Prisma |
| API docs | OpenAPI / Swagger UI |
| Conteneurisation | Docker, Docker Compose, Nginx |

## Structure du dépôt

```text
.
├── README.md
├── docker-compose.yml
├── .env.example
├── frontend/                # Application Angular
├── backend/                 # API Express + Prisma
├── docs/
│   ├── api/                 # Contrat API as-built
│   ├── cahier-des-charges/  # Spécifications
│   ├── database/            # Modèle relationnel / snapshots Prisma-SQL
│   └── uml/                 # Diagrammes UML (actifs + historiques)
├── rapport/
└── presentation/
```

## Démarrage avec Docker (recommandé)

1. Si `.env` n'existe pas, créer depuis `.env.example` (sans écraser un `.env` existant) et renseigner des valeurs locales robustes pour `POSTGRES_PASSWORD` et `JWT_SECRET`.
2. Démarrer la stack :

```powershell
docker compose up -d --build db migrate api
```

ou la stack complète (incluant frontend Nginx) :

```powershell
docker compose up --build
```

3. Peupler les données initiales de démonstration (catégories + comptes `admin@foundit.local` et `member@foundit.local`, mot de passe par défaut `Admin12345` configurable via `SEED_PASSWORD`) :

```powershell
docker compose exec api npm run db:seed
```

4. Arrêter sans supprimer les données :

```powershell
docker compose down
```

> Ne pas utiliser `docker compose down -v` ni `prisma migrate reset` si vous devez préserver les données.

## URLs locales (configuration par défaut)

- Application Angular (Docker/Nginx) : `http://localhost:8080`
- API via Nginx : `http://localhost:8080/api`
- API directe (backend Express) : `http://localhost:3000/api`
- Swagger UI (via Nginx) : `http://localhost:8080/api-docs`
- Swagger UI (direct API) : `http://localhost:3000/api-docs`
- OpenAPI JSON : `http://localhost:8080/api-docs.json`
- Frontend dev (Angular CLI) : `http://localhost:4200` (`npm start` dans `frontend/`)

## Capture Swagger UI

![Capture Swagger UI — FoundIt AI API](docs/api/swagger-ui.png)

## Tests unitaires

- **Backend** (`backend/`) : `npm test` pour Vitest / Supertest.
- **Frontend** (`frontend/`) : `npx ng test --watch=false`.

## Livrables et documentation

- [Contrat API (as-built)](docs/api/foundit-api.md)
- [Documentation UML](docs/uml/README.md)
- [Diagramme de cas d'utilisation global](docs/uml/foundit_use_case_global.puml)
- [Cas d'utilisation membre](docs/uml/foundit_use_case_member.puml)
- [Cas d'utilisation administrateur](docs/uml/foundit_use_case_admin.puml)
- [Modèle relationnel / base de données](docs/database/README.md)
- [Cahier des charges v1.1](docs/cahier-des-charges/FoundIt_Cahier_des_charges_v1.1.md)
- [Cahier des charges v1.2 (périmètre IA historique, exclu)](docs/cahier-des-charges/FoundIt_Cahier_des_charges_v1.2.md)
- [Dossier rapport](rapport/README.md)
- [Dossier présentation](presentation/README.md)

## Sources et bibliothèques principales

Angular, RxJS, Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Zod, `bcryptjs`, `jsonwebtoken`, `swagger-ui-express`, Vitest, Supertest, Docker et Nginx.

## Notes

- Les sequences Claim et matching IA restent des documents historiques, pas des implementations de matching. Claim est toutefois un workflow actif; seul le matching IA est hors perimetre.
- La source de vérité fonctionnelle/API est le code backend + OpenAPI (`docs/api/foundit-api.md`).
