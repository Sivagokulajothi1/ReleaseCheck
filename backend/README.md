# ReleaseCheck Backend

Production-ready GraphQL backend for **ReleaseCheck**, built with Node.js, TypeScript, Express, Apollo Server, Prisma ORM v6, Zod, and Supabase PostgreSQL.

---

## 1. Project Overview

ReleaseCheck manages software release checklists and derives each release's readiness status (`planned`, `ongoing`, `done`) automatically on the backend from its seven standardized checklist steps. The API exposes a single GraphQL endpoint (`POST /graphql`) with strict input validation, optimistic concurrency control, connection pooling support for Supabase PostgreSQL, and containerization for local and Render deployment.

## 2. Features

- **Strict TypeScript** across all source and test files (`strict: true`, `noImplicitAny`, `strictNullChecks`).
- **GraphQL API (`POST /graphql`)** powered by Apollo Server + Express.
- **Automatic Status Calculation**: Release status (`planned` | `ongoing` | `done`) is always calculated dynamically from `completedSteps` and never stored or editable by clients.
- **Seven Fixed Checklist Steps** stored as frozen backend constants (`src/constants/checklistSteps.ts`) and cached in memory.
- **Optimistic Concurrency Control**: `toggleReleaseStep` uses an atomic `version` guard with bounded retries to prevent lost updates under concurrent requests.
- **Zod Validation & Standardized Errors**: Validates UUIDs, release names, ISO-8601 dates, step IDs, and pagination parameters, mapping failures to `BAD_USER_INPUT`, `NOT_FOUND`, `CONFLICT`, `DATABASE_ERROR`, and `INTERNAL_SERVER_ERROR`.
- **Production Hardening**: Environment validation at startup, CORS allowlisting, rate limiting on `/graphql`, graceful shutdown, and non-root Docker image.

## 3. Technology Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript 5
- **Web & GraphQL**: Express 4, Apollo Server 4, GraphQL 16
- **ORM & Database**: Prisma ORM v6, Supabase PostgreSQL (`TEXT[]` for `completed_steps`)
- **Validation**: Zod
- **Testing**: Vitest, Supertest
- **Load Testing**: k6
- **Containers**: Docker, Docker Compose

## 4. Backend Architecture

```text
HTTP Request (POST /graphql)
  └─ Express Middleware (CORS, JSON parser, express-rate-limit)
       └─ Apollo Server (/graphql)
            └─ Resolvers (src/graphql/resolvers.ts)
                 └─ Service Layer (src/services/release.service.ts)
                      ├─ Zod Validators (src/validators/release.validator.ts)
                      ├─ Domain Logic (src/utils/calculateStatus.ts)
                      └─ Prisma Client (src/config/database.ts) ──▶ Supabase PostgreSQL
```

## 5. Folder Structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── database.ts          # Singleton Prisma client + connect/disconnect helpers
│   │   └── env.ts               # Zod-validated environment configuration
│   ├── constants/
│   │   └── checklistSteps.ts    # Fixed 7 checklist steps + normalization helper
│   ├── graphql/
│   │   ├── context.ts           # GraphQL request context
│   │   ├── resolvers.ts         # Query/Mutation resolvers + DateTime scalar
│   │   └── schema.ts            # GraphQL SDL schema
│   ├── middleware/
│   │   └── errorHandler.ts      # Express error middleware
│   ├── services/
│   │   └── release.service.ts   # Business logic, OCC retries, Prisma queries
│   ├── types/
│   │   └── release.types.ts     # Shared TypeScript domain interfaces
│   ├── utils/
│   │   ├── calculateStatus.ts   # Automatic status & progress percentage helpers
│   │   └── errors.ts            # Standardized AppError & GraphQLError mapping
│   ├── validators/
│   │   └── release.validator.ts # Zod validation schemas
│   └── server.ts                # Express + Apollo Server bootstrap & shutdown
├── prisma/
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   └── 20261129000000_init/
│   │       └── migration.sql    # Initial releases table + indexes
│   └── schema.prisma            # Prisma v6 PostgreSQL schema
├── tests/
│   ├── helpers/
│   │   └── inMemoryReleaseRepo.ts
│   ├── graphql.test.ts          # Supertest GraphQL HTTP integration tests
│   ├── release.test.ts          # Service + OCC + validation tests
│   └── status.test.ts           # Automatic status condition tests
├── load-tests/
│   └── release-load-test.js     # k6 ramped load test (10 to 500 VUs)
├── Dockerfile
├── docker-compose.yaml
├── .dockerignore
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── tsconfig.build.json
└── README.md
```

## 6. Installation Instructions

```bash
cd backend
npm install
npm run prisma:generate
```

## 7. Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase connection details:

```bash
cp .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | No | HTTP port (default: `4000`) |
| `CORS_ORIGIN` | Yes | Comma-separated allowed frontend origins (e.g. `http://localhost:5173`) |
| `DATABASE_URL` | Yes | Supabase connection pooler URL (port `6543`, e.g. `?pgbouncer=true&connection_limit=10`) |
| `DIRECT_URL` | Migrations | Supabase direct PostgreSQL URL (port `5432`) for `prisma migrate` |
| `RATE_LIMIT_WINDOW_MS` | No | Rate limit window in ms (default: `60000`) |
| `RATE_LIMIT_MAX_REQUESTS` | No | Max GraphQL requests per IP per window (default: `300`) |

## 8. Supabase Setup

1. Open your Supabase project → **Project Settings** → **Database** → **Connection string**.
2. Copy the **Transaction Pooler** string (port `6543`) into `DATABASE_URL` and append `?pgbouncer=true&connection_limit=10`.
3. Copy the **Direct connection** string (port `5432`) into `DIRECT_URL` (used by Prisma CLI for migrations).
4. Never commit `.env` or expose your database password in client code or repositories.

## 9. Prisma Database Schema

Defined in `prisma/schema.prisma`:

- `Release` mapped to `releases`:
  - `id`: `UUID` primary key (`@default(uuid())`)
  - `name`: `VarChar(150)`
  - `releaseDate`: `DateTime` (`release_date`)
  - `additionalInfo`: optional `Text` (`additional_info`)
  - `completedSteps`: `String[]` mapped to PostgreSQL `TEXT[]` (`completed_steps`)
  - `version`: `Int` for optimistic concurrency control
  - `createdAt`, `updatedAt`: timestamps
  - Indexes: `idx_releases_release_date`, `idx_releases_created_at`, `idx_releases_name`

## 10. Database Migration Commands

Development migration:

```bash
npm run prisma:migrate
```

Production migration (CI / Render pre-deploy):

```bash
npm run prisma:migrate:deploy
```

## 11. GraphQL Endpoint

- **Endpoint**: `POST /graphql`
- **Health Probe**: `GET /health` (for Render / Docker container liveness checks)

## 12. GraphQL Queries

- `health: String!`
- `checklistSteps: [ChecklistStep!]!`
- `releases(limit: Int = 20, offset: Int = 0): [Release!]!`
- `release(id: ID!): Release!`

## 13. GraphQL Mutations

- `createRelease(input: CreateReleaseInput!): Release!`
- `updateRelease(id: ID!, input: UpdateReleaseInput!): Release!`
- `toggleReleaseStep(releaseId: ID!, stepId: String!, completed: Boolean!): Release!`
- `deleteRelease(id: ID!): DeleteReleaseResult!`

## 14. Example GraphQL Requests and Responses

### Health Query

```graphql
query {
  health
}
```

```json
{
  "data": {
    "health": "ReleaseCheck API is running"
  }
}
```

### Create Release

```graphql
mutation {
  createRelease(
    input: {
      name: "Version 1.2.0"
      releaseDate: "2026-12-10T10:00:00.000Z"
      additionalInfo: "Initial rollout checklist"
    }
  ) {
    id
    name
    releaseDate
    status
    completedSteps
    totalSteps
    completedCount
    progressPercentage
  }
}
```

```json
{
  "data": {
    "createRelease": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Version 1.2.0",
      "releaseDate": "2026-12-10T10:00:00.000Z",
      "status": "planned",
      "completedSteps": [],
      "totalSteps": 7,
      "completedCount": 0,
      "progressPercentage": 0
    }
  }
}
```

### Toggle Checklist Step

```graphql
mutation {
  toggleReleaseStep(
    releaseId: "550e8400-e29b-41d4-a716-446655440000"
    stepId: "github_prs"
    completed: true
  ) {
    id
    status
    completedSteps
    completedCount
    progressPercentage
  }
}
```

## 15. Local Development Instructions

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run dev
```

The GraphQL server starts at `http://localhost:4000/graphql`.

## 16. Docker Instructions

Ensure `backend/.env` is configured with your Supabase connection strings, then run:

```bash
cd backend
docker compose up --build
```

The container runs as a non-root user (`appuser`), exposes port `4000`, and includes a `/health` check.

## 17. Automated Testing Instructions

Run all Vitest unit and Supertest GraphQL integration tests:

```bash
cd backend
npm test
```

Watch mode:

```bash
npm run test:watch
```

> **Note on test isolation**: By default, `tests/release.test.ts` and `tests/graphql.test.ts` execute against an isolated in-memory repository (`tests/helpers/inMemoryReleaseRepo.ts`) so automated tests never touch or delete production Supabase data.

## 18. Performance Testing Instructions

Install [k6](https://k6.io/docs/get-started/installation/) and run against a running backend instance:

```bash
cd backend
k6 run load-tests/release-load-test.js
```

To target a deployed URL:

```bash
k6 run -e GRAPHQL_URL=https://your-service.onrender.com/graphql load-tests/release-load-test.js
```

The script ramps virtual users across `10 -> 25 -> 50 -> 100 -> 200 -> 500` VUs while measuring RPS, average duration, P95 latency, error rate, and failed requests.

## 19. Initial Benchmark Results

*Pending execution*: `k6` and live Supabase `DATABASE_URL` credentials are not yet present in this local environment, so benchmark measurements have not been recorded. Run `k6 run load-tests/release-load-test.js` against your Supabase-connected server and record actual measured metrics here.

## 20. Optimized Benchmark Results

The following backend optimizations are already implemented in the codebase and ready to benchmark:

1. **Database connection pooling**: Configured via Supabase pooler `DATABASE_URL` (`pgbouncer=true&connection_limit=10`) with singleton `PrismaClient`.
2. **PostgreSQL indexes**: Added `idx_releases_release_date`, `idx_releases_created_at`, and `idx_releases_name`.
3. **Pagination**: Bounded `releases(limit, offset)` queries (`default: 20`, `max: 100`).
4. **No-op write avoidance**: `toggleReleaseStep` returns immediately without a database `UPDATE` when the requested step state is already set.
5. **Optimistic concurrency control**: Atomic `updateMany` guarded by `version` with bounded retries prevents lost updates without table-level locks.
6. **Static checklist caching**: `CHECKLIST_STEPS` is frozen in memory (`Object.freeze`) with zero database queries.
7. **Rate limiting**: `express-rate-limit` protects `/graphql` from burst abuse (configurable via `RATE_LIMIT_MAX_REQUESTS`).

*Actual post-optimization k6 metrics pending execution in an environment with `k6` and live Supabase credentials.*

## 21. Deployment Instructions (Render)

1. Push the repository to GitHub (ensure `.env` is ignored by `.gitignore`).
2. Create a new **Web Service** on [Render](https://render.com) pointing to the `backend` root directory.
3. Configure Build & Start commands:
   - **Build Command**: `npm ci && npm run prisma:generate && npm run build`
   - **Pre-Deploy Command**: `npm run prisma:migrate:deploy`
   - **Start Command**: `npm run start`
4. Configure Render **Environment Variables**:
   - `NODE_ENV=production`
   - `PORT=4000`
   - `CORS_ORIGIN=https://<your-deployed-frontend-domain>`
   - `DATABASE_URL=<your-supabase-pooler-url>`
   - `DIRECT_URL=<your-supabase-direct-url>`
5. Set Render's **Health Check Path** to `/health`.
6. Once deployed, the public GraphQL endpoint will be available at `https://<your-service>.onrender.com/graphql`.

## 22. Design Decisions and Limitations

- **Derived Status**: Status is computed in `calculateReleaseStatus` from `completedSteps` rather than stored in PostgreSQL, eliminating status/checklist drift by construction.
- **Array Column vs Join Table**: Storing `completed_steps` as PostgreSQL `TEXT[]` avoids joins and extra checklist tables since the 7 checklist definitions are application-wide constants.
- **Optimistic Concurrency Control**: Using an integer `version` column (`updateMany` with `where: { id, version }`) guarantees concurrent checklist toggles on the same release do not overwrite each other.
- **No Auth**: Authentication and RBAC are intentionally omitted per specification; rate limiting and strict CORS origins protect the public API surface.
