# FoundIt AI — Notes de conception des diagrammes de séquence

**Version :** 1.2  
**Référence :** cahier des charges FoundIt AI v1.2, diagrammes de cas d'utilisation, diagramme de classes et modèle relationnel validés le 27/11/2026.  
**Statut :** proposition de scénarios de séquence, en attente de prévisualisation et de validation.

## 1. Scénarios couverts

| Fichier | Scénario | Résultat attendu |
|---|---|---|
| `foundit_sequence_authentication.puml` | Inscription et connexion | Compte MEMBER créé ; JWT délivré uniquement après vérification des identifiants et du statut ACTIVE. |
| `foundit_sequence_publish_report.puml` | Publication LOST/FOUND | Nouvelle annonce créée avec `moderationStatus=PENDING` et `resolutionStatus=OPEN`. |
| `foundit_sequence_public_search.puml` | Recherche publique | Seules les annonces approuvées, non résolues et non supprimées sont retournées. |
| `foundit_sequence_create_claim.puml` | Création d'une demande | Claim PENDING créée uniquement si l'annonce et le type de demande sont compatibles. |
| `foundit_sequence_claim_resolution.puml` | Traitement et restitution | Une seule demande ACCEPTED active ; la restitution exige les deux confirmations. |
| `foundit_sequence_admin_moderation.puml` | Modération | ADMIN approuve, rejette ou retire une annonce selon ses droits. |
| `foundit_sequence_ai_matching.puml` | Matching bilingue | Les cinq suggestions les plus proches sont calculées via FastAPI ; l'indisponibilité IA est explicitement gérée. |

## 2. Responsabilités des couches

- **Angular** : collecte les entrées, effectue les validations d'interface, appelle Express et présente les états de succès/erreur.
- **Express** : authentifie l'appelant, vérifie les rôles et la propriété, applique les règles métier, sélectionne les données accessibles et pilote les transactions PostgreSQL.
- **PostgreSQL** : persiste les cinq entités métier, applique les clés étrangères, contraintes CHECK, index et index unique partiel.
- **FastAPI / PyTorch** : reçoit uniquement les titres et descriptions nécessaires au matching, calcule les embeddings et classe les candidates.
- **Le navigateur n'appelle jamais directement le service IA.**

## 3. Endpoints et conventions

Les routes suivantes sont explicitement indicatives dans le cahier des charges et servent de base aux séquences :

| Opération | Endpoint représenté |
|---|---|
| Inscription | `POST /api/auth/register` |
| Connexion | `POST /api/auth/login` |
| Déconnexion | `POST /api/auth/logout` |
| Profil connecté | `GET /api/auth/me` |
| Création d'annonce | `POST /api/reports` |
| Recherche publique | `GET /api/reports` |
| Détail public | `GET /api/reports/:id` |
| Création de demande | `POST /api/reports/:id/claims` |
| Demandes envoyées/reçues | `GET /api/claims/sent`, `GET /api/claims/received` |
| Transition de demande | `PATCH /api/claims/:id/status` |
| Matching IA | `GET /api/reports/:id/matches` |
| Classement interne IA | `POST /matching/rank` |

Le cahier des charges regroupe les routes d'administration sous `/api/admin` sans figer chaque chemin. Les séquences de modération emploient donc `/api/admin/...` avec une mention « route indicative à préciser dans Swagger ». Le contrat précis des actions transmises à `PATCH /api/claims/:id/status` (acceptation, refus, confirmation de restitution et retrait) doit aussi être détaillé avant l'implémentation.

## 4. Règles métier importantes montrées

1. L'inscription publique crée toujours un compte `MEMBER`, jamais `ADMIN`.
2. Un compte suspendu ne réalise pas les opérations réservées à un membre actif.
3. Une nouvelle annonce est `PENDING` et `OPEN`.
4. La recherche publique exclut les annonces non approuvées, résolues ou supprimées.
5. `OWNER_CLAIM` concerne exclusivement une annonce `FOUND`.
6. `FINDER_SIGNAL` concerne exclusivement une annonce `LOST`.
7. Une demande exige un compte actif, une annonce `APPROVED` et `OPEN`, et un demandeur différent de l'auteur.
8. Seul l'auteur traite normalement les demandes reçues.
9. L'acceptation met l'annonce en `IN_PROGRESS` et bloque une autre acceptation active.
10. Le backend verrouille l'annonce dans une transaction lors de l'acceptation ; l'index unique partiel reste une protection en base.
11. La demande ne devient `COMPLETED` et l'annonce `RESOLVED` qu'après les deux confirmations.
12. Les détails de preuve restent privés.
13. Une annonce retirée par l'administration utilise la suppression logique via `deleted_at` dans le modèle physique proposé.
14. Le matching vérifie la propriété de l'annonce source et sa visibilité avant de sélectionner les candidates.
15. Les candidates IA sont de type opposé, approuvées, non résolues, non supprimées et distinctes de l'annonce source.
16. Le service IA reçoit seulement les titres et descriptions publiques, sans images, coordonnées, demandes ou preuves.
17. Un score de similarité ne prouve pas que les annonces concernent le même objet.
18. Une panne du service IA renvoie un état d'indisponibilité explicite et ne bloque pas la recherche classique.

## 5. Hypothèses à préciser dans la conception de l'API

- Les codes HTTP exacts et les schémas de réponse devront être finalisés dans Swagger.
- L'endpoint de modération et le payload exact des actions ADMIN devront être nommés définitivement.
- Le payload de transition Claim doit distinguer clairement `ACCEPT`, `REJECT`, `CONFIRM_RETURN` et, si retenu, `WITHDRAW`.
- La durée, le transport et le stockage du JWT, ainsi que la stratégie de déconnexion/révocation, ne sont pas encore figés.
- Le code `503 MATCHING_SERVICE_UNAVAILABLE` est une proposition de réponse pour une dépendance IA indisponible ; il devra être harmonisé avec la politique globale d'erreurs HTTP.
- Les séquences sont des descriptions de conception ; elles ne signifient pas que les endpoints ou services sont déjà implémentés.

## 6. Prévisualisation

Chaque fichier `.puml` doit être prévisualisé localement avec l'extension PlantUML dans VS Code. Vérifier les fragments `alt`, les retours d'erreur, les activations et la lisibilité. Les exports SVG/PNG seront ajoutés après contrôle visuel.
