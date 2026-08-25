# OpenBC — Construction Management Portal

## Project Structure

```
OpenBC/
├── .github/workflows/   CI pipeline (lint, typecheck, build)
├── frontend/            Next.js 16 app (React, Tailwind, Supabase)
│   ├── src/app/         Routes (App Router)
│   ├── src/components/  Shared UI components (shadcn/ui + Base UI)
│   ├── src/lib/         Auth, Supabase client, utilities
│   └── types/           Generated Supabase database types
├── supabase/
│   └── migrations/      SQL migration files
└── opencode.json        AI assistant config
```

## Setup

```bash
git clone https://github.com/Shahid1610/OpenBC.git
cd OpenBC
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

## Branch Workflow

- `main` — shared baseline, always deployable
- Feature branches per dashboard:
  - `feature/owner-dashboard`
  - `feature/field-dashboard` (site engineer)
  - `feature/client-portal`
  - `feature/admin-dashboard` (super admin)

**Shared files require review before merging** since they affect every dashboard:
- `frontend/src/lib/`
- `frontend/src/types/`
- `frontend/src/components/ui/`
- `frontend/src/components/shared/` (when created)

## Team Notice

If you had the old repo cloned, **delete your local copy and re-clone fresh**.
The repo history was reset — `git pull` will not work cleanly.

## Tech Stack

- Next.js 16 (App Router, Turbopack)
- React 19
- Tailwind CSS 4
- Supabase (auth, database, RLS)
- TypeScript
