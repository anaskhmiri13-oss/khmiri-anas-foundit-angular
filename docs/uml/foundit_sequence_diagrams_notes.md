# FoundIt — Notes des diagrammes de séquence

**Référence technique :** routeurs Express enregistrés dans `backend/src/app.ts`, implémentations dans `auth.ts`, `categories.ts`, `reports.ts`, `conversations.ts` et accès aux données dans `store.ts`.
**Périmètre :** version as-built sur la branche `feat/private-messaging`.

## 1. Séquences actives

| Fichier | Scénario | Endpoint(s) représenté(s) |
|---|---|---|
| `foundit_sequence_authentication.puml` | Inscription, connexion, restauration de session et déconnexion | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| `foundit_sequence_publish_report.puml` | Création d'un signalement LOST/FOUND | `POST /api/reports` |
| `foundit_sequence_public_search.puml` | Recherche, filtres, pagination de réponse et détail public | `GET /api/reports`, `GET /api/reports/:id` |
| `foundit_sequence_update_delete_report.puml` | Modification et suppression logique d'un signalement | `PATCH /api/reports/:id`, `DELETE /api/reports/:id` |
| `foundit_sequence_category_management.puml` | Gestion des catégories (`/admin/categories` + API) | `GET /api/categories/admin`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` (+ `GET /api/categories` public) |
| `foundit_sequence_admin_moderation.puml` | Changement du statut de modération | `PATCH /api/reports/:id/moderation` |

## 2. Séparation entre code actif et fonctionnalités absentes

Les routeurs effectivement enregistrés par `backend/src/app.ts` sont :

- `/api/auth`
- `/api/categories`
- `/api/reports`
- `/api/conversations`

Fonctionnalités implémentées (routes actives) :
- Authentification : inscription, connexion, profil courant, logout stateless.
- Catégories : liste publique des catégories actives, liste admin complète, création/modification/activation-désactivation/suppression admin.
- Signalements : recherche publique, détail public, création, liste personnelle (`GET /api/reports/mine`), détail propriétaire/admin (`GET /api/reports/mine/:id`), modification, modération admin (`PATCH /api/reports/:id/moderation`), résolution (`PATCH /api/reports/:id/resolve`), suppression logique.
- Messagerie privée : endpoints de conversations/messages enregistrés sous `/api/conversations` (création réservée à un utilisateur connecté non propriétaire pour une annonce `APPROVED`, `OPEN` et non supprimée ; `409 CONVERSATION_EXISTS` si existante avec récupération côté Angular ; liste/détail conversation, liste/envoi message, marquage lu réservés aux participants).
- Diagramme de séquence messagerie : la messagerie est implémentée dans le backend, mais son diagramme de séquence reste à créer dans un prochain lot.

Fonctionnalités absentes / non exposées (pas de routes enregistrées) :
- Claim (demandes de mise en relation) : aucun routeur `/api/claims` enregistré.
- ContentFlag (signalement de contenu) : aucun routeur de signalement enregistré.
- Matching IA (Python/FastAPI/PyTorch) : aucun endpoint actif.

Le schéma Prisma et les migrations SQL contiennent toujours les tables/modèles `claims` et `content_flags` (hérités), ainsi que les tables/modèles actifs `conversations` et `messages`. La présence de modèles hérités en base ne signifie pas qu'un workflow applicatif correspondant est exposé par l'API.

## 3. Autorisations et règles effectivement appliquées

### Authentification

- L'inscription (`POST /api/auth/register`) et la connexion (`POST /api/auth/login`) sont publiques (accessibles au visiteur non authentifié ; la connexion n'est pas réservée au membre déjà connecté).
- L'inscription publique normalise l'e-mail, valide le corps et crée un compte MEMBER.
- Le mot de passe est haché avec bcryptjs.
- La connexion vérifie le hash et refuse un compte SUSPENDED.
- Le JWT est vérifié sur les routes protégées ; l'utilisateur est rechargé depuis le store.
- `POST /api/auth/logout` ne révoque pas le JWT côté serveur : il renvoie un message et le client doit supprimer son token.
- `GET /api/auth/me` retourne les informations publiques de la session active.

### Catégories

- `GET /api/categories` est public et ne retourne que les catégories actives.
- `GET /api/categories/admin` est réservé à ADMIN (consommé notamment par l'interface Angular `/admin/categories`) et retourne les catégories actives et inactives.
- `POST`, `PATCH` et `DELETE` exigent `requireAuth` puis `requireAdmin`.
- `PATCH` peut modifier le nom, la description et `isActive`.
- `DELETE` retourne une erreur `CATEGORY_IN_USE` lorsque des signalements référencent la catégorie ; la suppression n'est possible que si elle n'est pas utilisée.

### Signalements

- `POST /api/reports` exige une session active. L'auteur est déterminé par le JWT, la catégorie doit être active et `itemDate` ne peut pas être dans le futur.
- Une création impose `moderationStatus = APPROVED` et `resolutionStatus = OPEN` ; l'annonce est immédiatement visible publiquement si elle n'est pas supprimée ni résolue (selon les règles de visibilité publique).
- `GET /api/reports` accepte `q`, `type`, `categoryId`, `country`, `city`, `page` et `pageSize`. Les résultats sont triés par `createdAt DESC`.
- La pagination est appliquée dans le handler Express après le chargement de l'ensemble filtré ; la requête Prisma actuelle n'utilise pas `skip/take`.
- La liste et le détail publics (`GET /api/reports`, `GET /api/reports/:id`) excluent les rapports non APPROVED, RESOLVED ou supprimés logiquement.
- `GET /api/reports/mine` exige une session active et retourne les annonces non supprimées du compte authentifié (avec filtres/pagination). `GET /api/reports/mine/:id` exige une session active et autorise le propriétaire ou un ADMIN.
- `PATCH /api/reports/:id` est autorisé au propriétaire ou à ADMIN. Une modification ne remet pas automatiquement une annonce APPROVED à PENDING (pas de retour automatique à PENDING dans le backend actuel).
- `PATCH /api/reports/:id/moderation` exige ADMIN et accepte `PENDING`, `APPROVED` ou `REJECTED`.
- `PATCH /api/reports/:id/resolve` est autorisé au propriétaire du signalement ou à ADMIN ; l'annonce doit obligatoirement être `APPROVED` (`400 REPORT_NOT_APPROVED` sinon). L'opération marque l'annonce comme RESOLVED (idempotente si déjà résolue) et la retire de la visibilité publique.
- `DELETE /api/reports/:id` est autorisé au propriétaire ou à ADMIN et renseigne `deletedAt` (suppression logique).

### Messagerie privée

- `POST /api/conversations` est réservé à un utilisateur connecté non propriétaire (`400 SELF_CONVERSATION` sinon) pour une annonce `APPROVED`, `OPEN` et non supprimée (`404 NOT_FOUND` si absente/supprimée, `400 REPORT_NOT_APPROVED` ou `400 REPORT_NOT_OPEN` sinon).
- Une seule conversation existe par couple `(itemReportId, interestedUserId)` : si elle existe déjà, l'API renvoie `409 CONVERSATION_EXISTS` ; le client Angular (`ReportDetail`) intercepte ce code et récupère alors la conversation existante via `GET /api/conversations?itemReportId=...` avant de rediriger vers `/messages/:id`.
- `GET /api/conversations`, `GET /api/conversations/:id`, `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/messages` et `PATCH /api/conversations/:id/messages/:messageId/read` sont réservés aux participants (`ownerId` ou `interestedUserId`).
- L'envoi d'un message (`POST /api/conversations/:id/messages`) vérifie également que l'annonce sous-jacente reste `APPROVED`, `OPEN` et non supprimée.
- `PATCH /api/conversations/:id/messages/:messageId/read` refuse de marquer son propre message comme lu (`400 CANNOT_READ_OWN_MESSAGE`).

## 4. Diagramme admin : interfaces disponibles et limites

L'interface Angular `/admin/categories` (protégée par `adminGuard`) existe et consomme `GET /api/categories/admin`, `POST /api/categories`, `PATCH /api/categories/:id` et `DELETE /api/categories/:id`. En revanche, la modération (`PATCH /api/reports/:id/moderation`) reste disponible uniquement par API, sans écran Angular dédié ni route de file d'attente `PENDING` : l'identifiant du rapport doit être connu par l'appelant. Aucune interface Angular d'administration globale (utilisateurs, statistiques) n'est livrée dans cette version.

## 5. Fichiers historiques conservés

Les fichiers suivants sont conservés sans suppression comme marqueurs d'archive et ne doivent pas être interprétés comme des scénarios actifs :

- `foundit_sequence_create_claim.puml`
- `foundit_sequence_claim_resolution.puml`
- `foundit_sequence_ai_matching.puml`

Ils rappellent que les anciennes propositions Claim et matching IA ne correspondent pas à l'API actuellement enregistrée.

## 6. Validation

Les sources PlantUML sont relues pour vérifier les blocs `@startuml` / `@enduml`, les participants, les fragments `alt` / `else` / `end` et les notes. La prévisualisation graphique doit être vérifiée localement avec l'extension PlantUML de VS Code avant l'export SVG/PNG.

**Limite de vérification distante :** l'édition de fichiers par l'API GitHub ne lance pas le moteur PlantUML. La syntaxe est contrôlée par lecture, mais le rendu visuel local reste à confirmer.
