# Repository Guidelines

## Project Structure & Module Organization

This repository contains two applications. `spentra-backend/` is a Java 17 Spring Boot API: production code is under `src/main/java/com/spentra/backend` (controllers, services, repositories, models, security), and tests and test configuration are under `src/test/`. `spentra-frontend/` is a Next.js App Router application: routes live in `src/app`, shared UI in `src/components`, domain features in `src/features`, and API clients and shared utilities in `src/lib`. Frontend tests sit beside the code they cover. Read `spentra-frontend/AGENTS.md` before changing frontend code; it contains additional Next.js instructions.

## Architecture Notes

- Backend: layered `controller` → `service` → `repository`, with JPA entities in `model/entity`, DTOs in `model/dto`, and Lombok in use. Auth is JWT (`security/JwtSecurityFilter`, `JwtService`) plus Google sign-in and `RateLimitingFilter`; the authenticated user ID is the security principal. Data is user-scoped, so queries and mutations must filter by the current user. Other pieces: `GeminiService` (AI insights), `RecurringTransactionScheduler`, `/health` endpoint.
- Money is `BigDecimal` (use `util/Money` to round to two decimals), never `double`. Schema changes go in a new Flyway migration under `spentra-backend/src/main/resources/db/migration`; never edit an applied migration, and keep Hibernate on `validate`. Rate limiting reads the client IP from `X-Forwarded-For` using `app.rate-limit.trusted-proxy-count`.
- Frontend: API clients live in `src/lib/api` (`client.ts` is the shared fetch wrapper, `types.ts` the shared types); auth, settings and theme state live in `src/providers`. Tailwind CSS v4, React 19, Next.js 16.
- Endpoint reference: `API_DOCUMENTATION.md`.

## Build, Test, and Development Commands

Run commands from the relevant module directory:

- Backend: `./mvnw spring-boot:run` starts the API; `./mvnw test` runs JUnit tests; `./mvnw package` builds and tests the application.
- Frontend: `npm ci` installs from the lockfile; `npm run dev` starts the local server; `npm run build` creates a production build; `npm run lint` runs ESLint; `npm test` runs Vitest once.

Configure a local PostgreSQL connection for the backend and `NEXT_PUBLIC_API_BASE_URL` in `spentra-frontend/.env.local` for the frontend. Local backend overrides go in `application-local.properties`. Keep credentials out of source control (never commit `.env.local` or secrets).

## CI & Deployment

`.github/workflows/ci.yml` runs `mvn verify` for the backend and lint, test and build for the frontend (Node 22). Deployment is handled by the hosting platforms: the backend on Render and the frontend on Vercel. Keep both modules green before pushing.

## Coding Style & Naming Conventions

Follow surrounding code and keep changes focused. Java uses four-space indentation, `com.spentra.backend` packages, and descriptive `UpperCamelCase` class names; tests use a `Test` suffix. Frontend code uses TypeScript, the existing ESLint configuration, `PascalCase` React components, and `*.test.ts` / `*.test.tsx` test names. Do not introduce a new formatter or naming scheme without a project need.

## Testing Guidelines

Add or update tests for behavior changes. Backend tests use JUnit and Spring test support under `spentra-backend/src/test/java`; frontend tests use Vitest and live alongside source files. Run the relevant module's test command above, plus frontend lint when changing frontend code. No repository-wide coverage threshold is configured.

## Commit & Pull Request Guidelines

Recent history commonly uses Conventional Commit prefixes, for example `fix(auth): ...`, `feat(ai): ...`, and `test: ...`; use a short, imperative subject. Pull requests should explain the user-visible change, note affected modules, and list validation commands and results. Include screenshots for visual frontend changes and link a related issue when one exists.
