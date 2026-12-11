# FoundIt — Plateforme de gestion des objets perdus et trouvés

Dépôt GitHub : `anaskhmiri13-oss/khmiri-anas-foundit-angular` (branche `feat/private-messaging`).

FoundIt est une application web full-stack permettant de publier et consulter des annonces d'objets perdus (`LOST`) ou trouvés (`FOUND`), de rechercher des annonces, et d'échanger via une messagerie privée liée à une annonce. Le projet inclut aussi un périmètre documentaire (UML, base de données, cahier des charges, rapport et présentation).

> État actuel (branche `feat/private-messaging`) : le MVP applicatif est implémenté (Angular + API Express/TypeScript + PostgreSQL/Prisma + Docker). **Le matching IA est définitivement exclu** de cette version ; les workflows Claim et ContentFlag ne sont pas implémentés comme parcours actifs.

## Fonctionnalités actuelles

### Disponibles dans Angular (frontend)
- Visiteur (accès public) : accueil, recherche/filtrage public, détail d'annonce (les vues publiques excluent les annonces non `APPROVED`, `RESOLVED` ou supprimées), inscription (`/register`) et connexion (`/login`, endpoints publics non réservés au membre).
- Membre authentifié (JWT) : restauration de session (`/auth/me`), déconnexion, création d'annonce `LOST`/`FOUND`, « Mes signalements » (liste/détail), modification, suppression logique et résolution (`APPROVED` requise) de ses annonces.
- Messagerie privée (`/messages`, `/messages/:id`) : création de conversation réservée à un utilisateur connecté non propriétaire pour une annonce `APPROVED`, `OPEN` et non supprimée (l'API renvoie `409 CONVERSATION_EXISTS` si la conversation existe déjà ; Angular récupère alors la conversation existante), échange de messages et marquage comme lu.
- Administration des catégories (`/admin/categories`, `adminGuard`) : consultation complète (`GET /api/categories/admin`), création, modification, activation/désactivation et suppression si non utilisée.

### Exposées par l'API (backend) sans écran Angular dédié
- Modération d'annonce : `PATCH /api/reports/:id/moderation` (`ADMIN`), sans écran Angular dédié ni file d'attente `PENDING`.
- Résolution d'annonce : `PATCH /api/reports/:id/resolve` (propriétaire du signalement ou `ADMIN`, annonce obligatoirement `APPROVED`, action idempotente ; également déclenchable dans Angular depuis le détail d'annonce et « Mes signalements »).

### Historiques / non implémentés (à ne pas présenter comme disponibles)
- Workflows Claim / restitution formalisée.
- Signalements de contenu (ContentFlag).
- Matching IA (aucun service/endpoint actif dans cette version).
- Gestion utilisateurs/statistiques/admin global.

### Architecture Angular (points techniques clés)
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

- **Backend** (`backend/`) : `npm test` (42 tests Vitest / Supertest sur `auth`, `categories`, `reports`, `conversations` et validation OpenAPI).
- **Frontend** (`frontend/`) : `npx ng test --watch=false` (116 tests Vitest sur les services, guards, interceptor, pipe personnalisé et composants).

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

- Les diagrammes de séquence historiques conservés sans suppression dans `docs/uml/` (`foundit_sequence_create_claim.puml`, `foundit_sequence_claim_resolution.puml`, `foundit_sequence_ai_matching.puml`) ne représentent pas des parcours actifs.
- La source de vérité fonctionnelle/API est le code backend + OpenAPI (`docs/api/foundit-api.md`).
