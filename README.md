# AdminPortal

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.1.2.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

### Use the real backend

The development build uses mock data until you change `src/environments/environment.development.ts`:

1. Start the backend on port 8080 with `SPRING_PROFILES_ACTIVE=supabase` and `APP_CORS_ALLOWED_ORIGINS=http://localhost:4200`.
2. Set `supabaseUrl` and `supabaseAnonKey` to the same Supabase project the backend uses. Use the public anon key. Never put the service-role key in this repository.
3. Set `useMockData` to `false`.
4. Give one backend user `ROLE_ADMIN` and sign in with that account.

### Google sign-in

"Continue with Google" appears only when `useMockData` is `false`. In the Supabase project, enable the Google provider and add `http://localhost:4200/auth/callback` (and the same path on the live site) to the redirect URLs. An account needs `ROLE_ADMIN` in the backend to get in.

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
