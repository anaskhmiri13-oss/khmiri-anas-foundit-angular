# Cahier des charges — FoundIt

**Version :** 1.0  
**Périmètre :** plateforme publique générale  
**Authentification :** JWT, rôles MEMBER et ADMIN

## 1. Contexte et objectifs

FoundIt centralise les déclarations d'objets perdus et trouvés. La plateforme doit faciliter la recherche d'annonces et la mise en relation entre la personne qui a publié une annonce et les personnes susceptibles de l'aider à retrouver ou restituer un objet.

Objectifs : centraliser les annonces, permettre la recherche multicritère, suivre les demandes de mise en relation, protéger les données personnelles et fournir une administration pour la modération.

## 2. Acteurs

- **Visiteur :** consulte les annonces publiées, recherche, filtre, consulte les détails, s'inscrit et se connecte.
- **Membre authentifié :** publie des annonces LOST ou FOUND, gère ses propres annonces, envoie et suit des demandes, traite les demandes reçues sur ses annonces et gère son profil.
- **Administrateur :** gère les utilisateurs et les catégories, modère les annonces, examine les signalements et consulte les statistiques.

Un membre peut être à la fois une personne qui perd un objet et une personne qui en trouve un. Ces situations ne nécessitent pas des rôles distincts.

## 3. Modules fonctionnels

### 3.1 Authentification et profil

Inscription, connexion, déconnexion, consultation et modification du profil. L'e-mail doit être unique, le mot de passe est haché et l'accès aux opérations privées est contrôlé par JWT. Le rôle ADMIN ne peut jamais être choisi depuis l'inscription publique.

### 3.2 Annonces (ItemReport)

Une annonce comporte un titre, une description, un type (LOST ou FOUND), une catégorie, un lieu, une date de perte/découverte, une image facultative, un auteur et des statuts. Un membre peut créer, consulter, modifier et supprimer ses propres annonces.

### 3.3 Recherche

Recherche par mot-clé, type, catégorie, lieu et date, avec filtres combinables, tri et pagination. Seules les annonces approuvées sont visibles publiquement.

### 3.4 Demandes de mise en relation (Claim)

- `OWNER_CLAIM` : un utilisateur pense être propriétaire d'un objet publié dans une annonce FOUND.
- `FINDER_SIGNAL` : un utilisateur indique avoir trouvé un objet correspondant à une annonce LOST.

Une demande contient un message et peut inclure des détails de preuve privés. Son statut peut être PENDING, ACCEPTED, REJECTED, CANCELLED ou COMPLETED.

### 3.5 Catégories

L'administrateur peut ajouter, consulter, modifier et supprimer/désactiver les catégories d'objets.

### 3.6 Signalements et administration

Les membres peuvent signaler une annonce inappropriée. L'administrateur examine les signalements, modère les annonces, gère les comptes et consulte les statistiques.

## 4. Règles de gestion

1. Un compte est requis pour publier une annonce ou envoyer une demande.
2. Un membre ne peut modifier ou supprimer que ses propres annonces, sauf intervention administrative autorisée.
3. Une annonce doit avoir un titre, une description, un type, une catégorie, un lieu et une date de perte/découverte.
4. Le type est exclusivement LOST ou FOUND.
5. Seules les annonces approuvées sont visibles publiquement.
6. Une demande OWNER_CLAIM concerne une annonce FOUND.
7. Une demande FINDER_SIGNAL concerne une annonce LOST.
8. Un membre ne peut pas envoyer une demande sur sa propre annonce.
9. Seul l'auteur de l'annonce peut accepter ou refuser les demandes qui lui sont adressées, sous réserve des permissions administratives prévues.
10. Une annonce résolue ne reçoit plus de nouvelles demandes.
11. Les détails de preuve et les coordonnées privées ne sont jamais exposés publiquement.
12. Seul un administrateur peut gérer les utilisateurs et les catégories.
13. Les rôles et autorisations sont contrôlés côté backend.

### Statuts d'une annonce

La modération et la résolution sont deux dimensions séparées :

- `moderationStatus` : PENDING, APPROVED, REJECTED.
- `resolutionStatus` : OPEN, IN_PROGRESS, RESOLVED.

## 5. Modèle de données préliminaire

- **User :** id, fullName, email, passwordHash, phone?, role, createdAt, updatedAt.
- **Category :** id, name, description?, isActive.
- **ItemReport :** id, title, description, type, location, itemDate, imageUrl?, moderationStatus, resolutionStatus, userId, categoryId, createdAt, updatedAt.
- **Claim :** id, type, message, proofDetails?, status, itemReportId, claimantId, createdAt, updatedAt.
- **ContentFlag :** entité complémentaire prévue pour les signalements d'annonces (attributs définitifs à préciser lors de la conception UML).

Relations : un utilisateur publie plusieurs annonces et peut envoyer plusieurs demandes ; une catégorie regroupe plusieurs annonces ; une annonce reçoit plusieurs demandes et plusieurs signalements.

## 6. Exigences non fonctionnelles

- **Sécurité :** mots de passe hachés, JWT, contrôle d'accès côté API, validation des entrées, secrets hors dépôt, contrôle du type et de la taille des images.
- **Ergonomie :** interface responsive, navigation claire, retours de validation, états de chargement et messages d'erreur compréhensibles.
- **Performance :** pagination, filtres côté API et requêtes optimisées.
- **Maintenabilité :** architecture modulaire, séparation frontend/backend, services, tests et documentation.
- **Compatibilité :** navigateurs modernes (Chrome, Firefox, Edge).

## 7. Architecture technique prévue

- Frontend : Angular, TypeScript, composants réutilisables, `@Input`/`@Output`, directives, pipe personnalisé, services et injection de dépendances, Router, Reactive Forms, HttpClient, Signals et tests unitaires. Guards et Interceptors en bonus.
- Backend : Node.js, Express et TypeScript, API REST, validation, logique métier et autorisation.
- Données : PostgreSQL et Prisma.
- Documentation : OpenAPI / Swagger UI à `/swagger`.
- Déploiement : Docker, Docker Compose, Nginx et variables d'environnement.

## 8. Critères d'acceptation

L'application finale doit permettre l'inscription et la connexion, la protection des routes, la gestion CRUD des annonces et catégories, la recherche multicritère, l'envoi et le traitement des demandes, la modération, la persistance PostgreSQL, la consultation Swagger, les tests obligatoires et le démarrage complet avec `docker compose up --build`.

## 9. Hors périmètre de la première version

Application mobile native, géolocalisation GPS en temps réel, messagerie instantanée, paiements, reconnaissance d'images par IA et notifications SMS. Ces éléments pourront être étudiés comme évolutions futures.
