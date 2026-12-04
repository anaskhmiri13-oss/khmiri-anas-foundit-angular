# Frontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Connexion à l'API FoundIt

Le frontend consomme l'API Express via `HttpClient` :

- `src/environments/environment.ts` : `http://localhost:3000/api` en développement (remplacé par `/api` dans le build production).
- `src/app/core/` : services `AuthService`, `CategoriesService`, `ReportsService`, interceptor JWT et gestion des erreurs API.
- Le JWT est conservé dans `sessionStorage` sous `foundit.auth.token` ; il est ajouté automatiquement à toutes les requêtes vers l'API et supprimé à la déconnexion.

### Session et routes protégées

- Au démarrage, `provideAppInitializer` attend `GET /auth/me` : l'interface ne s'affiche jamais avec un token périmé encore marqué « connecté ».
- `authGuard` protège `/reports/create` et renvoie vers `/login?returnUrl=...` ; après connexion, l'utilisateur revient à la page demandée.
- Si `/auth/me` refuse le token (invalide ou expiré), le token local est supprimé et le header repasse à l'état non connecté.
- La déconnexion appelle `POST /auth/logout` puis efface la session locale, même si l'API refuse un token expiré.

Pour lancer le parcours complet :

```bash
# À la racine du dépôt, après avoir rempli .env
docker compose up -d db api
cd backend && npm install && npm run db:migrate && npm run db:seed
cd ../frontend && npm install && npm start
```

Ensuite ouvrir `http://localhost:4200`. Les mocks ont été supprimés : les tests unitaires mockent l'API avec `HttpTestingController`.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
