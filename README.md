# Spentra

A full-stack expense tracker with budgets, recurring transactions and AI-assisted entry, built around a Spring Boot REST API.

**Live demo:** https://spentra-frontend.vercel.app (the free-tier API may take a few seconds to wake up)

| Overview | Budgets |
| --- | --- |
| ![Overview](docs/screenshots/dashboard.png) | ![Budgets](docs/screenshots/budgets.png) |

![Transactions](docs/screenshots/transactions.png)

![Ask AI](docs/screenshots/ai-assistant.png)

<sub>Screenshots use sample data from a local run. The Ask AI draft was produced by the backend's local fallback parser, since no Gemini key was configured.</sub>

## Features

- **Auth:** email and password sign-up/login, plus Google Sign-In. Stateless JWT sessions.
- **Transactions:** expenses and credits with categories, edit and delete.
- **Categories:** custom categories per user alongside shared ones.
- **Budgets:** monthly limits, global or per category, with spent/remaining/exceeded summaries.
- **Recurring transactions:** daily, weekly, monthly or yearly; a nightly job creates the due entries.
- **AI (Gemini):** turn free text ("Coffee 180 yesterday") or a receipt photo into a draft transaction, and get a cached monthly spending summary.
- **UI:** dashboard, budgets, AI assistant, settings (currency, theme), light and dark mode.

## Architecture

```mermaid
flowchart LR
    Browser["Next.js frontend<br/>(Vercel)"] -->|REST + JWT| API["Spring Boot API<br/>(Render)"]
    API --> DB[("PostgreSQL")]
    API -->|verify ID token| Google["Google Sign-In"]
    API -->|parse text / receipts, insights| Gemini["Gemini API"]
```

The backend is layered: `controller` -> `service` -> `repository` (Spring Data JPA), with entities (`User`, `Category`, `Expense`, `Budget`, `AiSummary`) and request/response DTOs under `model/`.

## Backend

Source: [`spentra-backend/src/main/java/com/spentra/backend`](spentra-backend/src/main/java/com/spentra/backend)

- **Authentication** ([`AuthService`](spentra-backend/src/main/java/com/spentra/backend/service/AuthService.java), [`JwtService`](spentra-backend/src/main/java/com/spentra/backend/security/JwtService.java)): passwords are hashed with BCrypt. Login, sign-up and Google login each return an HS256 JWT whose subject is the user ID (30-day expiry by default, configurable). Google ID tokens are verified server-side with `GoogleIdTokenVerifier`.
- **Security** ([`SecurityConfig`](spentra-backend/src/main/java/com/spentra/backend/config/SecurityConfig.java), [`JwtSecurityFilter`](spentra-backend/src/main/java/com/spentra/backend/security/JwtSecurityFilter.java)): stateless sessions, CSRF off (no cookies), CORS restricted to `ALLOWED_ORIGINS`. Only `/api/auth/**` and the health endpoints are public; a missing or invalid token gets a JSON `401`.
- **Rate limiting** ([`RateLimitingFilter`](spentra-backend/src/main/java/com/spentra/backend/security/RateLimitingFilter.java)): in-memory token bucket per client IP (burst 100, 10 tokens refilled every 10 s). Buckets are pruned on a schedule and capped at 10,000 tracked clients to bound memory. It is per instance. Behind a proxy, the client is the `X-Forwarded-For` entry added by the last trusted proxy (`RATE_LIMIT_TRUSTED_PROXY_COUNT`, default 1), so forged leading entries cannot pick a bucket; set it to 0 when the API is reached directly.
- **Money and schema:** amounts are `BigDecimal` (two decimal places, half-up rounding, via [`Money`](spentra-backend/src/main/java/com/spentra/backend/util/Money.java)) and stored as `NUMERIC(19,2)`. The schema is managed by Flyway migrations in [`db/migration`](spentra-backend/src/main/resources/db/migration); Hibernate only validates it. An existing database is baselined at V1 automatically.
- **Per-user data isolation:** services resolve the current user from the security context and scope every query to that user. Using another user's category or touching someone else's records is rejected. Covered by [`UserIsolationTests`](spentra-backend/src/test/java/com/spentra/backend/service/UserIsolationTests.java).
- **Scheduler** ([`RecurringTransactionScheduler`](spentra-backend/src/main/java/com/spentra/backend/scheduler/RecurringTransactionScheduler.java)): runs daily at midnight (server time), generates one transaction per missed occurrence (so downtime is caught up) and advances each template's next execution date.
- **AI** ([`GeminiService`](spentra-backend/src/main/java/com/spentra/backend/service/GeminiService.java)): text and receipt parsing return drafts for the user to confirm. Receipts are limited to 2 MB (JPEG, PNG, WebP, HEIC) and to one at a time. Monthly insights are stored per user and month, and fall back to a local summary when Gemini is unavailable.
- **Error handling** ([`GlobalExceptionHandler`](spentra-backend/src/main/java/com/spentra/backend/exception/GlobalExceptionHandler.java)): every error is `{ "message", "statusCode", "timestamp" }`, covering domain errors, validation failures, oversized uploads and unexpected exceptions (without leaking internals).
- **Health:** `/health` (liveness) and `/api/health` (checks the database).

## API overview

All routes except Auth and Health require `Authorization: Bearer <token>`. Request and response details are in [API_DOCUMENTATION.md](API_DOCUMENTATION.md).

| Area | Method and route | Purpose |
| --- | --- | --- |
| Auth | `POST /api/auth/signUp` | Register |
| | `POST /api/auth/login` | Email and password login |
| | `POST /api/auth/google` | Google ID token login |
| Users | `GET`, `PATCH /api/users/profile` | Read or update profile |
| Categories | `GET`, `POST /api/categories` | List or create |
| | `PATCH`, `DELETE /api/categories/{id}` | Update or delete |
| Transactions | `GET`, `POST /api/expenses` | List or create (incl. recurring) |
| | `PATCH`, `DELETE /api/expenses/{id}` | Update or delete |
| Budgets | `POST /api/budgets` | Create or update a monthly limit |
| | `GET /api/budgets/summary?month=` | Limits vs actual spend |
| AI | `POST /api/ai/parse-text` | Text to draft transaction |
| | `POST /api/ai/parse-receipt` | Receipt image to draft transaction |
| | `GET /api/ai/insights?month=&currency=` | Cached monthly summary |
| | `POST /api/ai/insights/refresh` | Regenerate summary |
| Health | `GET /health`, `GET /api/health` | Liveness, database check |

## Testing

```bash
cd spentra-backend && ./mvnw test      # 92 tests, H2 in-memory database
cd spentra-frontend && npm test        # 37 Vitest tests
cd spentra-frontend && npm run lint
```

- **Backend:** unit tests for auth, expenses, budgets, users, user isolation, Gemini parsing and insights, the recurring scheduler, the rate limiter (including forged `X-Forwarded-For` values), money rounding, JPQL aggregate queries, DTO validation and the exception handler, plus controller tests for AI and health endpoints, an application context test, and a test that applies the Flyway migrations and validates the entities against them.
- **Frontend:** API client, AI client, date-period and utility helpers, and dashboard logic.
- **CI:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the backend build and tests, and frontend lint, tests and build, on every push and pull request.

## Getting started

Requirements: Java 17, Node 22, PostgreSQL.

**Backend** (`spentra-backend/`), configured by environment variables:

| Variable | Purpose |
| --- | --- |
| `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | PostgreSQL connection |
| `JWT_SECRET` | Base64-encoded HMAC key for signing JWTs |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins (default: `http://localhost:3000,http://localhost:5173`) |
| `GOOGLE_CLIENT_ID` | Google Sign-In verification |
| `GEMINI_API_KEY` | AI features (optional) |
| `RATE_LIMIT_TRUSTED_PROXY_COUNT` | Reverse proxies in front of the API (default `1`, use `0` if none) |

Optional: `JWT_EXPIRATION`, `PORT`, `SPRING_JPA_DDL_AUTO` (default `validate`; Flyway creates and migrates the schema on startup), `MULTIPART_MAX_FILE_SIZE`. For local development you can put `spring.datasource.*`, `jwt.secret` and `gemini.api.key` in `src/main/resources/application-local.properties` (git-ignored) and run with the `local` profile.

```bash
cd spentra-backend
./mvnw spring-boot:run          # http://localhost:8080
```

**Frontend** (`spentra-frontend/`): copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_BASE_URL`; also `NEXT_PUBLIC_GOOGLE_CLIENT_ID` for Google Sign-In and `NEXT_PUBLIC_LOGO_DEV_KEY` for merchant logos.

```bash
cd spentra-frontend
npm ci
npm run dev                     # http://localhost:3000
```

**Docker (backend only):** the root `Dockerfile` builds the API image, passing the same environment variables at run time.

```bash
docker build -t spentra-backend .
docker run -p 8080:8080 --env-file backend.env spentra-backend
```

## Deployment

Frontend on Vercel, backend on Render. [`keep-render-awake.yml`](.github/workflows/keep-render-awake.yml) pings `/health` so the free instance stays warm.
