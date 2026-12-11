# Documentation FoundIt

- `cahier-des-charges/` : exigences et regles de gestion.
- `uml/` : diagrammes PlantUML; certains scenarios sont conserves comme historique.
- `api/` : contrat API; le document de reference est OpenAPI servi sur `/api-docs.json`.
- `database/` : modele relationnel, schema Prisma/SQL et notes.

Etat applicatif actuel :
- Recherche publique avec filtres de dates, tri et pagination. Les annonces non approuvees, resolues ou supprimees sont masquees.
- Espace membre : profil, gestion des annonces, messagerie et demandes Claim.
- Administration : tableau de bord Angular pour la moderation, les utilisateurs, les demandes Claim et ContentFlag.
- Matching IA explicitement hors perimetre; aucun service ni endpoint de matching IA n est actif.