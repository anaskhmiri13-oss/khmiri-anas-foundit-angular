# Cahier des charges — FoundIt AI

**Version :** 1.2  
**État :** proposition d'évolution du périmètre v1.1 — à valider  
**Périmètre :** plateforme publique générale avec matching sémantique des annonces  
**Langue de l'interface :** à confirmer lors de la conception UI/UX  
**Langues des descriptions prises en charge par le module IA :** français et anglais  
**Authentification :** JWT — rôles `MEMBER` et `ADMIN`  
**Stack cible :** Angular, Node.js/Express, TypeScript, PostgreSQL, Prisma, Python/FastAPI, PyTorch, Sentence Transformers, Docker

---

## Historique du document

| Version | Évolution |
|---|---|
| 1.0 | Première définition du périmètre, des acteurs, des modules et du modèle de données préliminaire. |
| 1.1 | Précision des règles de gestion, des statuts, des droits d'accès, de la confidentialité, du périmètre V1 et des critères techniques d'acceptation. |
| 1.2 | Proposition d'ajout de FoundIt AI : matching sémantique bilingue français/anglais, fine-tuning d'un encodeur pré-entraîné avec PyTorch, service Python dédié et critères d'évaluation. |

Ce document constitue la référence fonctionnelle et technique de départ. Les choix explicitement indiqués comme « à préciser en conception » seront détaillés dans les diagrammes UML, le modèle de données et la conception technique, sans modifier silencieusement le périmètre validé.

# 1. Présentation du projet

## 1.1 Contexte

La perte ou la découverte d'objets personnels est fréquente dans les espaces publics : transports, établissements scolaires, universités, entreprises, commerces, restaurants, lieux culturels et espaces de loisirs.

Les personnes concernées utilisent souvent des annonces dispersées sur les réseaux sociaux, des groupes locaux ou des contacts directs. Ces méthodes ne garantissent ni une recherche structurée, ni un suivi des demandes, ni une protection cohérente des informations personnelles.

FoundIt est une plateforme web publique qui centralise les déclarations d'objets perdus et trouvés. Elle permet de publier des annonces, rechercher des correspondances et organiser des demandes de mise en relation entre les personnes concernées. La version proposée FoundIt AI ajoute un moteur de matching sémantique qui compare les titres et descriptions en français ou en anglais afin de suggérer des annonces potentiellement liées, y compris lorsque les formulations diffèrent.

## 1.2 Problématique

Comment proposer un service web centralisé, simple et sécurisé permettant de déclarer des objets perdus ou trouvés, de rechercher des annonces pertinentes — y compris par similarité sémantique entre descriptions françaises et anglaises — et de faciliter la restitution des objets à leurs propriétaires ?

## 1.3 Objectifs

- Centraliser les annonces d'objets perdus et trouvés dans une seule plateforme.
- Permettre à un visiteur de consulter et rechercher les annonces publiques.
- Permettre à un membre de publier et gérer ses propres annonces.
- Faciliter la mise en relation par des demandes structurées.
- Assurer le suivi des annonces et des demandes jusqu'à leur résolution.
- Protéger les informations personnelles et les preuves de propriété.
- Permettre à un administrateur de modérer les annonces et les signalements.
- Réaliser une application Full Stack testable, documentée et déployable avec Docker.
- Proposer, dans FoundIt AI, des correspondances potentielles entre annonces LOST et FOUND à partir du sens de leurs descriptions en français et en anglais.
- Adapter et évaluer un encodeur de phrases multilingue pré-entraîné avec PyTorch, sans entraîner un grand Transformer depuis zéro.

# 2. Périmètre fonctionnel

## 2.1 Périmètre de la version V1

FoundIt est destinée au grand public et n'est pas limitée à un campus ou à une ville. Les annonces doivent donc pouvoir préciser au minimum un pays et une ville, ainsi qu'une description facultative du lieu.

La V1 comprend :

1. Inscription, connexion, déconnexion et gestion du profil.
2. Consultation publique des annonces approuvées.
3. Création et gestion des annonces LOST et FOUND.
4. Recherche, filtrage, tri et pagination.
5. Création et suivi des demandes de mise en relation.
6. Gestion des catégories.
7. Signalement d'annonces inappropriées.
8. Modération et administration.
9. Tableaux de bord membre et administrateur.
10. API REST documentée avec Swagger UI.
11. Module de matching sémantique des annonces en français et en anglais, avec suggestions classées pour les membres.
12. Tests et déploiement conteneurisé avec Docker Compose.

## 2.2 Hors périmètre de la V1

Les fonctionnalités suivantes ne sont pas prévues dans la première version :

- Application mobile native.
- Géolocalisation GPS en temps réel.
- Carte interactive et suivi de position.
- Messagerie instantanée.
- Paiement en ligne.
- Reconnaissance ou comparaison automatique d'images par IA : les photos ne sont pas utilisées par le moteur IA de la V1. Le matching porte uniquement sur les titres et descriptions textuelles.
- Chatbot conversationnel et génération automatique de descriptions.
- Notifications SMS.
- Système public de commentaires ou de notation des utilisateurs.

Elles pourront être étudiées comme évolutions futures, après livraison de la V1.

# 3. Acteurs et droits d'accès

## 3.1 Visiteur

Le visiteur n'a pas besoin de compte pour accéder aux fonctionnalités publiques.

Il peut :
- consulter la page d'accueil ;
- consulter les annonces dont la modération est approuvée et qui ne sont pas résolues ;
- rechercher et filtrer les annonces publiques ;
- consulter les détails publics d'une annonce ;
- créer un compte ;
- se connecter.

Il ne peut pas publier, modifier ou supprimer une annonce, ni créer une demande.

## 3.2 Membre authentifié — `MEMBER`

Le membre est une personne disposant d'un compte actif. Un même compte peut publier des annonces LOST et FOUND selon la situation.

Il peut :
- consulter et rechercher les annonces publiques ;
- créer une annonce LOST ou FOUND ;
- consulter ses propres annonces, y compris celles en attente de modération ;
- modifier et supprimer ses propres annonces selon les règles de gestion ;
- envoyer une demande sur une annonce éligible ;
- consulter les demandes qu'il a envoyées ;
- consulter et traiter les demandes reçues sur ses annonces ;
- confirmer ou retirer sa participation à une mise en relation selon l'état de la demande ;
- signaler une annonce qu'il estime inappropriée ;
- consulter et modifier son profil ;
- consulter son tableau de bord ;
- demander et consulter les suggestions de correspondance IA pour ses propres annonces approuvées et non résolues.

Un membre ne peut pas attribuer ou modifier lui-même son rôle.

## 3.3 Administrateur — `ADMIN`

L'administrateur dispose de permissions supplémentaires. Il peut :

- consulter les indicateurs globaux ;
- consulter et gérer les comptes membres ;
- suspendre ou réactiver un compte ;
- consulter les annonces ;
- approuver ou rejeter les annonces soumises à modération ;
- retirer une annonce publiée si elle enfreint les règles de la plateforme ;
- consulter et traiter les signalements ;
- créer, modifier, désactiver et supprimer les catégories lorsque les contraintes de données le permettent.

Le rôle ADMIN est attribué par un mécanisme contrôlé côté serveur. Il ne peut jamais être choisi depuis le formulaire d'inscription publique.

## 3.4 Matrice synthétique des permissions

| Fonctionnalité | Visiteur | MEMBER | ADMIN |
|---|:---:|:---:|:---:|
| Consulter les annonces publiques | Oui | Oui | Oui |
| Rechercher et filtrer | Oui | Oui | Oui |
| Consulter les suggestions IA de ses annonces | Non | Oui | Supervision technique si nécessaire |
| Créer une annonce | Non | Oui | Oui, selon besoin d'administration |
| Modifier/supprimer ses annonces | Non | Oui | Oui |
| Envoyer une demande | Non | Oui | Selon besoin de support, pas comme usage normal |
| Traiter les demandes reçues | Non | Sur ses annonces | Accès de supervision |
| Signaler une annonce | Non | Oui | Supervision |
| Gérer les catégories | Non | Non | Oui |
| Modérer les annonces | Non | Non | Oui |
| Gérer les comptes | Non | Son profil uniquement | Oui |

Les autorisations seront vérifiées côté backend. Les Guards Angular servent à contrôler la navigation et l'expérience utilisateur, mais ne remplacent jamais les contrôles serveur.

# 4. Description fonctionnelle détaillée

## 4.1 Authentification et profil

### Fonctionnalités
- Inscription d'un membre.
- Connexion par e-mail et mot de passe.
- Déconnexion.
- Renouvellement contrôlé de session lorsque le mécanisme de refresh est activé.
- Consultation du profil connecté.
- Modification du nom complet et du téléphone facultatif.
- Consultation de l'état du compte.

### Données d'inscription
- Nom complet : obligatoire.
- E-mail : obligatoire et unique.
- Mot de passe : obligatoire.
- Confirmation du mot de passe : obligatoire côté formulaire.
- Téléphone : facultatif.

### Règles
- L'e-mail est normalisé et unique.
- Le mot de passe respecte une politique minimale définie lors de l'implémentation.
- Le mot de passe est stocké sous forme hachée, jamais en clair.
- Un compte suspendu ne peut pas accéder aux opérations réservées aux membres.
- Le rôle initial d'une inscription publique est toujours MEMBER.
- Les jetons et secrets ne doivent jamais être écrits dans les journaux applicatifs.

L'authentification utilise JWT. La durée de validité des jetons et la stratégie précise de stockage/renouvellement seront définies dans la conception technique en tenant compte de la sécurité du navigateur.

## 4.2 Gestion des annonces — `ItemReport`

Une annonce représente un objet perdu ou trouvé.

### Types d'annonces
- `LOST` : objet perdu par l'auteur.
- `FOUND` : objet trouvé par l'auteur.

### Informations d'une annonce

| Champ | Obligatoire | Description |
|---|:---:|---|
| id | Oui | Identifiant unique |
| title | Oui | Titre clair de l'annonce |
| description | Oui | Description de l'objet et contexte utile |
| type | Oui | LOST ou FOUND |
| country | Oui | Pays concerné |
| city | Oui | Ville concernée |
| locationDetails | Non | Description plus précise du lieu, sans obligation de coordonnées GPS |
| itemDate | Oui | Date approximative ou exacte de perte/découverte |
| imageUrl | Non | Référence vers une image facultative |
| userId | Oui | Auteur de l'annonce |
| categoryId | Oui | Catégorie de l'objet |
| moderationStatus | Oui | État de modération |
| resolutionStatus | Oui | État de résolution |
| createdAt / updatedAt | Oui | Dates de création et de modification |

### Fonctionnalités
- Créer une annonce LOST ou FOUND.
- Consulter les annonces publiques.
- Consulter les détails d'une annonce.
- Consulter ses annonces personnelles.
- Modifier ses propres annonces.
- Supprimer ses propres annonces.
- Consulter le statut de modération et de résolution.

### Images
L'image est facultative. Les formats acceptés, la taille maximale et la solution de stockage seront définis lors de la conception technique. Le backend doit vérifier le type réel du fichier et sa taille ; une URL ou un nom de fichier fourni par le client ne doit pas être considéré comme une preuve de sécurité.

## 4.3 Recherche et consultation

La recherche s'effectue sur les annonces accessibles publiquement.

### Critères
- mots-clés dans le titre et la description ;
- type LOST ou FOUND ;
- catégorie ;
- pays ;
- ville ;
- période de perte ou de découverte.

### Fonctionnalités
- combiner plusieurs filtres ;
- trier les résultats, notamment par date de publication ;
- paginer les résultats ;
- afficher un état vide lorsqu'aucune annonce ne correspond ;
- conserver ou réinitialiser les filtres selon les actions de l'utilisateur.

Les filtres et la pagination sont traités par l'API afin d'éviter de charger toutes les annonces dans le navigateur.

### Suggestions de correspondance sémantique — FoundIt AI

Le module FoundIt AI aide un membre à repérer des annonces susceptibles de concerner le même objet. Il compare le titre et la description d'une annonce avec ceux d'annonces candidates, en français et en anglais.

**Déclenchement et périmètre :**
- Un membre actif peut demander des suggestions pour une de ses annonces approuvées et non résolues.
- Pour une annonce LOST, les candidates sont des annonces FOUND ; pour une annonce FOUND, les candidates sont des annonces LOST.
- Les annonces candidates doivent être approuvées, non résolues et publiquement consultables. L'annonce de référence est exclue des candidates.
- La catégorie, le pays, la ville et la date peuvent servir à filtrer ou réordonner les candidates. En première version, ces informations ne doivent pas être des filtres stricts susceptibles d'écarter une correspondance linguistique pertinente.
- Le moteur compare uniquement le titre et la description. Il ne reçoit ni les coordonnées personnelles, ni les détails privés d'une demande, ni les preuves de propriété, ni les images.
- Le service retourne au maximum cinq suggestions classées. Chaque suggestion contient l'identifiant de l'annonce, son rang et un score de similarité.

**Approche technique proposée :**
- Utiliser initialement un encodeur de phrases multilingue pré-entraîné de la famille Sentence Transformers.
- Évaluer comme premier candidat `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`. Ce choix reste un candidat à benchmarker sur des exemples FoundIt ; le modèle définitif ne sera confirmé qu'après évaluation.
- Encoder les descriptions en vecteurs (*sentence embeddings*) à l'aide du même encodeur partagé, puis comparer les vecteurs avec la similarité cosinus.
- Adapter le modèle pré-entraîné par fine-tuning avec PyTorch sur des paires de descriptions annotées positives (même objet) et négatives (objets différents), en étudiant notamment la Contrastive Loss.
- Ne pas entraîner un Transformer de grande taille depuis zéro. La taille des batchs, la longueur des séquences et les couches entraînées seront ajustées aux ressources disponibles.

**Interprétation et limites :**
- Le score représente une similarité sémantique calculée par le modèle ; ce n'est ni une probabilité calibrée ni une preuve que deux annonces concernent le même objet.
- Les suggestions sont une aide à la recherche. La décision d'envoyer une demande et la confirmation de la restitution restent humaines.
- Si le service IA est indisponible, la recherche classique et les autres fonctionnalités de FoundIt doivent continuer à fonctionner. L'interface affiche alors un message explicite et ne doit pas présenter une absence de suggestions comme une absence certaine de correspondance.

## 4.4 Demandes de mise en relation — `Claim`

Le module Claim permet de proposer une correspondance entre une annonce et une personne susceptible de contribuer à la restitution de l'objet.

### Types
- `OWNER_CLAIM` : un utilisateur pense être propriétaire d'un objet publié dans une annonce FOUND.
- `FINDER_SIGNAL` : un utilisateur indique avoir trouvé un objet correspondant à une annonce LOST.

### Informations d'une demande
- identifiant ;
- type de demande ;
- message obligatoire ;
- détails de preuve facultatifs et privés ;
- annonce concernée ;
- utilisateur à l'origine de la demande ;
- statut ;
- dates de création et de modification.

### Fonctionnalités
- envoyer une demande sur une annonce éligible ;
- consulter ses demandes envoyées ;
- consulter les demandes reçues sur ses annonces ;
- accepter ou refuser une demande reçue ;
- annuler ou retirer sa demande lorsque les règles de statut le permettent ;
- confirmer la restitution ;
- consulter l'historique et le statut.

### Traitement de la restitution
L'acceptation d'une demande indique que les personnes souhaitent organiser la restitution ; elle ne signifie pas que l'objet a déjà été rendu. La demande ne devient COMPLETED qu'après confirmation de la restitution par les deux participants. Les confirmations sont enregistrées côté serveur.

La V1 ne fournit pas de messagerie instantanée. Les éventuelles coordonnées de contact ne sont jamais affichées publiquement et ne sont partagées entre les participants qu'après acceptation et selon le consentement de chaque utilisateur.

## 4.5 Catégories — `Category`

Exemples de catégories :
- Électronique ;
- Documents ;
- Accessoires ;
- Vêtements ;
- Sacs et bagages ;
- Clés ;
- Bijoux ;
- Autres.

L'administrateur peut ajouter, consulter, modifier et supprimer/désactiver les catégories.

Règles :
- le nom d'une catégorie doit être unique ;
- une catégorie désactivée n'est plus proposée pour les nouvelles annonces ;
- une catégorie déjà utilisée par des annonces ne doit pas être supprimée physiquement si cela casse l'historique ; elle doit être désactivée ou réaffectée après décision administrative.

## 4.6 Signalements — `ContentFlag`

Un membre peut signaler une annonce publiée lorsqu'il estime qu'elle est frauduleuse, inappropriée, abusive ou dupliquée.

Informations prévues :
- auteur du signalement ;
- annonce signalée ;
- motif ;
- description facultative ;
- statut de traitement ;
- dates de création et de mise à jour.

L'administrateur consulte les signalements et décide d'une action : rejet du signalement, demande de correction, retrait de l'annonce ou autre mesure de modération prévue par les règles de la plateforme.

## 4.7 Tableau de bord membre

Le tableau de bord du membre présente :
- le nombre de ses annonces ;
- la répartition LOST / FOUND ;
- les annonces en attente de modération ;
- les demandes envoyées ;
- les demandes reçues ;
- les demandes nécessitant une action ;
- les annonces résolues.

## 4.8 Tableau de bord administrateur

Le tableau de bord administrateur présente :
- le nombre de membres actifs et suspendus ;
- le nombre total d'annonces ;
- la répartition LOST / FOUND ;
- les annonces en attente de modération ;
- les demandes en attente ;
- les signalements à traiter ;
- le nombre d'annonces résolues.

# 5. Règles de gestion

## 5.1 Comptes et autorisations

**RG01.** La consultation des annonces approuvées est publique.  
**RG02.** Un compte actif est requis pour publier une annonce, envoyer une demande ou signaler une annonce.  
**RG03.** Un membre ne peut modifier ou supprimer que ses propres annonces.  
**RG04.** Un utilisateur ne peut pas modifier son rôle depuis son profil ou une requête publique.  
**RG05.** Les contrôles d'identité et de rôle sont appliqués côté backend à chaque opération protégée.  
**RG06.** Un compte suspendu ne peut plus effectuer les opérations réservées aux membres.

## 5.2 Annonces et modération

**RG07.** Une annonce doit posséder un titre, une description, un type, une catégorie, un pays, une ville et une date de perte/découverte.  
**RG08.** Le type d'annonce est exclusivement LOST ou FOUND.  
**RG09.** Toute nouvelle annonce commence avec le statut de modération PENDING.  
**RG10.** Seules les annonces dont le statut de modération est APPROVED sont visibles publiquement.  
**RG11.** Une modification portant sur les informations principales d'une annonce approuvée peut déclencher une nouvelle modération ; le comportement définitif sera appliqué uniformément par l'API.  
**RG12.** L'administrateur peut approuver ou rejeter une annonce et retirer une annonce publiée qui enfreint les règles.  
**RG13.** Une annonce supprimée par son auteur n'est plus visible publiquement ; les données liées sont conservées ou supprimées selon les contraintes d'intégrité et la politique de conservation définie techniquement.

## 5.3 Demandes et restitution

**RG14.** Une demande OWNER_CLAIM concerne obligatoirement une annonce FOUND.  
**RG15.** Une demande FINDER_SIGNAL concerne obligatoirement une annonce LOST.  
**RG16.** L'annonce doit être approuvée et ouverte pour recevoir une demande.  
**RG17.** Un membre ne peut pas envoyer une demande sur sa propre annonce.  
**RG18.** Seul l'auteur de l'annonce peut accepter ou refuser les demandes liées à cette annonce, sauf intervention administrative autorisée et tracée.  
**RG19.** Une annonce ne peut avoir qu'une seule demande acceptée active à la fois.  
**RG20.** L'acceptation d'une demande fait passer l'annonce à IN_PROGRESS et bloque les nouvelles demandes sur cette annonce.  
**RG21.** La restitution est considérée comme terminée après confirmation par les deux participants ; la demande passe alors à COMPLETED et l'annonce à RESOLVED.  
**RG22.** Si une demande acceptée est retirée avant la restitution, l'annonce peut revenir à OPEN si elle reste approuvée et si aucune autre demande acceptée n'est active.  
**RG23.** Une annonce RESOLVED ne reçoit plus de nouvelles demandes.

## 5.4 Confidentialité et signalements

**RG24.** Les détails de preuve d'une demande ne sont visibles que par les personnes autorisées à traiter cette demande et les administrateurs habilités lorsque cela est nécessaire.  
**RG25.** Les e-mails, téléphones et autres coordonnées privées ne sont jamais affichés dans les annonces publiques.  
**RG26.** Le partage d'un téléphone, s'il est proposé, nécessite le consentement explicite de son propriétaire et n'est accessible qu'aux participants d'une demande acceptée.  
**RG27.** Un membre ne peut pas signaler sa propre annonce.  
**RG28.** Un signalement ne modifie pas automatiquement le statut public d'une annonce ; la décision de modération appartient à l'administrateur.

## 5.5 Statuts

### Statut de modération d'une annonce — `moderationStatus`
- `PENDING` : en attente de validation.
- `APPROVED` : validée et visible publiquement si elle n'est pas résolue ou supprimée.
- `REJECTED` : rejetée ou retirée par décision de modération.

### Statut de résolution d'une annonce — `resolutionStatus`
- `OPEN` : annonce ouverte aux demandes.
- `IN_PROGRESS` : une demande a été acceptée et la restitution est en cours.
- `RESOLVED` : restitution confirmée.

La modération et la résolution sont indépendantes : une annonce peut être approuvée mais encore ouverte, ou approuvée et en cours de restitution.

### Statut d'une demande — `Claim.status`
- `PENDING` : en attente de décision.
- `ACCEPTED` : acceptée, restitution à organiser.
- `REJECTED` : refusée.
- `CANCELLED` : annulée ou retirée avant la fin.
- `COMPLETED` : restitution confirmée par les deux participants.

### Statut d'un signalement — `ContentFlag.status`
- `PENDING` : en attente d'examen.
- `UNDER_REVIEW` : en cours d'examen.
- `ACTION_TAKEN` : une action de modération a été prise.
- `DISMISSED` : signalement classé sans suite.

# 6. Modèle de données fonctionnel préliminaire

Les types exacts, les clés, les contraintes et les cardinalités seront fixés dans les diagrammes de classes et le modèle relationnel. La liste suivante définit le contenu fonctionnel attendu.

## 6.1 User
- `id` : identifiant.
- `fullName` : nom complet.
- `email` : adresse unique.
- `passwordHash` : mot de passe haché.
- `phone` : téléphone facultatif.
- `sharePhoneAfterAcceptance` : consentement facultatif au partage du téléphone après acceptation d'une demande.
- `role` : MEMBER ou ADMIN.
- `accountStatus` : ACTIVE ou SUSPENDED.
- `createdAt`, `updatedAt`.

## 6.2 Category
- `id` : identifiant.
- `name` : nom unique.
- `description` : description facultative.
- `isActive` : indique si la catégorie peut être sélectionnée pour une nouvelle annonce.
- `createdAt`, `updatedAt`.

## 6.3 ItemReport
- `id` : identifiant.
- `title`, `description`.
- `type` : LOST ou FOUND.
- `country`, `city`, `locationDetails` (facultatif).
- `itemDate` : date de perte/découverte.
- `imageUrl` : référence d'image facultative.
- `moderationStatus` : PENDING, APPROVED ou REJECTED.
- `resolutionStatus` : OPEN, IN_PROGRESS ou RESOLVED.
- `userId` : auteur.
- `categoryId` : catégorie.
- `createdAt`, `updatedAt`.
- `deletedAt` : marqueur de suppression logique si cette stratégie est retenue pour préserver l'historique.

## 6.4 Claim
- `id` : identifiant.
- `type` : OWNER_CLAIM ou FINDER_SIGNAL.
- `message` : message obligatoire.
- `proofDetails` : détails de preuve facultatifs et privés.
- `status` : PENDING, ACCEPTED, REJECTED, CANCELLED ou COMPLETED.
- `itemReportId` : annonce concernée.
- `claimantId` : membre à l'origine de la demande.
- `ownerConfirmedAt`, `claimantConfirmedAt` : dates de confirmation de restitution, si les deux confirmations sont retenues dans le modèle final.
- `createdAt`, `updatedAt`.

## 6.5 ContentFlag
- `id` : identifiant.
- `reporterId` : membre ayant signalé l'annonce.
- `itemReportId` : annonce concernée.
- `reason` : motif (par exemple SPAM, INAPPROPRIATE, FRAUD, DUPLICATE ou OTHER).
- `details` : description facultative.
- `status` : PENDING, UNDER_REVIEW, ACTION_TAKEN ou DISMISSED.
- `createdAt`, `updatedAt`.

## 6.6 Relations attendues

- Un User publie zéro ou plusieurs ItemReports ; un ItemReport a un seul auteur.
- Une Category classe zéro ou plusieurs ItemReports ; un ItemReport appartient à une Category.
- Un User peut envoyer zéro ou plusieurs Claims ; un Claim a un seul claimant.
- Un ItemReport peut recevoir zéro ou plusieurs Claims ; un Claim concerne un seul ItemReport.
- Un User peut créer zéro ou plusieurs ContentFlags ; un ContentFlag est créé par un seul reporter.
- Un ItemReport peut recevoir zéro ou plusieurs ContentFlags ; un ContentFlag concerne un seul ItemReport.

# 7. Exigences non fonctionnelles

## 7.1 Sécurité
- Hacher les mots de passe avec un algorithme adapté.
- Authentifier les requêtes privées avec JWT.
- Vérifier les rôles et la propriété des ressources côté API.
- Valider les entrées côté frontend et backend.
- Protéger les données privées et les preuves de propriété.
- Contrôler les fichiers téléversés (type et taille).
- Ne jamais committer de secret, jeton, mot de passe ou fichier `.env`.
- Prévoir une gestion centralisée des erreurs ; un Interceptor Angular est un bonus utile.
- Journaliser les opérations sensibles côté serveur sans enregistrer les mots de passe ou jetons.

## 7.2 Ergonomie et accessibilité
- Interface responsive sur ordinateur, tablette et téléphone.
- Navigation cohérente et libellés compréhensibles.
- Contrastes et tailles de texte lisibles.
- Formulaires avec erreurs proches des champs concernés.
- États de chargement, succès, erreur et liste vide.
- Confirmation des actions destructrices.

## 7.3 Performance
- Pagination côté serveur.
- Filtres et tri exécutés par l'API.
- Indexation des champs fréquemment recherchés si nécessaire.
- Chargement raisonnable des images.
- Limitation de la taille des requêtes et fichiers.
- Le calcul des suggestions IA ne doit pas bloquer la création ou la consultation classique des annonces ; les réponses du service IA doivent être limitées aux candidates autorisées et pertinentes.

## 7.4 Maintenabilité et qualité
- Séparation claire frontend/backend.
- Architecture modulaire et composants réutilisables.
- Logique métier et accès aux données dans des services côté Angular.
- Validation centralisée côté backend.
- Tests unitaires et tests d'intégration ciblés.
- Documentation des décisions techniques et des endpoints.
- Isolation du service IA dans un module Python dédié, avec dépendances et tests propres.
- Versionnement du modèle et traçabilité de la préparation des données, de l'entraînement et de l'évaluation.

## 7.5 Compatibilité
L'application doit fonctionner sur les versions modernes de Chrome, Firefox et Edge.

## 7.6 Fiabilité et confidentialité du module IA
- Les suggestions IA ne sont calculées qu'à partir d'annonces approuvées et de champs textuels publics.
- Les coordonnées, les preuves de propriété et les contenus privés ne sont jamais transmis au modèle.
- L'indisponibilité du service IA ne doit pas rendre indisponible l'API principale.
- Le service IA est accessible uniquement depuis le réseau interne de l'application ou via le backend ; il n'est pas exposé directement au navigateur.
- Les sorties sont présentées comme des suggestions, jamais comme une décision ou une preuve.

# 8. Architecture technique cible

## 8.1 Frontend — Angular

Le frontend met en œuvre les exigences du module :

| Exigence du cours | Application dans FoundIt |
|---|---|
| Composants réutilisables | Cartes d'annonces, formulaires, filtres, badges de statut |
| Communication `@Input` / `@Output` | Transmission d'une annonce à une carte et émission d'événements d'action |
| Directives structurelles | `@if`, `@for` ou équivalents |
| Pipe personnalisé | Présentation lisible d'un type ou statut d'annonce |
| Services et injection de dépendances | Services dédiés aux annonces, demandes, catégories et authentification |
| Routage et paramètres | Pages liste, détail `/reports/:id`, création, profil et administration |
| Reactive Forms | Inscription, connexion, annonce, demande et catégorie |
| Validateur personnalisé | Cohérence des dates et validations spécifiques d'un formulaire |
| HttpClient | Consommation de l'API REST |
| Gestion d'état | Services et Signals |
| Tests unitaires | Au minimum un service et un composant |

Bonus valorisés :
- Guards pour protéger les routes privées et administrateur.
- Interceptors pour ajouter le jeton d'accès et centraliser la gestion des erreurs.

## 8.2 Backend — Node.js, Express et TypeScript

Le backend expose une API REST et assure :
- l'authentification et l'autorisation ;
- les validations métier ;
- le CRUD des ressources ;
- les règles de propriété ;
- la modération et le traitement des demandes ;
- la communication avec PostgreSQL ;
- l'appel sécurisé au service IA Python pour obtenir des suggestions de correspondance ;
- la gestion cohérente des erreurs HTTP.

## 8.3 Persistance — PostgreSQL et Prisma

PostgreSQL conserve les comptes, catégories, annonces, demandes et signalements. Prisma est l'ORM prévu pour définir les modèles, relations et migrations.

Les suppressions et mises à jour doivent respecter les clés étrangères et l'historique nécessaire aux demandes et signalements.

## 8.4 API REST et Swagger UI

La documentation OpenAPI / Swagger UI sera accessible sur `/swagger` ou sur le chemin retenu et documenté dans le README.

Chaque endpoint doit documenter :
- sa méthode et son chemin ;
- son objectif ;
- les paramètres de chemin et de requête ;
- le corps de requête attendu ;
- les schémas de réponse ;
- les codes HTTP possibles ;
- les exigences d'authentification et de rôle.

Les ressources `ItemReport` et `Category` doivent proposer un CRUD complet (Create, Read, Update, Delete).

### Routes indicatives

| Domaine | Méthodes et routes indicatives | Accès |
|---|---|---|
| Auth | POST `/api/auth/register`, POST `/api/auth/login`, POST `/api/auth/logout`, GET `/api/auth/me` | Public / membre |
| Annonces | GET `/api/reports`, GET `/api/reports/:id` | Public selon visibilité |
| Annonces | POST `/api/reports`, PATCH `/api/reports/:id`, DELETE `/api/reports/:id` | Membre propriétaire |
| Catégories | GET `/api/categories` | Public |
| Catégories | POST, PATCH, DELETE `/api/categories/:id` | ADMIN |
| Demandes | POST `/api/reports/:id/claims` | Membre |
| Demandes | GET `/api/claims/sent`, GET `/api/claims/received` | Membre concerné |
| Demandes | PATCH `/api/claims/:id/status` | Auteur de l'annonce ou participant selon transition |
| Signalements | POST `/api/reports/:id/flags` | Membre |
| Matching IA | GET `/api/reports/:id/matches` | Membre propriétaire de l'annonce |
| Administration | Routes de modération, utilisateurs et statistiques sous `/api/admin` | ADMIN |

Cette liste est indicative : les chemins définitifs seront harmonisés lors de la conception et documentés dans Swagger avant l'intégration Angular. Le endpoint de matching reste exposé par Express ; le service IA Python ne doit pas être appelé directement depuis Angular.

## 8.5 Déploiement Docker

Le projet entier doit démarrer depuis la racine avec :

```bash
docker compose up --build
```

Le dépôt doit contenir :
- un Dockerfile frontend avec build multi-étapes : Node.js puis Nginx ;
- un Dockerfile backend ;
- un Dockerfile pour le service IA Python/FastAPI ;
- un `docker-compose.yml` orchestrant frontend, API, service IA et PostgreSQL ;
- un `.dockerignore` adapté ;
- un `.env.example` sans secret réel.

Le README indiquera les prérequis, la commande de lancement, les ports et les URL d'accès. Une capture de Swagger UI sera ajoutée au README. Les ports définitifs seront fixés lors de la configuration Docker. Le service IA charge le modèle au démarrage et expose son endpoint de ranking uniquement sur le réseau interne Docker.

## 8.6 Service IA — Python, FastAPI et PyTorch

Le service IA est un microservice Python indépendant du backend principal.

**Technologies envisagées :**
- Python ;
- FastAPI pour l'API interne ;
- PyTorch pour le fine-tuning et l'exécution du modèle ;
- Sentence Transformers et Transformers pour l'encodeur de phrases multilingue.

**Responsabilités :**
- charger une version identifiée du modèle au démarrage ;
- recevoir depuis Express le texte de l'annonce de référence et les annonces candidates autorisées ;
- produire les embeddings et calculer les scores de similarité cosinus ;
- retourner les candidates classées, dans la limite fixée par le backend ;
- fournir un endpoint de santé pour le contrôle du service.

**Contrat indicatif :** `POST /matching/rank`, appelé uniquement par Express. L'endpoint reçoit des identifiants techniques et des textes strictement nécessaires au matching ; il ne reçoit aucune donnée privée. Express reste responsable de l'authentification, de l'autorisation, de la sélection des candidates et de la validation des données entrantes.

**Entraînement et artefacts :**
- Le fine-tuning est réalisé dans un environnement de développement séparé du runtime de production.
- Les scripts et notebooks d'entraînement, la configuration, les versions des dépendances et les résultats d'évaluation sont documentés.
- Les poids du modèle ne sont pas nécessairement committés dans Git lorsqu'ils sont volumineux ; leur mode de téléchargement, de stockage ou de montage doit être documenté et reproductible.
- Le service doit pouvoir fonctionner sur CPU pour l'inférence de secours et les environnements sans GPU. L'utilisation de CUDA est une optimisation de l'environnement de développement, pas une condition de fonctionnement de l'application.

# 9. Tests et validation

## 9.1 Tests frontend obligatoires
- Tester au minimum un service Angular.
- Tester au minimum un composant Angular.
- Vérifier des validations de formulaires.
- Vérifier les états et comportements principaux des composants.

## 9.2 Tests backend
- Tester les endpoints CRUD des annonces et catégories.
- Tester les règles de propriété et les rôles.
- Tester les transitions de statut d'une demande.
- Tester la validation des données et les réponses d'erreur.
- Tester les accès aux données privées.

## 9.3 Tests d'intégration et de déploiement
- Inscription et connexion.
- Création, consultation, modification et suppression d'une annonce.
- Recherche et filtrage.
- Création, acceptation et finalisation d'une demande.
- Modération par l'administrateur.
- Démarrage des services avec Docker Compose.
- Vérification de l'accès à l'application et à Swagger UI.
- Vérification de la communication Express → service IA et du comportement de repli lorsque le service IA est indisponible.

## 9.4 Tests et évaluation du modèle IA
- Vérifier le prétraitement des descriptions françaises et anglaises.
- Construire des paires positives et négatives annotées et documenter leur origine.
- Séparer les données d'entraînement, de validation et de test sans répartir des annonces concernant le même objet réel entre plusieurs ensembles.
- Comparer le modèle pré-entraîné non ajusté (baseline) et le modèle après fine-tuning sur le même jeu de test.
- Rapporter au minimum Precision@5, Recall@5 et Mean Reciprocal Rank (MRR).
- Analyser séparément les résultats FR-FR, EN-EN, FR-EN et EN-FR.
- Tester les cas de descriptions courtes, ambiguës, contradictoires et sans correspondance connue.
- Documenter les faux positifs, les faux négatifs, les limites du dataset et la configuration d'entraînement.

# 10. Critères d'acceptation de la V1

La V1 sera considérée comme livrable lorsque les conditions suivantes sont vérifiées :

1. Un visiteur peut consulter et rechercher les annonces approuvées.
2. Un utilisateur peut s'inscrire, se connecter et gérer son profil.
3. Un utilisateur ne peut pas s'attribuer le rôle ADMIN.
4. Un membre peut créer, consulter, modifier et supprimer ses propres annonces.
5. Le CRUD des annonces et des catégories est complet.
6. Les filtres, le tri et la pagination fonctionnent côté API.
7. Un membre peut envoyer une demande compatible avec le type d'annonce.
8. L'auteur de l'annonce peut traiter les demandes selon les permissions prévues.
9. La restitution ne passe à l'état terminé qu'après les confirmations prévues.
10. Les preuves et coordonnées privées ne sont pas exposées publiquement.
11. L'administrateur peut modérer les annonces et traiter les signalements.
12. Les données sont persistées dans PostgreSQL.
13. L'API est documentée dans Swagger UI.
14. Au moins un service et un composant Angular disposent de tests unitaires.
15. Les Guards et Interceptors sont ajoutés comme bonus s'ils sont réalisables dans le temps disponible.
16. L'ensemble démarre avec `docker compose up --build`.
17. Le README contient les instructions, les URL d'accès et une capture Swagger UI.
18. Un membre autorisé peut obtenir au maximum cinq suggestions compatibles pour une annonce approuvée et non résolue, via l'API Express.
19. Les suggestions utilisent le texte en français et en anglais et sont présentées comme des correspondances potentielles, sans décision automatique de restitution.
20. Le modèle fine-tuné est comparé à sa baseline sur un jeu de test tenu à l'écart de l'entraînement ; les métriques et les limites sont documentées.
21. L'indisponibilité du service IA ne bloque pas la recherche classique ni les fonctions principales de FoundIt.
22. Le service IA n'expose pas au navigateur les endpoints internes et ne reçoit pas les données privées des membres.

# 11. Livrables du projet

- Dépôt GitHub individuel et à jour, créé dans l'organisation du cours selon la convention de nommage imposée.
- Application Angular fonctionnelle.
- API REST et documentation Swagger UI.
- Service IA Python/FastAPI avec modèle multilingue adapté et endpoint interne de matching.
- Scripts/notebooks de préparation des paires, fine-tuning et évaluation du modèle.
- Rapport d'évaluation comparant la baseline et le modèle ajusté.
- Base PostgreSQL et migrations.
- Fichiers Docker nécessaires.
- README complet et capture Swagger.
- Documentation de conception : cahier des charges, diagrammes UML et modèle relationnel.
- Rapport final au format PDF.
- Support de présentation.
- Démonstration individuelle de l'application.

# 12. Organisation du projet

Le travail est individuel et suivi dans GitHub Projects.

Le tableau Kanban comporte les statuts :
- Backlog ;
- À faire ;
- En cours ;
- En revue ;
- Terminé.

Chaque tâche est suivie sous forme d'Issue, avec description, responsable, échéance et état. Les modifications sont développées sur des branches dédiées, avec des commits réguliers et des Pull Requests vers la branche principale.

Les sources externes, bibliothèques, ressources graphiques et tutoriels utilisés doivent être mentionnés dans le README.

# 13. Points à préciser pendant la conception technique

Les points suivants ne modifient pas le périmètre fonctionnel. Ils seront fixés avant leur implémentation :

- durées des jetons JWT et stratégie exacte de renouvellement ;
- solution de stockage des images et taille maximale autorisée ;
- source, conditions d'utilisation, méthode d'annotation et taille du dataset de matching ;
- modèle multilingue définitif et version des bibliothèques retenues après benchmark ;
- hyperparamètres de fine-tuning adaptés aux ressources disponibles (batch size, longueur maximale des séquences, learning rate, couches entraînées) ;
- seuils de qualité acceptables après mesure de la baseline ;
- durée de conservation des annonces supprimées et des données associées ;
- règles détaillées de réouverture d'une annonce après annulation d'une demande acceptée ;
- mécanisme exact de partage des coordonnées après consentement ;
- ports et URL définitifs des conteneurs ;
- politique de langue et de formatage des dates pour une plateforme publique internationale.

Ces décisions devront être documentées et cohérentes entre les modèles, l'API, le frontend et les tests.

# Conclusion

FoundIt AI est une application web Full Stack publique permettant de centraliser les annonces d'objets perdus et trouvés et de faciliter leur restitution grâce à des demandes structurées et à des suggestions de correspondance sémantique bilingues.

Le cahier des charges définit les acteurs, les fonctionnalités, les règles métier, les contraintes de confidentialité, le modèle de données préliminaire, l'architecture cible, le service IA et les critères de validation.

Il sert de référence aux diagrammes UML, au modèle relationnel PostgreSQL, à l'API REST, à l'application Angular, aux tests et au déploiement Docker.

**Statut du document :** version 1.2 proposée pour revue ; la version 1.1 reste conservée comme référence approuvée antérieurement.
