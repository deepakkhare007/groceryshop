# Kirana — Voice-Assisted Billing & Khata

A voice-assisted billing, credit-ledger (khata), and inventory PWA for small
Indian kirana shops. Cloud-connected with a robust offline cache. Ships as a
web app that installs to the home screen; native shell deferred.

The full concept, decisions, and roadmap live in
[`docs/project-plan.md`](docs/project-plan.md). Phase 1 (MVP) task breakdown
with acceptance criteria is in [`docs/phase-1-tasks.md`](docs/phase-1-tasks.md).

## Repo Layout

```
.
├─ docs/
│  ├─ project-plan.md      # Consolidated plan (locked v1)
│  └─ phase-1-tasks.md     # Phase 1 task breakdown
├─ web/                    # React + Vite + PWA + Dexie frontend
└─ api/                    # FastAPI + Postgres backend (sync + auth + SMS + STT)
```

## Quick start

### Prerequisites
- Node.js ≥ 20 and pnpm
- Python ≥ 3.11
- Postgres 14+ (local, Docker, or Supabase — for the backend only)

### Run the frontend (works standalone against a stub API)

```bash
cd web
pnpm install
pnpm dev
```

Open http://localhost:5173. The dev server proxies `/api/*` to
`http://localhost:8000`.

### Run the backend

```bash
cd api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env      # edit as needed
alembic revision --autogenerate -m "init"
alembic upgrade head
uvicorn app.main:app --reload
```

## What's in place today

- **Docs:** the full consolidated project plan + Phase 1 task list with
  acceptance criteria.
- **Frontend scaffold:** React 18 + Vite + TypeScript + PWA (Workbox), Dexie
  op-log, sync engine loop, `MediaRecorder` voice capture, rules-based
  Hinglish/Marathi grammar parser (with 5 passing golden tests), 4-tab shell.
- **Backend scaffold:** FastAPI + SQLAlchemy 2 async + Postgres, op-log
  sync engine implementing the plan's conflict rules
  (LWW-per-field / delta / tombstone), phone-OTP auth stub returning JWTs,
  STT proxy contract, notification queue inspection.

## What's intentionally not built yet

Everything on `docs/phase-1-tasks.md` marked as scaffold-only. In particular:
- Real OTP dispatch via SMS BSP (track A3).
- Live STT provider calls (track D2).
- Notification worker (track E2).
- Filled-in page UIs for Bill / Khata / Stock / More (tracks C1–C6).
- CI/CD, Sentry/PostHog wiring, Alpha shop onboarding (track F).

## Development workflow

- Frontend: `pnpm dev` / `pnpm typecheck` / `pnpm test` / `pnpm build`.
- Backend: `uvicorn app.main:app --reload`, tests via `pytest` (to be added).
- Every mutation must go through the op-log — never write directly to a
  domain table on either side.
