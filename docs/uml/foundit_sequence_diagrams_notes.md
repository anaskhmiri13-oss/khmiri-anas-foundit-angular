# FoundIt — Notes des diagrammes de séquence

**Référence technique :** routeurs Express enregistrés dans `backend/src/app.ts`, implémentations dans `auth.ts`, `categories.ts`, `reports.ts` et accès aux données dans `store.ts`.  
**Périmètre :** version actuellement livrée sur `feat/frontend-angular-foundit`.

## 1. Séquences actives

| Fichier | Scénario | Endpoint(s) représenté(s) |
|---|---|---|
| `foundit_sequence_authentication.puml` | Inscription, connexion, restauration de session et déconnexion | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| `foundit_sequence_publish_report.puml` | Création d'un signalement LOST/FOUND | `POST /api/reports` |
| `foundit_sequence_public_search.puml` | Recherche, filtres, pagination de réponse et détail public | `GET /api/reports`, `GET /api/reports/:id` |
| `foundit_sequence_update_delete_report.puml` | Modification et suppression logique d'un signalement | `PATCH /api/reports/:id`, `DELETE /api/reports/:id` |
| `foundit_sequence_category_management.puml` | Gestion des catégories | `GET /api/categories`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` |
| `foundit_sequence_admin_moderation.puml` | Changement du statut de modération | `PATCH /api/reports/:id/moderation` |

## 2. Séparation entre code actif et modèles persistés hérités

Les routeurs effectivement enregistrés par `backend/src/app.ts` sont :

- `/api/auth`
- `/api/categories`
- `/api/reports`

Le schéma Prisma et la migration SQL initiale contiennent toujours les tables `claims` et `content_flags`, ainsi que leurs enums et leurs relations. Aucune route Claim ou ContentFlag n'est enregistrée dans l'application Express actuelle. Ces modèles sont conservés dans le diagramme relationnel pour refléter fidèlement la base, mais les workflows correspondants ne figurent pas dans les séquences actives.

Le matching IA (Python/FastAPI/PyTorch) n'est pas implémenté dans cette version et n'a aucun endpoint actif.

## 3. Autorisations et règles effectivement appliquées

### Authentification

- L'inscription publique normalise l'e-mail, valide le corps et crée un compte MEMBER.
- Le mot de passe est haché avec bcryptjs.
- La connexion vérifie le hash et refuse un compte SUSPENDED.
- Le JWT est vérifié sur les routes protégées ; l'utilisateur est rechargé depuis le store.
- `POST /api/auth/logout` ne révoque pas le JWT côté serveur : il renvoie un message et le client doit supprimer son token.
- `GET /api/auth/me` retourne les informations publiques de la session active.

### Catégories

- `GET /api/categories` est public et ne retourne que les catégories actives.
- `POST`, `PATCH` et `DELETE` exigent `requireAuth` puis `requireAdmin`.
- `PATCH` peut modifier le nom, la description et `isActive`.
- `DELETE` retourne une erreur `CATEGORY_IN_USE` lorsque des signalements référencent la catégorie ; la suppression n'est possible que si elle n'est pas utilisée.

### Signalements

- `POST /api/reports` exige une session active. L'auteur est déterminé par le JWT, la catégorie doit être active et `itemDate` ne peut pas être dans le futur.
- Une création impose `moderationStatus=PENDING` et `resolutionStatus=OPEN`.
- `GET /api/reports` accepte `q`, `type`, `categoryId`, `country`, `city`, `page` et `pageSize`. Les résultats sont triés par `createdAt DESC`.
- La pagination est appliquée dans le handler Express après le chargement de l'ensemble filtré ; la requête Prisma actuelle n'utilise pas `skip/take`.
- La liste et le détail publics excluent les rapports non APPROVED, RESOLVED ou supprimés logiquement.
- `PATCH /api/reports/:id` est autorisé au propriétaire ou à ADMIN. La modification d'un champ principal sur un rapport APPROVED le renvoie à PENDING.
- `DELETE /api/reports/:id` est autorisé au propriétaire ou à ADMIN et renseigne `deletedAt`.
- `PATCH /api/reports/:id/moderation` exige ADMIN et accepte PENDING, APPROVED ou REJECTED.

## 4. Diagramme admin : limite d'interface

L'API comporte des opérations d'administration pour les catégories et le statut de modération. En revanche, aucune interface d'administration Angular n'est livrée dans cette version. Il n'existe pas non plus de route dédiée pour lister les annonces en attente : la séquence de modération représente uniquement l'appel PATCH disponible lorsqu'un identifiant de rapport est connu.

## 5. Fichiers historiques conservés

Les fichiers suivants sont conservés comme marqueurs d'archive et ne doivent pas être interprétés comme des scénarios actifs :

- `foundit_sequence_create_claim.puml`
- `foundit_sequence_claim_resolution.puml`
- `foundit_sequence_ai_matching.puml`

Ils rappellent que les anciennes propositions Claim et matching IA ne correspondent pas à l'API actuellement enregistrée.

## 6. Validation

Les sources PlantUML sont relues pour vérifier les blocs `@startuml` / `@enduml`, les participants, les fragments `alt` / `else` / `end` et les notes. La prévisualisation graphique doit être vérifiée localement avec l'extension PlantUML de VS Code avant l'export SVG/PNG.

**Limite de vérification distante :** l'édition de fichiers par l'API GitHub ne lance pas le moteur PlantUML. La syntaxe est contrôlée par lecture, mais le rendu visuel local reste à confirmer.