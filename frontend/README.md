# ReleaseCheck Frontend

**Your all-in-one release checklist tool.**

React + TypeScript + Vite SPA integrated with the ReleaseCheck GraphQL backend via Apollo Client (`@apollo/client`).

## Architecture

- Communicates solely with the backend GraphQL API configured via `VITE_GRAPHQL_URL`.
- No hardcoded release records and no `localStorage` persistence; all release state is persisted in Supabase PostgreSQL through the backend.
- Checklist definitions (`checklistSteps`) and release statuses (`planned` | `ongoing` | `done`) come directly from the backend.

## Environment Setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

```env
VITE_GRAPHQL_URL=http://localhost:4000/graphql
```

## Commands

```bash
npm install
npm run dev
npm test
npm run build
```
