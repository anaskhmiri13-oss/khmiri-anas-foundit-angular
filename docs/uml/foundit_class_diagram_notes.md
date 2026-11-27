# FoundIt AI — Notes de conception du diagramme de classes

**Version :** 1.2  
**Référence fonctionnelle :** cahier des charges FoundIt AI v1.2 validé le 27/11/2026  
**Statut :** diagramme de classes validé le 27/11/2026.

## 1. Entités métier persistées

Le diagramme conserve les cinq entités métier :

- **User** : identité, authentification, rôle, état du compte et consentement de partage du téléphone.
- **Category** : classification des annonces.
- **ItemReport** : déclaration d'un objet perdu ou trouvé.
- **Claim** : demande de mise en relation liée à une annonce.
- **ContentFlag** : signalement d'une annonce par un membre.

L'ajout de FoundIt AI ne crée pas de nouvelle entité métier persistée dans la version 1.2.

## 2. Classes techniques liées au matching

Les classes suivantes représentent des services applicatifs et des contrats d'échange. Elles ne correspondent pas à des tables PostgreSQL.

| Classe | Rôle | Couche |
|---|---|---|
| `MatchingService` | Vérifie les droits, l'état de l'annonce source et sélectionne les candidates éligibles. | Backend Express |
| `AiMatchingClient` | Appelle l'API interne Python et convertit la réponse en DTO. | Backend Express |
| `MatchingRequest` | Transporte le texte de référence et les candidates envoyées au service IA. | DTO |
| `MatchingCandidateInput` | Transporte l'identifiant, le titre et la description d'une candidate. | DTO |
| `MatchSuggestion` | Retourne l'identifiant de l'annonce candidate, son rang et son score. | DTO |
| `TextMatchingService` | Orchestre l'encodage des descriptions et le classement. | Python / FastAPI |
| `MultilingualSentenceEncoder` | Encapsule le modèle de phrases multilingue et le calcul des embeddings/similarités. | Python / PyTorch |

### Flux logique

1. Le membre demande les suggestions pour l'une de ses annonces.
2. `MatchingService` vérifie que le membre est actif, propriétaire de l'annonce et que l'annonce est APPROVED et non résolue.
3. Le backend sélectionne les annonces candidates de type opposé, approuvées et non résolues ; il exclut l'annonce source.
4. `AiMatchingClient` construit un `MatchingRequest` limité aux titres et descriptions publics.
5. Le client appelle `POST /matching/rank` sur le réseau interne.
6. `TextMatchingService` utilise le même encodeur multilingue pour les textes français et anglais, calcule la similarité cosinus et classe les candidates.
7. Le service retourne les résultats ; Express récupère les informations publiques nécessaires et répond au frontend avec au maximum cinq suggestions.

La sélection des candidates et les contrôles d'autorisation restent exclusivement côté Express. Le microservice IA ne décide pas quelles annonces l'utilisateur est autorisé à consulter.

## 3. DTO et absence de persistance

`MatchingRequest`, `MatchingCandidateInput` et `MatchSuggestion` sont des objets de transfert temporaires.

Dans la V1.2 :
- les embeddings ne sont pas enregistrés dans PostgreSQL ;
- les scores et suggestions ne sont pas historisés dans une table ;
- `MatchSuggestion.reportId` référence l'annonce candidate existante ;
- Express peut charger les informations publiques de l'annonce à partir de cet identifiant ;
- la réponse est calculée à la demande et n'ajoute pas de relation persistante.

Une persistance ou un cache pourra être étudié ultérieurement si le volume d'annonces le justifie. Ce choix ne fait pas partie du modèle relationnel initial.

## 4. Énumérations métier

| Énumération | Valeurs |
|---|---|
| UserRole | MEMBER, ADMIN |
| AccountStatus | ACTIVE, SUSPENDED |
| ItemType | LOST, FOUND |
| ModerationStatus | PENDING, APPROVED, REJECTED |
| ResolutionStatus | OPEN, IN_PROGRESS, RESOLVED |
| ClaimType | OWNER_CLAIM, FINDER_SIGNAL |
| ClaimStatus | PENDING, ACCEPTED, REJECTED, CANCELLED, COMPLETED |
| FlagReason | SPAM, INAPPROPRIATE, FRAUD, DUPLICATE, OTHER |
| FlagStatus | PENDING, UNDER_REVIEW, ACTION_TAKEN, DISMISSED |

Les neuf énumérations restent inchangées par rapport au modèle métier initial.

## 5. Associations et cardinalités métier

| Association | Cardinalité | Interprétation |
|---|---|---|
| User — ItemReport | User 1 / ItemReport 0..* | Chaque annonce possède exactement un auteur ; un membre peut publier plusieurs annonces. |
| Category — ItemReport | Category 1 / ItemReport 0..* | Chaque annonce appartient à une catégorie ; une catégorie peut classer plusieurs annonces. |
| User — Claim | User 1 / Claim 0..* | Chaque demande possède un demandeur ; un membre peut envoyer plusieurs demandes. |
| ItemReport — Claim | ItemReport 1 / Claim 0..* | Chaque demande concerne une annonce ; une annonce peut recevoir plusieurs demandes au cours de son cycle de vie. |
| User — ContentFlag | User 1 / ContentFlag 0..* | Chaque signalement possède un auteur. |
| ItemReport — ContentFlag | ItemReport 1 / ContentFlag 0..* | Chaque signalement concerne une annonce ; une annonce peut recevoir plusieurs signalements. |

Le propriétaire d'une annonce liée à une demande est obtenu par le chemin Claim → ItemReport → User auteur. Il n'est pas stocké une deuxième fois dans Claim.

## 6. Contraintes métier représentées

1. Le rôle ADMIN n'est jamais attribué par l'inscription publique.
2. Un compte SUSPENDED ne peut pas exécuter les opérations réservées aux membres actifs.
3. Une annonce nouvellement créée commence avec moderationStatus = PENDING.
4. Seules les annonces APPROVED sont publiques.
5. Une demande ne peut concerner qu'une annonce APPROVED et OPEN.
6. OWNER_CLAIM est réservé aux annonces FOUND.
7. FINDER_SIGNAL est réservé aux annonces LOST.
8. Un membre ne peut pas envoyer une demande sur sa propre annonce.
9. Une seule demande ACCEPTED peut être active pour une annonce à la fois.
10. L'acceptation d'une demande place l'annonce en IN_PROGRESS.
11. COMPLETED exige la confirmation de l'auteur de l'annonce et du demandeur.
12. Une annonce RESOLVED ne reçoit plus de nouvelles demandes.
13. Les preuves de propriété et les coordonnées privées ne sont pas publiques.
14. Un membre ne peut pas signaler sa propre annonce.
15. Un signalement ne masque pas automatiquement l'annonce.
16. Les suggestions IA ne sont disponibles que pour le propriétaire membre actif d'une annonce source APPROVED et non résolue.
17. Les candidates doivent être de type opposé, APPROVED et non résolues ; l'annonce source est exclue.
18. Seuls le titre et la description publics sont transmis au service IA.
19. Le score de similarité n'est ni une probabilité calibrée ni une preuve de correspondance.
20. L'IA ne modère pas les annonces et ne confirme pas la restitution.

## 7. Choix de modélisation

- **Un seul User avec un rôle** : MEMBER et ADMIN partagent les mêmes informations d'identité et d'authentification ; les permissions sont déterminées par UserRole.
- **ItemReport unique** : LOST et FOUND sont des valeurs de ItemType, pas deux classes distinctes.
- **Claim unique** : OWNER_CLAIM et FINDER_SIGNAL sont des valeurs de ClaimType, car les deux scénarios partagent le même cycle de vie.
- **Statuts séparés** : la modération d'une annonce et sa résolution sont deux dimensions indépendantes.
- **ContentFlag séparé** : un signalement possède son propre motif et son propre cycle de traitement.
- **Services et DTO séparés des entités** : le matching enrichit le comportement de l'application mais ne crée pas de données métier persistantes dans la V1.2.
- **Modèle IA interchangeable** : `MultilingualSentenceEncoder` représente une interface de conception ; le modèle et sa version seront fixés après comparaison de la baseline sur le dataset FoundIt.
- **Types abstraits** : Identifier, String, Text, Date, DateTime, Float, List et Vector sont des types logiques. Les types PostgreSQL et les choix Prisma seront définis dans l'Issue #5.

## 8. Points à décider dans le modèle relationnel (Issue #5)

Le diagramme ne fige pas les détails physiques suivants :

- choix entre UUID et identifiant numérique ;
- tailles maximales des chaînes et contraintes de format ;
- stratégie de suppression physique ou logique ;
- index et contraintes uniques exactes ;
- comportement ON DELETE / ON UPDATE ;
- éventuelle traçabilité de l'administrateur ayant traité un signalement ;
- stockage physique des images et conservation des fichiers ;
- indexation SQL des champs utilisés pour la recherche classique ;
- éventuel cache des suggestions, qui n'est pas prévu dans le modèle initial.

Les décisions physiques sont maintenant proposées dans `docs/database/foundit_relational_model.md`, `foundit_postgresql_schema.sql` et `foundit_prisma_schema.prisma`, en attente de revue du modèle relationnel.
