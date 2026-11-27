# FoundIt — Notes de conception du diagramme de classes

**Version :** 1.0  
**Référence fonctionnelle :** cahier des charges FoundIt v1.1 validé le 27/11/2026  
**Statut :** proposition de conception en attente de validation globale des six livrables.

## 1. Classes métier retenues

Le diagramme contient cinq entités métier :

- **User** : identité, authentification, rôle, état du compte et consentement de partage du téléphone.
- **Category** : classification des annonces.
- **ItemReport** : déclaration d'un objet perdu ou trouvé.
- **Claim** : demande de mise en relation liée à une annonce.
- **ContentFlag** : signalement d'une annonce par un membre.

Les acteurs MEMBER et ADMIN ne sont pas modélisés par deux classes héritant de User : ils représentent deux rôles d'un même type de compte. Le rôle est donc porté par l'énumération UserRole.

## 2. Énumérations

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

## 3. Associations et cardinalités

| Association | Cardinalité | Interprétation |
|---|---|---|
| User — ItemReport | User 1 / ItemReport 0..* | Chaque annonce possède exactement un auteur ; un membre peut publier plusieurs annonces. |
| Category — ItemReport | Category 1 / ItemReport 0..* | Chaque annonce appartient à une catégorie ; une catégorie peut classer plusieurs annonces. |
| User — Claim | User 1 / Claim 0..* | Chaque demande possède un demandeur ; un membre peut envoyer plusieurs demandes. |
| ItemReport — Claim | ItemReport 1 / Claim 0..* | Chaque demande concerne une annonce ; une annonce peut recevoir plusieurs demandes au cours de son cycle de vie. |
| User — ContentFlag | User 1 / ContentFlag 0..* | Chaque signalement possède un auteur. |
| ItemReport — ContentFlag | ItemReport 1 / ContentFlag 0..* | Chaque signalement concerne une annonce ; une annonce peut recevoir plusieurs signalements. |

Le propriétaire d'une annonce associée à une demande est obtenu par le chemin Claim → ItemReport → User auteur. Il n'est pas stocké une deuxième fois dans Claim afin d'éviter une relation redondante.

## 4. Contraintes métier représentées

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

## 5. Choix de modélisation

- **Un seul User avec un rôle** : MEMBER et ADMIN partagent les mêmes informations d'identité et d'authentification ; les permissions sont déterminées par UserRole.
- **ItemReport unique** : LOST et FOUND sont des valeurs de ItemType, pas deux classes distinctes.
- **Claim unique** : OWNER_CLAIM et FINDER_SIGNAL sont des valeurs de ClaimType, car les deux scénarios partagent le même cycle de vie.
- **Statuts séparés** : la modération d'une annonce et sa résolution sont deux dimensions indépendantes.
- **ContentFlag séparé** : un signalement possède son propre motif et son propre cycle de traitement.
- **Types abstraits** : Identifier, String, Text, Date et DateTime sont des types logiques. Les types SQL et les choix Prisma seront fixés dans l'Issue #5.

## 6. Points à décider dans le modèle relationnel (Issue #5)

Le diagramme ne fige pas les détails physiques suivants :

- choix entre UUID et identifiant numérique ;
- tailles maximales des chaînes et contraintes de format ;
- stratégie de suppression physique ou logique ;
- index et contraintes uniques exactes ;
- comportement ON DELETE / ON UPDATE ;
- éventuelle traçabilité de l'administrateur ayant traité un signalement ;
- stockage physique des images et conservation des fichiers.

Ces décisions seront détaillées dans le schéma PostgreSQL et le mapping Prisma, après validation du diagramme de classes.
