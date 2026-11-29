# ReleaseCheck

**Your all-in-one release checklist tool.**

ReleaseCheck is a full-stack release checklist management application built with React, TypeScript, Apollo Client, Node.js, Express, Apollo Server, GraphQL, Prisma ORM v6, and Supabase PostgreSQL.

---

## System Architecture

```text
React + TypeScript + Vite Frontend (frontend/)
    │
    │ Apollo Client / GraphQL (POST /graphql)
    ▼
Node.js + Express + Apollo Server Backend (backend/)
    │
    │ Prisma ORM v6 (DATABASE_URL pooler / DIRECT_URL migrations)
    ▼
Supabase PostgreSQL
```

- **Frontend** communicates exclusively with the backend GraphQL API (`VITE_GRAPHQL_URL`). No database credentials or direct Supabase connections exist in the frontend.
- **Backend** owns all validation (Zod), optimistic concurrency control (`version`), automatic release status derivation (`planned` / `ongoing` / `done`), and database persistence via Prisma ORM.

---

## Project Structure

```text
CRUD/
├── frontend/                  # React + TypeScript + Vite + Apollo Client SPA
│   ├── src/
│   │   ├── components/        # ReleaseTable, ReleaseForm, Checklist, StatusBadge, ProgressBar, ConfirmDialog
│   │   ├── graphql/           # Typed GraphQL queries & mutations (operations.ts)
│   │   ├── lib/               # Apollo Client configuration & error formatting (apolloClient.ts)
│   │   ├── pages/             # ReleasesPage, ReleaseDetailsPage
│   │   ├── styles/            # Plain CSS stylesheets
│   │   ├── types/             # TypeScript interfaces matching GraphQL schema
│   │   └── utils/             # Date formatting utilities
│   ├── .env.example
│   └── package.json
├── backend/                   # Node.js + Express + Apollo Server + Prisma v6
│   ├── prisma/                # schema.prisma & PostgreSQL migrations
│   ├── src/                   # GraphQL schema, resolvers, services, validators, config
│   ├── tests/                 # Vitest + Supertest automated test suite
│   ├── load-tests/            # k6 performance test script
│   ├── Dockerfile
│   ├── docker-compose.yaml
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Supabase Project Configuration

1. Create or open your project in [Supabase](https://supabase.com).
2. Navigate to **Project Settings** → **Database** → **Connection string**.
3. Copy the **Transaction Pooler** string (port `6543`) for `DATABASE_URL` and append `?pgbouncer=true&connection_limit=10`.
4. Copy the **Direct connection** string (port `5432`) for `DIRECT_URL` (used by Prisma migrations).

---

## Environment Variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```env
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:5173
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[YOUR_DB_PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10"
DIRECT_URL="postgresql://postgres.[PROJECT_REF]:[YOUR_DB_PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_GRAPHQL_URL=http://localhost:4000/graphql
```

Never commit `.env` files to GitHub.

---

## Database Schema

Defined in [backend/prisma/schema.prisma](backend/prisma/schema.prisma):

- **`releases` table (`Release` model)**:
  - `id`: `UUID` primary key (`@default(uuid())`)
  - `name`: `VARCHAR(150)` required
  - `release_date`: `TIMESTAMP(3)` required
  - `additional_info`: `TEXT` nullable
  - `completed_steps`: `TEXT[]` (`String[]`)
  - `version`: `INTEGER` (optimistic concurrency control)
  - `created_at` / `updated_at`: automatic timestamps
  - Indexes: `idx_releases_release_date`, `idx_releases_created_at`, `idx_releases_name`

Status is **never stored** in the database—it is computed dynamically by the backend from `completed_steps`:
- `0` completed steps → `planned`
- `1–6` completed steps → `ongoing`
- `7` completed steps → `done`

---

## GraphQL Endpoint & Operations

**Endpoint**: `POST /graphql` (plus `GET /health` liveness probe)

### Queries
- `health: String!`
- `checklistSteps: [ChecklistStep!]!`
- `releases(limit: Int = 20, offset: Int = 0): [Release!]!`
- `release(id: ID!): Release!`

### Mutations
- `createRelease(input: CreateReleaseInput!): Release!`
- `updateRelease(id: ID!, input: UpdateReleaseInput!): Release!`
- `toggleReleaseStep(releaseId: ID!, stepId: String!, completed: Boolean!): Release!`
- `deleteRelease(id: ID!): DeleteReleaseResult!`

---

## Local Development Commands

### 1. Backend Setup & Start

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run dev
```

Backend runs at `http://localhost:4000/graphql`.

### 2. Frontend Setup & Start

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

---

## Testing Instructions

### Backend Tests (Vitest + Supertest)

```bash
cd backend
npm run typecheck
npm test
npm run build
```

### Frontend Tests (Vitest + React Testing Library + Apollo `MockedProvider`)

```bash
cd frontend
npm test
npm run build
```

### Load Testing (k6)

```bash
cd backend
k6 run load-tests/release-load-test.js
```

---

## Deployment Configuration

### Backend (Render)
- **Root Directory**: `backend`
- **Build Command**: `npm ci && npm run prisma:generate && npm run build`
- **Pre-Deploy Command**: `npm run prisma:migrate:deploy`
- **Start Command**: `npm run start`
- **Health Check Path**: `/health`
- **Environment Variables**: `NODE_ENV=production`, `PORT=4000`, `FRONTEND_URL=https://<your-frontend-domain>`, `DATABASE_URL`, `DIRECT_URL`

### Frontend (Vercel / Netlify / Render Static Site)
- **Root Directory**: `frontend`
- **Build Command**: `npm ci && npm run build`
- **Publish Directory**: `dist`
- **Environment Variable**: `VITE_GRAPHQL_URL=https://<your-backend-domain>/graphql`
