# Qbit - DB Analyzer

Connect to **PostgreSQL**, **MySQL**, or **MongoDB** — view DDL, run queries, compare schemas, and ask **Gemini** about your schema.

![DB Logger](docs/screenshot.png)

## Features

- **Connect** — Postgres, MySQL, or Mongo via form or **Use .env**. Browse tables/collections and view **DDL** for selected ones.
- **Schema** — Indexes, relationships, and an ER diagram (Mermaid) for selected tables.
- **Compare** — Two connections (e.g. Staging vs Prod); see diff and run DDL/INSERTs to a target DB.
- **Ask Gemini** — Prompt + selected tables’ DDL only. **Cmd/Ctrl+Enter** to run.
- **Query** — Run SQL (MySQL/Postgres) or JSON (Mongo) and see results as table or documents. **Cmd/Ctrl+Enter** to run; select text to run only that part.

## Install

```bash
npm install
```

Copy `.env.example` to `.env` and set:

- **GEMINI_API_KEY** — from [Google AI Studio](https://aistudio.google.com/apikey).

Optional: `GEMINI_MODEL`, `PORT`. For “Use .env” in the UI, set `POSTGRES_*` / `MYSQL_*` / `MONGODB_URI` as needed.

## Run

```bash
npm run dev
```

- Frontend: http://localhost:5173  
- Backend: http://localhost:3000

Or run separately: `npm run server` and `npm run client`.

## Tech

Node (Express), `pg`, `mysql2`, `mongodb`, `@google/genai`. Frontend: Vanilla JS, Vite.
