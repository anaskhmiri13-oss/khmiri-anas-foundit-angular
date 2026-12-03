# FoundIt AI — contrat API (MVP)

Base URL : `http://localhost:3000/api`  
Stack : Express 5 + TypeScript + Prisma 7 + PostgreSQL 16.  
CORS : définir `CORS_ORIGIN` (par défaut `http://localhost:4200` dans le compose) pour autoriser le frontend Angular en développement.  
Ce document décrit les routes actuellement enregistrées dans le backend : santé, authentification, catégories, signalements et modération des signalements.

## Réponse d'erreur

Toutes les erreurs ont la forme :

```json
{ "error": { "code": "FORBIDDEN", "message": "..." } }
```

Les erreurs de validation (Zod) ajoutent `issues: [{ path, message }]` et utilisent le code `VALIDATION_ERROR`.

## Health check

`GET /api/health` est public et renvoie HTTP 200 avec `{ "status": "ok", "service": "foundit-api" }`. Cette route confirme que l'API répond, sans vérifier la connexion à PostgreSQL.

## Documentation interactive

- Swagger UI : `http://localhost:3000/api-docs` (ou `/api-docs` derrière un proxy de même origine).
- Spécification OpenAPI JSON : `http://localhost:3000/api-docs.json`.
- Dans Swagger UI, choisir l'authentification **Bearer JWT** et saisir le token renvoyé par `POST /api/auth/login`.

## Authentification

Les routes protégées exigent `Authorization: Bearer <token>`. Le JWT contient `sub` (id utilisateur) et `role`. Le middleware recharge l'utilisateur à chaque requête : un compte `SUSPENDED` est refusé (RG06). Le mot de passe est haché avec bcrypt (10 tours) et n'est jamais renvoyé.

| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Crée un membre `MEMBER`, e-mail normalisé |
| POST | `/auth/login` | Public | Vérifie les identifiants, renvoie un JWT |
| POST | `/auth/logout` | Membre | Réponse informative ; le client supprime son token (JWT sans état) |
| GET | `/auth/me` | Membre | Profil public de l'utilisateur connecté |

### `POST /auth/register`

```json
{
  "fullName": "Anas Khmiri",
  "email": "Anas@Example.com",
  "password": "motdepasse123",
  "phone": "00 000 000 000"
}
```

Réponse `201` : `{ "user": { "id", "fullName", "email", "phone", "role", "accountStatus", "createdAt" } }`.  
Conflit : `409 EMAIL_TAKEN`.

### `POST /auth/login`

```json
{ "email": "anas@example.com", "password": "motdepasse123" }
```

Réponse `200` : `{ "token": "...", "user": { ... } }`. Identifiants invalides : `401`. Compte suspendu : `403`.

## Catégories

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/categories` | Public | Catégories actives, triées par nom |
| GET | `/categories/admin` | ADMIN | Liste toutes les catégories, actives et inactives (`200`, `401`, `403`) |
| POST | `/categories` | ADMIN | Crée une catégorie active |
| PATCH | `/categories/:id` | ADMIN | Modifie nom, description ou `isActive` |
| DELETE | `/categories/:id` | ADMIN | Suppression refusée si des annonces l'utilisent (`400 CATEGORY_IN_USE`) |

`POST` accepte `{ "name": "Livres", "description": "..." }`.

`GET /categories/admin` exige `Authorization: Bearer <token>` avec un compte `ADMIN`. Un visiteur anonyme reçoit `401`, un membre non administrateur reçoit `403`.

## Annonces (`ItemReport`)

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/reports` | Public | Annonces `APPROVED`, non supprimées et non résolues, filtrables et paginées |
| GET | `/reports/:id` | Public | Détail d'une annonce approuvée, non supprimée et non résolue |
| POST | `/reports` | Membre | Publie immédiatement une annonce `APPROVED` / `OPEN` |
| PATCH | `/reports/:id` | Auteur ou ADMIN | Modifie l'annonce ; un signalement `APPROVED` reste approuvé après modification |
| DELETE | `/reports/:id` | Auteur ou ADMIN | Suppression logique via `deletedAt` (RG13) |
| PATCH | `/reports/:id/moderation` | ADMIN | Fixe `moderationStatus` à `PENDING`, `APPROVED` ou `REJECTED` (RG12) |

### Filtres de `GET /reports`

Les endpoints publics de liste et de détail masquent les annonces dont le statut de résolution est `RESOLVED`. Les annonces `OPEN` et `IN_PROGRESS` restent accessibles tant qu'elles sont approuvées et non supprimées.

`q` (titre, description, ville, pays), `type` (`LOST`/`FOUND`), `categoryId`, `country`, `city`, `page` (défaut 1), `pageSize` (défaut 20, max 50).

Réponse :

```json
{
  "items": [{ "id": "...", "title": "...", "type": "FOUND", "moderationStatus": "APPROVED", "...": "..." }],
  "total": 1,
  "page": 1,
  "pageSize": 20
}
```

### Création

```json
{
  "title": "iPhone 14 Pro noir",
  "description": "Téléphone retrouvé près de la bibliothèque.",
  "type": "FOUND",
  "categoryId": "<uuid d'une catégorie active>",
  "country": "Tunisie",
  "city": "Tunis",
  "locationDetails": "El Manar",
  "itemDate": "2026-11-28",
  "imageUrl": "https://..."
}
```

Règles appliquées : champs obligatoires et longueurs minimales (RG07), type limité à `LOST`/`FOUND` (RG08), catégorie active existante, date pas dans le futur. Coordonnées privées absentes des réponses publiques (RG25).

## Démarrage local

```bash
cp .env.example .env          # à la racine : POSTGRES_PASSWORD et JWT_SECRET
cp backend/.env.example backend/.env
docker compose up -d db
cd backend
npm install                   # génère le client Prisma via postinstall
npm run db:migrate            # applique les migrations Prisma de backend/prisma/migrations
npm run db:seed               # catégories + comptes de démonstration
npm run dev                   # http://localhost:3000/api/health
# Swagger UI : http://localhost:3000/api-docs
# OpenAPI JSON : http://localhost:3000/api-docs.json
npm test                      # tests sans base de données (store en mémoire)
```

Comptes du seed : `admin@foundit.local` et `member@foundit.local`, mot de passe `Admin12345` (surchargeable via `SEED_PASSWORD`, `SEED_ADMIN_EMAIL`, `SEED_MEMBER_EMAIL`).

## Frontend branché

L'application Angular consomme ce contrat depuis `http://localhost:4200` :

- URL de l'API : `frontend/src/environments/environment.ts` (`/api` en production, derrière un reverse proxy).
- Services : `frontend/src/app/core/auth.service.ts`, `categories.service.ts`, `reports.service.ts`.
- JWT : stocké dans `sessionStorage` (`foundit.auth.token`) et ajouté par `auth.interceptor.ts` aux requêtes `/api/*`.
- Session : `provideAppInitializer` attend `GET /auth/me` avant d'afficher l'interface ; un token invalide/expiré est alors supprimé. `authGuard` protège `/reports/create` et conserve la page demandée dans `returnUrl`.
- Parcours couvert : inscription → connexion → publication (`APPROVED`, visible immédiatement) → recherche → détail. Les catégories du formulaire et des filtres viennent de `GET /api/categories`. La recherche envoie `q`, `type`, `categoryId`, `country` et `city` à `GET /api/reports` et garde ces filtres dans l'URL.
- Les mocks frontend ont été supprimés ; les tests Angular utilisent `HttpTestingController`.

```bash
cd frontend
npm install
npm start      # http://localhost:4200
npm test -- --watch=false
npm run build -- --configuration production
```

## Non encore implémenté

- Demandes de mise en relation (`/reports/:id/claims`, `/claims/sent`, `/claims/received`) et transitions de statut (RG14–RG23).
- Signalements (`/reports/:id/flags`, RG24–RG28).
- Interface d'administration : absente. Seul l'endpoint API `PATCH /reports/:id/moderation` permet aujourd'hui d'approuver ou rejeter une annonce (aucun écran admin dans Angular).
- Suggestions IA via le service Python/FastAPI (`GET /reports/:id/matches`).
