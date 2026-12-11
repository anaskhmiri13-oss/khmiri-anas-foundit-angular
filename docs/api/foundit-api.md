# FoundIt AI — contrat API (as-built)

Base URL API : `http://localhost:3000/api`
Stack : Express 5 + TypeScript + Prisma 7 + PostgreSQL 16.

Ce document décrit les routes **actuellement enregistrées** par le backend (`backend/src/app.ts`) et leur comportement réel (handlers + OpenAPI). Les chemins ci-dessous sont donnés relativement à `/api` (sauf mention contraire pour la documentation Swagger). Il ne décrit pas les fonctionnalités absentes ni les modèles non exposés.

## Réponse d'erreur

Toutes les erreurs ont la forme :

```json
{ "error": { "code": "FORBIDDEN", "message": "..." } }
```

Les erreurs de validation (Zod) utilisent `400` avec `code: "VALIDATION_ERROR"` et ajoutent `issues` :

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request body is invalid",
    "issues": [{ "path": "title", "message": "..." }]
  }
}
```

Codes d'erreur métier / HTTP observés (selon route) :
- `400` : `VALIDATION_ERROR`, `CATEGORY_UNAVAILABLE`, `CATEGORY_IN_USE`, `REPORT_NOT_APPROVED`, `REPORT_NOT_OPEN`, `SELF_CONVERSATION`, `CANNOT_READ_OWN_MESSAGE`, ou `BAD_REQUEST`.
- `401` : `UNAUTHORIZED` (JWT manquant/invalide/expiré, ou identifiants de connexion invalides).
- `403` : `FORBIDDEN` (compte suspendu ou rôle/participation insuffisant).
- `404` : `NOT_FOUND`.
- `409` : `EMAIL_TAKEN`, `CATEGORY_TAKEN`, `CONVERSATION_EXISTS`, `DUPLICATE`.
- `500` : `INTERNAL_ERROR`.

## Health et documentation OpenAPI

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Sonde de disponibilité. Retourne `200` avec `{ "status": "ok", "service": "foundit-api" }`. Ne vérifie pas la connectivité PostgreSQL. |
| GET | `/api-docs.json` | Public | Spécification OpenAPI JSON générée par le backend (route montée à la racine du serveur, pas sous `/api`). |
| GET | `/api-docs` | Public | Interface Swagger UI (route montée à la racine du serveur). |

Notes :
- URLs locales typiques : `http://localhost:3000/api/health`, `http://localhost:3000/api-docs`, `http://localhost:3000/api-docs.json`.
- Dans Swagger UI, utiliser l'authentification **Bearer JWT** avec le token retourné par `POST /api/auth/login`.
- La documentation interactive (Swagger/OpenAPI) est la référence machine-readable ; ce fichier Markdown est un résumé as-built.

## Authentification

Les routes protégées exigent `Authorization: Bearer <token>`. Le JWT contient `sub` (id utilisateur) et `role`. Le middleware recharge l'utilisateur à chaque requête : un token valide associé à un compte `SUSPENDED` est refusé (`403`). Le mot de passe est haché (bcrypt) et n'est jamais renvoyé.

| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Crée un compte `MEMBER` actif. |
| POST | `/auth/login` | Public | Vérifie les identifiants et renvoie un JWT + le profil public. |
| POST | `/auth/logout` | Authentifié (JWT valide, compte actif) | Réponse informative ; le JWT est stateless (le client doit le supprimer). |
| GET | `/auth/me` | Authentifié (JWT valide, compte actif) | Retourne le profil public de l'utilisateur courant (rechargé depuis le store). |

### `POST /auth/register`

Body :

```json
{
  "fullName": "Anas Khmiri",
  "email": "Anas@Example.com",
  "password": "motdepasse123",
  "phone": "00 000 000 000"
}
```

Validation/règles :
- `fullName` : string trimée, 2..120.
- `email` : string trimée + normalisée en minuscules, format email.
- `password` : 8..128.
- `phone` : optionnel, string trimée, max 30.

Réponses :
- `201` : `{ "user": { "id", "fullName", "email", "phone", "role", "accountStatus", "createdAt" } }`
- `409 EMAIL_TAKEN` : email déjà enregistré.
- `400 VALIDATION_ERROR` : body invalide.

### `POST /auth/login`

Body :

```json
{ "email": "anas@example.com", "password": "motdepasse123" }
```

Réponses :
- `200` : `{ "token": "...", "user": { ...profil public... } }`
- `401 UNAUTHORIZED` : email/mot de passe invalides.
- `403 FORBIDDEN` : compte suspendu.
- `400 VALIDATION_ERROR` : body invalide.

### `POST /auth/logout`

- Requiert un JWT valide (`401` sinon) et un compte actif (`403` si suspendu).
- Réponse `200` : `{ "message": "Logged out. Discard the token on the client side." }`
- Le backend ne révoque pas le JWT.

### `GET /auth/me`

- Requiert un JWT valide et un compte actif.
- Réponse `200` : `{ "user": { ...profil public... } }`
- `404 NOT_FOUND` si l'utilisateur n'existe plus.

## Catégories

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/categories` | Public | Liste les catégories **actives**, triées par nom. |
| GET | `/categories/admin` | ADMIN | Liste toutes les catégories (actives et inactives), triées par nom. |
| POST | `/categories` | ADMIN | Crée une catégorie active. |
| PATCH | `/categories/:id` | ADMIN | Modifie `name`, `description` et/ou `isActive`. |
| DELETE | `/categories/:id` | ADMIN | Supprime une catégorie non utilisée. |

Règles :
- `POST` body : `{ "name": string(2..80), "description"?: string(max 500) }` (champs trimés).
- `PATCH` body : champs optionnels (`name`, `description`, `isActive`), objet vide accepté.
- Conflit nom (création, comparaison insensible à la casse côté handler) : `409 CATEGORY_TAKEN`.
- `GET /categories/admin` requiert un JWT + rôle `ADMIN` (`401` sans auth, `403` si non ADMIN / compte suspendu).
- `DELETE` : `404` si catégorie absente ; `400 CATEGORY_IN_USE` si des annonces référencent encore la catégorie ; sinon `204` sans body.
- Renommer vers un nom existant peut être rejeté par la contrainte DB (conflit).

Réponse liste :
```json
{ "items": [ { "id": "...", "name": "...", "description": null, "isActive": true, "createdAt": "...", "updatedAt": "..." } ] }
```

## Signalements (ItemReport) — endpoints publics

Les endpoints publics n'exposent que les annonces **APPROVED**, **non RESOLVED** et **non supprimées** (`deletedAt` null). Les annonces RESOLVED ne sont pas visibles publiquement (liste/détail public). Les réponses publiques ne contiennent pas de coordonnées privées.

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/reports` | Public | Recherche/liste publique paginée des annonces visibles. |
| GET | `/reports/:id` | Public | Détail public d'une annonce visible. |

### `GET /reports` — filtres et pagination

Query params :
- `q` : recherche insensible à la casse (sous-chaîne) dans `title`, `description`, `city`, `country`.
- `type` : `LOST` ou `FOUND` (valeur invalide ignorée).
- `categoryId` : identifiant exact de catégorie.
- `country` : filtre sous-chaîne insensible à la casse.
- `city` : filtre sous-chaîne insensible à la casse.
- `page` : défaut `1`, tronqué et borné à `1..10000`.
- `pageSize` : défaut `20`, tronqué et borné à `1..50`.

Réponse `200` :
```json
{
  "items": [ { /* report public */ } ],
  "total": 1,
  "page": 1,
  "pageSize": 20
}
```

### `GET /reports/:id`

- `200` : `{ "report": { ...report public..., "ownerId": "<uuid>" } }` (inclut `ownerId`).
- `404 NOT_FOUND` si l'annonce est absente, non APPROVED, RESOLVED ou supprimée.

## Signalements — routes personnelles (utilisateur connecté)

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/reports/mine` | Authentifié | Liste paginée des annonces **non supprimées** appartenant à l'utilisateur courant (tous statuts de modération/résolution). |
| GET | `/reports/mine/:id` | Propriétaire ou ADMIN | Détail d'une annonce non supprimée, quel que soit son statut de modération/résolution. |

### `GET /reports/mine`

Query params : mêmes filtres que `GET /reports` (`q`, `type`, `categoryId`, `country`, `city`, `page`, `pageSize`) plus :
- `moderationStatus` : `PENDING`, `APPROVED` ou `REJECTED`.
- `resolutionStatus` : `OPEN`, `IN_PROGRESS` ou `RESOLVED`.

Réponse `200` : même format paginé que `GET /reports` (`items`, `total`, `page`, `pageSize`).

### `GET /reports/mine/:id`

- `200` : `{ "report": { ...report..., "ownerId": "<uuid>" } }`
- `403 FORBIDDEN` si l'appelant n'est ni propriétaire ni ADMIN.
- `404 NOT_FOUND` si l'annonce est absente ou supprimée.

## Signalements — création, modification, suppression, modération, résolution

| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/reports` | Authentifié | Publie une annonce. |
| PATCH | `/reports/:id` | Propriétaire ou ADMIN | Met à jour une annonce (partiel). |
| DELETE | `/reports/:id` | Propriétaire ou ADMIN | Suppression logique (`deletedAt`). |
| PATCH | `/reports/:id/moderation` | ADMIN | Change le statut de modération. |
| PATCH | `/reports/:id/resolve` | Propriétaire ou ADMIN | Marque une annonce approuvée comme résolue. |

### `POST /reports` — création

Body :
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

Règles/validation :
- `title` 5..160, `description` min 10, `type` `LOST|FOUND`, `categoryId` UUID, `country`/`city` 2..100, `locationDetails` optionnel max 500, `itemDate` `YYYY-MM-DD` (parsable, non future), `imageUrl` optionnel URL.
- La catégorie doit exister et être active (`400 CATEGORY_UNAVAILABLE` sinon).
- L'auteur est l'utilisateur authentifié (JWT).
- **Statuts initiaux imposés par le backend : `moderationStatus = APPROVED`, `resolutionStatus = OPEN`**. L'annonce créée est donc immédiatement éligible à la visibilité publique (si non supprimée/non résolue).

Réponses : `201 { "report": ... }`, `400` (validation/catégorie/date), `401/403`.

### `PATCH /reports/:id` — modification

- Authentifié ; propriétaire ou ADMIN (`403` sinon).
- Body partiel (tous les champs optionnels, objet vide accepté) : mêmes contraintes que la création pour les champs fournis.
- `404` si annonce absente ou supprimée.
- Si `categoryId` fourni : doit être une catégorie existante et active (`400 CATEGORY_UNAVAILABLE`).
- Si `itemDate` fourni : doit être parsable et non future.
- **Aucun retour automatique à `PENDING`** : une annonce APPROVED reste APPROVED après édition (comportement actuel).

Réponse : `200 { "report": ... }`.

### `DELETE /reports/:id` — suppression logique

- Authentifié ; propriétaire ou ADMIN (`403` sinon).
- `404` si annonce absente ou déjà supprimée.
- Met `deletedAt` (suppression logique, historique conservé) et retourne `204` sans body.

### `PATCH /reports/:id/moderation` — modération ADMIN

- ADMIN uniquement.
- Body : `{ "moderationStatus": "PENDING" | "APPROVED" | "REJECTED" }`.
- `404` si annonce absente.
- Met à jour `moderationStatus` avec la valeur fournie.
- Réponse : `200 { "report": ... }`.

### `PATCH /reports/:id/resolve` — résolution

- Authentifié ; propriétaire ou ADMIN (`403` sinon).
- `404` si annonce absente ou supprimée.
- L'annonce doit être `APPROVED` (`400 REPORT_NOT_APPROVED` sinon).
- Marque `resolutionStatus = RESOLVED`. **Idempotent** : si déjà résolue, retourne l'annonce sans erreur.
- Réponse : `200 { "report": ... }`.
- Effet de visibilité : une annonce RESOLVED n'apparaît plus dans les endpoints publics (`GET /reports`, `GET /reports/:id`) mais reste visible via `GET /reports/mine` (owner/admin).

## Messagerie privée (conversations)

Fonctionnalité active : messagerie privée entre le **propriétaire** d'une annonce et un **utilisateur intéressé** (membre authentifié). Les participants sont dérivés côté serveur (JWT + propriétaire de l'annonce) ; les identifiants de participants ne sont pas fournis par le client.

Règles métier importantes :
- Accès réservé aux participants de la conversation (owner ou interested user) pour lecture/envoi/lecture de messages.
- Création de conversation possible uniquement sur une annonce **existante, non supprimée, `APPROVED` et `OPEN`**.
- Pas d'auto-conversation (`SELF_CONVERSATION`).
- Une seule conversation par couple (annonce, utilisateur intéressé) : doublon => `409 CONVERSATION_EXISTS`.
- L'envoi de message exige aussi que l'annonce sous-jacente soit encore **non supprimée, APPROVED et OPEN**.
- Le marquage "lu" s'applique à un message reçu (pas à son propre message).

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/conversations` | Authentifié (participant par nature de la liste) | Liste les conversations de l'utilisateur courant. |
| POST | `/conversations` | Authentifié | Démarre une conversation sur une annonce. |
| GET | `/conversations/:id` | Participant | Détail d'une conversation. |
| GET | `/conversations/:id/messages` | Participant | Liste paginée des messages (ordre chronologique). |
| POST | `/conversations/:id/messages` | Participant | Envoie un message. |
| PATCH | `/conversations/:id/messages/:messageId/read` | Participant destinataire | Marque un message reçu comme lu. |

### `GET /conversations`

Query params :
- `itemReportId` (optionnel) : filtre par annonce.
- `page` : défaut `1`, borné `1..10000`.
- `pageSize` : défaut `20`, borné `1..50`.

Réponse `200` :
```json
{
  "items": [ { /* conversation view */ } ],
  "total": 0,
  "page": 1,
  "pageSize": 20
}
```

La vue conversation inclut : `id`, `itemReportId`, `report` (résumé), `ownerId`, `interestedUserId`, `owner` (`id`, `fullName`), `interestedUser` (`id`, `fullName`), `lastMessageAt`, `lastMessage` (ou `null`), `unreadCount`, `createdAt`, `updatedAt`. Les participants n'exposent pas email/téléphone/mot de passe.

### `POST /conversations`

Body :
```json
{ "itemReportId": "<uuid>", "message": "Bonjour..." }
```
- `itemReportId` : UUID requis.
- `message` : optionnel, string trimée 1..2000 (message initial).

Réponses :
- `201 { "conversation": ... }`
- `400 SELF_CONVERSATION` : l'utilisateur tente de contacter sa propre annonce.
- `400 REPORT_NOT_APPROVED` / `400 REPORT_NOT_OPEN` : annonce non éligible.
- `404 NOT_FOUND` : annonce absente/supprimée.
- `409 CONVERSATION_EXISTS` : conversation déjà existante pour (annonce, utilisateur intéressé).

### `GET /conversations/:id`

- `200 { "conversation": ... }`
- `403` si l'appelant n'est pas participant.
- `404` si conversation inexistante.

### `GET /conversations/:id/messages`

Query params : `page` défaut `1` (1..10000), `pageSize` défaut `50` (1..100).

Réponse `200` :
```json
{ "items": [ { "id": "...", "conversationId": "...", "senderId": "...", "sender": {"id":"...","fullName":"..."}, "content": "...", "readAt": null, "createdAt": "..." } ], "total": 0, "page": 1, "pageSize": 50 }
```

### `POST /conversations/:id/messages`

Body : `{ "content": "..." }` (trimé, 1..2000).
- Expéditeur dérivé du JWT.
- `403` si non participant.
- `404` si conversation inexistante.
- `400 REPORT_NOT_APPROVED` / `REPORT_NOT_OPEN` ou `404` si l'annonce sous-jacente n'est plus éligible (supprimée/non approved/non open).
- `201 { "message": ... }`

### `PATCH /conversations/:id/messages/:messageId/read`

- Marque un message comme lu (réservé au participant destinataire).
- `403` si non participant de la conversation.
- `404` si conversation/message introuvable (ou message n'appartenant pas à la conversation).
- `400 CANNOT_READ_OWN_MESSAGE` si l'appelant tente de marquer son propre message.
- `200 { "message": ... }`

## Pagination, filtres et formats (récapitulatif)

- **Pagination** (quand applicable) : `page`/`pageSize` numériques, tronqués, bornés. Réponse : `{ items, total, page, pageSize }`.
  - Reports (public/mine) : défaut `page=1`, `pageSize=20`, max `pageSize=50`.
  - Conversations : défaut `page=1`, `pageSize=20`, max `pageSize=50`.
  - Messages : défaut `page=1`, `pageSize=50`, max `pageSize=100`.
- **Tri** : reports listés par `createdAt` décroissant ; messages en ordre chronologique ; conversations ordonnées par activité récente (côté store).
- **Filtres reports** : `q`, `type`, `categoryId`, `country`, `city` (+ `moderationStatus`, `resolutionStatus` sur `/reports/mine`). Valeurs enum invalides ignorées pour les filtres.
- **Format date** : `itemDate` en entrée `YYYY-MM-DD` ; les dates renvoyées sont des timestamps ISO (date-time) sauf sémantique de champ.
- **Enveloppes de réponse** : `{ user }`, `{ token, user }`, `{ category }`/`{ items }`, `{ report }`, `{ conversation }`, `{ message }`, listes paginées `{ items, total, page, pageSize }`.

## Fonctionnalités absentes / hors périmètre exposé

Les éléments suivants ne sont **pas** des fonctionnalités actives de l'API actuelle (aucune route enregistrée dans `backend/src/app.ts`) :
- **Demandes de mise en relation / Claim** (`/reports/:id/claims`, `/claims/*`) : non implémenté comme route active (modèle éventuellement hérité en base/schéma, mais pas exposé).
- **Signalements de contenu / ContentFlag** (`/reports/:id/flags`, etc.) : non implémenté comme route active (modèle éventuellement hérité, pas exposé).
- **Interface d'administration Angular** : partiellement disponible. La gestion des catégories est accessible via `/admin/categories` (route protégée par `adminGuard`). En revanche, aucune interface Angular dédiée à la modération des signalements n'est disponible ; celle-ci reste accessible uniquement par API.
- **Gestion admin des utilisateurs / statistiques / file d'attente dédiée** : non exposée.
- **Matching IA / suggestions** (service Python/FastAPI, `/reports/:id/matches`) : non implémenté.

Ne pas confondre les modèles de données hérités (Claim/ContentFlag) avec des endpoints disponibles.
